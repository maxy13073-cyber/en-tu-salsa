// Prueba "desde afuera" de Storage (F1.7): se conecta como un visitante, con
// la clave publishable, y verifica que puede ver una foto pero no tocarla.
// Antes: subir logo.webp al bucket "catalogo" desde el panel de Supabase.
// Uso, desde la carpeta del proyecto:
//   node --env-file=.env.local supabase/tests/probar_storage_anonimo.mjs
import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const clave = process.env.VITE_SUPABASE_ANON_KEY

if (!url || !clave) {
  console.error('Faltan las variables de .env.local. ¿Usaste --env-file=.env.local?')
  process.exit(1)
}
if (clave.startsWith('sb_secret_')) {
  console.error('Esa es la clave SECRETA: esta prueba va con la publishable.')
  process.exit(1)
}

const FOTO = 'logo.webp'
const supabase = createClient(url, clave, { auth: { persistSession: false } })
const bucket = supabase.storage.from('catalogo')
const direccion = bucket.getPublicUrl(FOTO).data.publicUrl

// Baja la foto por su URL pública. El ?v= evita que responda una copia guardada.
async function bajarFoto() {
  const respuesta = await fetch(`${direccion}?v=${crypto.randomUUID()}`)
  if (!respuesta.ok) return null
  return Buffer.from(await respuesta.arrayBuffer())
}

const original = await bajarFoto()
if (!original) {
  console.error(`❌ No encontré ${FOTO} en el bucket "catalogo".`)
  console.error('Subila desde el panel de Supabase (Storage → catalogo) y probá de nuevo.')
  process.exit(1)
}

const falsa = Buffer.from('esto no es una foto')
const opciones = { contentType: 'image/webp' }
const sinPermiso = (error) =>
  String(error?.statusCode) === '403' || /row-level security/i.test(error?.message ?? '')

const subir = await bucket.upload(`intruso-${Date.now()}.webp`, falsa, opciones)
const listar = await bucket.list()

const reemplazar = await bucket.update(FOTO, falsa, opciones)
const trasReemplazar = await bajarFoto()

const borrar = await bucket.remove([FOTO])
const trasBorrar = await bajarFoto()

const pruebas = [
  ['Ve la foto por su URL', true],
  ['NO sube fotos', sinPermiso(subir.error), subir.error],
  ['NO ve la lista de archivos', !listar.data?.length, listar.error],
  [
    'NO reemplaza fotos',
    Boolean(reemplazar.error) && Boolean(trasReemplazar?.equals(original)),
    reemplazar.error,
  ],
  ['NO borra fotos', !borrar.data?.length && Boolean(trasBorrar), borrar.error],
]

const fallos = pruebas.filter(([, ok]) => !ok).length
console.table(
  pruebas.map(([prueba, ok, error]) => ({
    'Un visitante...': prueba,
    resultado: ok ? 'OK' : `FALLO (${error?.message ?? 'lo dejó pasar'})`,
  }))
)
console.log(
  fallos === 0
    ? '✅ Todo bien: un visitante ve las fotos pero no puede tocarlas.'
    : `❌ Hay ${fallos} fallo(s). Copiá esta tabla completa y pasásela a Claude.`
)
process.exitCode = fallos === 0 ? 0 : 1
