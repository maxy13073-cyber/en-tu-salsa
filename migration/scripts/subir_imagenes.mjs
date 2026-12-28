// F2.3 - Sube las fotos del sitio viejo a Supabase Storage (bucket "catalogo")
// Uso (desde la raíz del proyecto):
//   node --env-file=.env.local migration/scripts/subir_imagenes.mjs
//
// Lee:    migration/data/catalogo_nuevo.json (F2.2) y migration/source/img/
// Sube:   productos/<código>.webp (una por producto) y local/portada.webp
// Genera: migration/data/imagenes.json (qué foto le toca a cada producto, para F2.4)
//
// Pide el email y la contraseña del administrador. No los guarda en ningún lado.
// Se puede correr de nuevo sin problema: reemplaza las fotos, no las duplica.

import { createClient } from '@supabase/supabase-js'
import { readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'

const BUCKET = 'catalogo'
const MAXIMO_BYTES = 2 * 1024 * 1024 // el mismo límite que tiene el bucket (F1.7)
const UN_ANIO = '31536000' // segundos que el navegador puede guardar la foto

const archivoCatalogo = new URL('../data/catalogo_nuevo.json', import.meta.url)
const carpetaOrigen = new URL('../source/', import.meta.url)
const archivoSalida = new URL('../data/imagenes.json', import.meta.url)

const url = process.env.VITE_SUPABASE_URL
const clave = process.env.VITE_SUPABASE_ANON_KEY

// Hace una pregunta en la terminal. Si "oculto" es true, no muestra lo que se escribe.
function preguntar(texto, oculto = false) {
  return new Promise((resolver) => {
    process.stdout.write(texto)
    const salida = oculto
      ? new Writable({ write: (_datos, _codificacion, listo) => listo() })
      : process.stdout
    const rl = createInterface({ input: process.stdin, output: salida, terminal: true })
    if (!oculto) rl.setPrompt(texto)
    rl.once('line', (respuesta) => {
      rl.close()
      if (oculto) process.stdout.write('\n')
      resolver(respuesta)
    })
  })
}

// Lee una foto del disco y revisa que sea un WebP de verdad y que no pese de más
function leerFoto(origen) {
  let datos
  try {
    datos = readFileSync(new URL(origen, carpetaOrigen))
  } catch {
    throw new Error(`no encuentro la foto migration/source/${origen}`)
  }
  // Todo archivo WebP empieza con "RIFF", 4 bytes de tamaño y "WEBP"
  const esWebP = datos.toString('latin1', 0, 4) === 'RIFF' && datos.toString('latin1', 8, 12) === 'WEBP'
  if (!esWebP) throw new Error(`${origen} no es un archivo WebP`)
  if (datos.length > MAXIMO_BYTES) throw new Error(`${origen} pesa más de 2 MB`)
  return datos
}

async function main() {
  // 1) Revisar todo ANTES de subir nada
  if (!url || !clave) {
    throw new Error('faltan las variables de .env.local (¿corriste el comando con --env-file=.env.local?)')
  }
  if (!clave.startsWith('sb_publishable_')) {
    throw new Error('la clave de .env.local tiene que ser la publishable (sb_publishable_...)')
  }

  const { products } = JSON.parse(readFileSync(archivoCatalogo, 'utf8'))
  const fotos = products.map((p) => ({
    codigo: p.legacy_id,
    nombre: p.name,
    ruta: `productos/${p.legacy_id}.webp`,
    datos: leerFoto(p.imagen_origen),
  }))
  const portada = { nombre: 'Portada', ruta: 'local/portada.webp', datos: leerFoto('img/portada.webp') }
  const todas = [...fotos, portada]
  const pesoTotal = todas.reduce((suma, f) => suma + f.datos.length, 0)
  console.log(`Fotos para subir: ${todas.length} (${Math.round(pesoTotal / 1024)} KB en total)\n`)

  // 2) Entrar como administrador: es el único que puede subir fotos
  const email = (await preguntar('Email del administrador: ')).trim()
  const password = await preguntar('Contraseña (no se ve al escribir): ', true)
  console.log('')

  const supabase = createClient(url, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: sesion, error: errorLogin } = await supabase.auth.signInWithPassword({ email, password })
  if (errorLogin) throw new Error(`no pude iniciar sesión (${errorLogin.message})`)

  try {
    if (sesion.user.app_metadata?.role !== 'admin') {
      throw new Error('ese usuario no tiene la marca de administrador')
    }

    // 3) Subir cada foto y volver a bajarla como la vería un cliente
    const almacen = supabase.storage.from(BUCKET)
    for (const [i, foto] of todas.entries()) {
      const { error } = await almacen.upload(foto.ruta, foto.datos, {
        contentType: 'image/webp',
        cacheControl: UN_ANIO,
        upsert: true, // si ya existe, la reemplaza
      })
      if (error) throw new Error(`no pude subir ${foto.ruta} (${error.message})`)

      const { data: { publicUrl } } = almacen.getPublicUrl(foto.ruta)
      // "?v=" evita que nos responda una copia vieja guardada en el camino
      const respuesta = await fetch(`${publicUrl}?v=${Date.now()}`)
      if (!respuesta.ok) throw new Error(`subí ${foto.ruta} pero no se puede ver (error ${respuesta.status})`)
      const bajada = Buffer.from(await respuesta.arrayBuffer())
      if (!bajada.equals(foto.datos)) throw new Error(`${foto.ruta} quedó distinta a la original`)

      const numero = String(i + 1).padStart(2, '0')
      console.log(`✅ ${numero}/${todas.length} ${foto.ruta} | ${foto.nombre}`)
    }

    // 4) Guardar qué foto le toca a cada producto
    const salida = {
      bucket: BUCKET,
      portada: portada.ruta,
      productos: fotos.map((f) => ({ legacy_id: f.codigo, storage_path: f.ruta })),
    }
    writeFileSync(archivoSalida, JSON.stringify(salida, null, 2) + '\n')

    // 5) Contar lo que hay en Supabase
    const { data: enProductos, error: errorLista } = await almacen.list('productos', { limit: 1000 })
    if (errorLista) throw new Error(`no pude contar las fotos subidas (${errorLista.message})`)

    console.log('\n--- CONTROL ---')
    console.log(`Fotos de productos: ${fotos.length}`)
    console.log(`Archivos en la carpeta "productos" de Supabase: ${enProductos.length}`)
    console.log('Portada: 1')
    console.log(`Ejemplo para abrir en el navegador:\n${almacen.getPublicUrl(fotos[0].ruta).data.publicUrl}`)
    console.log('\nGuardado en migration/data/imagenes.json')
    console.log('🎉 Todo OK')
  } finally {
    await supabase.auth.signOut({ scope: 'local' })
  }
}

try {
  await main()
} catch (error) {
  console.error(`\n❌ ERROR: ${error.message}.`)
  console.error('Se puede volver a correr el script: no duplica fotos.')
  process.exitCode = 1
}
