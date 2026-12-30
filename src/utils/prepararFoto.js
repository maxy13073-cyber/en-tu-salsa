// Convierte la foto elegida en un WebP liviano, dentro del mismo navegador.
// El archivo original nunca sale del teléfono.
import { esHeic, medidasFinales, PESO_MAXIMO } from './imagenes.js'

// Error con un mensaje listo para mostrar en pantalla
export class ErrorDeFoto extends Error {}

// Calidades a probar: casi siempre alcanza con la primera (80%)
const CALIDADES = [0.8, 0.65, 0.5]

// Devuelve { blob, ancho, alto }
export async function prepararFoto(archivo) {
  const imagen = await abrir(archivo)
  const { ancho, alto } = medidasFinales(imagen.naturalWidth, imagen.naturalHeight)

  const lienzo = document.createElement('canvas')
  lienzo.width = ancho
  lienzo.height = alto
  const pincel = lienzo.getContext('2d')
  pincel.imageSmoothingQuality = 'high'
  pincel.drawImage(imagen, 0, 0, ancho, alto)

  for (const calidad of CALIDADES) {
    const blob = await aWebp(lienzo, pincel, calidad)
    if (blob.size <= PESO_MAXIMO) return { blob, ancho, alto }
  }
  throw new ErrorDeFoto('La foto quedó demasiado pesada. Probá con otra.')
}

// El navegador ya la endereza solo, según cómo estaba el teléfono al sacarla
async function abrir(archivo) {
  const url = URL.createObjectURL(archivo)
  try {
    const imagen = await new Promise((resolver, rechazar) => {
      const img = new Image()
      img.onload = () => resolver(img)
      img.onerror = rechazar
      img.src = url
    })
    if (!imagen.naturalWidth || !imagen.naturalHeight) throw new Error('Imagen sin medidas')
    return imagen
  } catch {
    throw new ErrorDeFoto(
      esHeic(archivo)
        ? 'Esta foto está en formato HEIC (el de los iPhone) y este dispositivo no lo puede abrir. Subila desde el iPhone, o mandátela por WhatsApp y subí la que te llega.'
        : 'No se pudo abrir ese archivo. Elegí una foto (JPG, PNG o WebP).',
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

async function aWebp(lienzo, pincel, calidad) {
  const blob = await new Promise((resolver) => lienzo.toBlob(resolver, 'image/webp', calidad))
  if (blob?.type === 'image/webp') return blob

  // Safari (iPhone) abre WebP pero no sabe crearlos: devuelve un PNG sin avisar.
  // Solo en ese caso se descarga un conversor aparte.
  try {
    const { default: codificar } = await import('@jsquash/webp/encode.js')
    const pixeles = pincel.getImageData(0, 0, lienzo.width, lienzo.height)
    const datos = await codificar(pixeles, { quality: calidad * 100 })
    return new Blob([datos], { type: 'image/webp' })
  } catch (error) {
    console.error(error)
    throw new ErrorDeFoto(
      'No se pudo convertir la foto. Revisá tu conexión, recargá la página y probá de nuevo.',
    )
  }
}
