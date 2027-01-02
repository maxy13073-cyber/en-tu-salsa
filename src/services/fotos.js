// Todo lo que el panel lee y escribe de las fotos: los archivos (en el bucket
// "catalogo") y sus datos (en las tablas product_images, categories y combos).
import { supabase } from '../lib/supabase.js'
import { rutaNueva } from '../utils/imagenes.js'

const UN_ANIO = '31536000' // en segundos
const archivos = () => supabase.storage.from('catalogo')

// Dirección para mostrar una foto. En las tablas se guarda solo la ruta.
export function direccionDeFoto(ruta) {
  return ruta ? archivos().getPublicUrl(ruta).data.publicUrl : null
}

// Un producto con todas sus fotos. La primera es la principal.
export async function leerProductoConFotos(id) {
  const { data, error } = await supabase
    .from('products')
    .select('id, name, category_id, product_images(id, storage_path, is_main, sort_order)')
    .eq('id', id)
    .single()
  if (error) throw error
  const { product_images: imagenes, ...producto } = data
  return { producto, fotos: ordenadas(imagenes) }
}

export function ordenadas(imagenes) {
  return [...imagenes].sort((a, b) => b.is_main - a.is_main || a.sort_order - b.sort_order)
}

export async function agregarFoto(productoId, blob) {
  await subirYAnotar(blob, `productos/${productoId}`, (ruta) =>
    supabase.rpc('agregar_foto', { p_producto: productoId, p_ruta: ruta }),
  )
}

// La foto nueva ocupa el lugar de la anterior, y el archivo viejo se borra
export async function cambiarFoto(productoId, foto, blob) {
  await subirYAnotar(blob, `productos/${productoId}`, (ruta) =>
    supabase
      .from('product_images')
      .update({ storage_path: ruta })
      .eq('id', foto.id)
      // Si la cambiaron desde otro dispositivo, da error en vez de pisarla
      .eq('storage_path', foto.storage_path)
      .select('id')
      .single(),
  )
  await borrarArchivos([foto.storage_path])
}

// ids: todas las fotos del producto, en orden. La primera queda como principal.
export async function guardarOrdenFotos(productoId, ids) {
  const { error } = await supabase.rpc('ordenar_fotos', { p_producto: productoId, p_ids: ids })
  if (error) throw error
}

export async function borrarFoto(id) {
  const { data: ruta, error } = await supabase.rpc('borrar_foto', { p_id: id })
  if (error) throw error
  await borrarArchivos([ruta])
}

// Categorías y combos tienen una sola foto, anotada en su propia fila
export const cambiarFotoCategoria = (categoria, blob) => cambiarFotoUnica('categories', 'categorias', categoria, blob)
export const quitarFotoCategoria = (categoria) => quitarFotoUnica('categories', categoria)
export const cambiarFotoCombo = (combo, blob) => cambiarFotoUnica('combos', 'combos', combo, blob)
export const quitarFotoCombo = (combo) => quitarFotoUnica('combos', combo)

async function cambiarFotoUnica(tabla, carpeta, fila, blob) {
  await subirYAnotar(blob, carpeta, (ruta) => anotarEnFila(tabla, fila, ruta))
  await borrarArchivos([fila.image_path])
}

async function quitarFotoUnica(tabla, fila) {
  const { error } = await anotarEnFila(tabla, fila, null)
  if (error) throw error
  await borrarArchivos([fila.image_path])
}

function anotarEnFila(tabla, { id, image_path }, ruta) {
  const cambio = supabase.from(tabla).update({ image_path: ruta }).eq('id', id)
  // Igual que en cambiarFoto: solo si sigue teniendo la foto que se vio en pantalla
  const seguro = image_path ? cambio.eq('image_path', image_path) : cambio.is('image_path', null)
  return seguro.select('id').single()
}

// Sube el archivo y después lo anota en la base. "anotar" recibe la ruta.
async function subirYAnotar(blob, carpeta, anotar) {
  const ruta = rutaNueva(carpeta)
  const { error: errorSubida } = await archivos().upload(ruta, blob, {
    contentType: 'image/webp',
    cacheControl: UN_ANIO,
  })
  if (errorSubida) throw errorSubida

  const { error } = await anotar(ruta)
  if (error) {
    // La base lo rechazó: el archivo recién subido no sirve. Si no hay código, se
    // cortó internet y no sabemos si quedó anotado: ante la duda, no se borra.
    if (error.code) await borrarArchivos([ruta])
    throw error
  }
}

// Los datos ya se guardaron: si esto falla, solo queda un archivo sin uso
export async function borrarArchivos(rutas) {
  const validas = rutas.filter(Boolean)
  if (validas.length === 0) return
  const { error } = await archivos().remove(validas)
  if (error) console.error('No se pudieron borrar las fotos', validas, error)
}
