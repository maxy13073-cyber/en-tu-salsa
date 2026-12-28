// F2.4 - Importa el catálogo a las tablas de Supabase
// Uso (desde la raíz del proyecto):
//   node --env-file=.env.local migration/scripts/importar_catalogo.mjs
//
// Lee:   migration/data/catalogo_nuevo.json (F2.2) y migration/data/imagenes.json (F2.3)
// Carga: categorías -> productos -> presentaciones -> imágenes, en ese orden
//
// Pide el email y la contraseña del administrador. No los guarda en ningún lado.
//
// Si el catálogo ya está cargado, NO toca nada. Para borrarlo y cargarlo de
// nuevo hay que agregar --reemplazar al final del comando. Cuidado: eso pisa
// los cambios que se hayan hecho desde el panel.

import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'

const HORAS_MAXIMAS_STOCK = 12

const archivoCatalogo = new URL('../data/catalogo_nuevo.json', import.meta.url)
const archivoImagenes = new URL('../data/imagenes.json', import.meta.url)

const url = process.env.VITE_SUPABASE_URL
const clave = process.env.VITE_SUPABASE_ANON_KEY
const reemplazar = process.argv.includes('--reemplazar')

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

function nuevoCliente() {
  return createClient(url, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

// Espera la respuesta de Supabase y corta con un mensaje claro si hubo un error
async function pedir(consulta, accion) {
  const { data, error } = await consulta
  if (error) throw new Error(`no pude ${accion} (${error.message})`)
  return data
}

// Lee los dos archivos y revisa que estén completos ANTES de tocar la base
function leerDatos() {
  const { stock_leido_el, categories, products } = JSON.parse(readFileSync(archivoCatalogo, 'utf8'))
  const imagenes = JSON.parse(readFileSync(archivoImagenes, 'utf8'))
  const fotoDe = new Map(imagenes.productos.map((i) => [i.legacy_id, i.storage_path]))
  const slugs = new Set(categories.map((c) => c.slug))

  const volverACorrer = 'corré de nuevo: node migration/scripts/transformar_catalogo.mjs'
  const horas = (Date.now() - new Date(stock_leido_el).getTime()) / 3600000
  if (!(horas < HORAS_MAXIMAS_STOCK)) {
    throw new Error(`el stock se leyó hace más de ${HORAS_MAXIMAS_STOCK} horas; ${volverACorrer}`)
  }
  for (const p of products) {
    if (!Number.isInteger(p.sort_order)) throw new Error(`"${p.legacy_id}" no tiene orden; ${volverACorrer}`)
    if (!slugs.has(p.category_slug)) throw new Error(`"${p.legacy_id}" tiene una categoría que no existe`)
    if (!fotoDe.has(p.legacy_id)) throw new Error(`"${p.legacy_id}" no tiene foto en imagenes.json`)
    if (p.variants.length === 0) throw new Error(`"${p.legacy_id}" no tiene presentaciones`)
  }
  return { stock_leido_el, categories, products, fotoDe }
}

async function importar(admin, { categories, products, fotoDe }) {
  // 1) Categorías. Si alguna ya existe (mismo slug), la actualiza en vez de duplicarla
  const categoriasCargadas = await pedir(
    admin.from('categories').upsert(categories, { onConflict: 'slug' }).select('id, slug'),
    'cargar las categorías',
  )
  const idCategoria = new Map(categoriasCargadas.map((c) => [c.slug, c.id]))
  console.log(`✅ Categorías: ${categoriasCargadas.length}`)

  // 2) Productos
  const productosCargados = await pedir(
    admin.from('products').insert(products.map((p) => ({
      legacy_id: p.legacy_id,
      name: p.name,
      description: p.description,
      category_id: idCategoria.get(p.category_slug),
      sort_order: p.sort_order,
    }))).select('id, legacy_id'),
    'cargar los productos',
  )
  const idProducto = new Map(productosCargados.map((p) => [p.legacy_id, p.id]))
  console.log(`✅ Productos: ${productosCargados.length}`)

  // 3) Presentaciones
  const presentaciones = await pedir(
    admin.from('product_variants').insert(products.flatMap((p) => p.variants.map((v) => ({
      product_id: idProducto.get(p.legacy_id),
      label: v.label,
      unit: v.unit,
      price: v.price,
      availability: v.availability,
      stock_quantity: v.stock_quantity,
      sort_order: v.sort_order,
    })))).select('id'),
    'cargar las presentaciones',
  )
  console.log(`✅ Presentaciones: ${presentaciones.length}`)

  // 4) Imágenes: una por producto, y es la principal
  const imagenes = await pedir(
    admin.from('product_images').insert(products.map((p) => ({
      product_id: idProducto.get(p.legacy_id),
      storage_path: fotoDe.get(p.legacy_id),
      sort_order: 1,
      is_main: true,
    }))).select('id'),
    'cargar las imágenes',
  )
  console.log(`✅ Imágenes: ${imagenes.length}`)
}

// Lee todo como un cliente cualquiera (sin sesión) y lo compara con los archivos
async function controlar({ categories, products, fotoDe }) {
  const visitante = nuevoCliente()
  const enCategorias = await pedir(
    visitante.from('categories').select('slug, name, description, sort_order'),
    'leer las categorías como visitante',
  )
  const enProductos = await pedir(
    visitante.from('products').select(`
      legacy_id, name, description, sort_order,
      categories ( slug ),
      product_variants ( label, unit, price, availability, stock_quantity, sort_order ),
      product_images ( storage_path, is_main )
    `),
    'leer los productos como visitante',
  )

  const diferencias = []
  for (const c of categories) {
    const v = enCategorias.find((x) => x.slug === c.slug)
    if (!v || v.name !== c.name || v.description !== c.description || v.sort_order !== c.sort_order) {
      diferencias.push(`categoría "${c.name}"`)
    }
  }
  const campos = ['label', 'unit', 'price', 'availability', 'stock_quantity', 'sort_order']
  for (const p of products) {
    const v = enProductos.find((x) => x.legacy_id === p.legacy_id)
    const presentaciones = [...(v?.product_variants ?? [])].sort((a, b) => a.sort_order - b.sort_order)
    const igual = v
      && v.name === p.name
      && v.description === p.description
      && v.sort_order === p.sort_order
      && v.categories?.slug === p.category_slug
      && presentaciones.length === p.variants.length
      && p.variants.every((esperada, i) => campos.every((c) => presentaciones[i][c] === esperada[c]))
      && v.product_images.length === 1
      && v.product_images[0].is_main
      && v.product_images[0].storage_path === fotoDe.get(p.legacy_id)
    if (!igual) diferencias.push(`producto "${p.name}"`)
  }

  const nuestros = enProductos.filter((p) => fotoDe.has(p.legacy_id))
  const variantes = nuestros.flatMap((p) => p.product_variants)
  const contar = (estado) => variantes.filter((v) => v.availability === estado).length
  console.log('\n--- CONTROL (leído como un cliente, sin sesión) ---')
  console.log(`Categorías: ${enCategorias.length}`)
  console.log(`Productos: ${nuestros.length}`)
  console.log(`Presentaciones: ${variantes.length}`)
  console.log(`Imágenes: ${nuestros.flatMap((p) => p.product_images).length}`)
  console.log(`Suma de precios: ${variantes.reduce((suma, v) => suma + v.price, 0)}`)
  console.log(`Disponible: ${contar('available')} | Stock limitado: ${contar('limited')} | `
    + `Sin stock: ${contar('out_of_stock')} | Solo por pedido: ${contar('made_to_order')}`)
  if (diferencias.length > 0) {
    throw new Error(`lo cargado no coincide con los archivos: ${diferencias.join(', ')}`)
  }
}

async function main() {
  if (!url || !clave) {
    throw new Error('faltan las variables de .env.local (¿corriste el comando con --env-file=.env.local?)')
  }
  if (!clave.startsWith('sb_publishable_')) {
    throw new Error('la clave de .env.local tiene que ser la publishable (sb_publishable_...)')
  }

  const datos = leerDatos()
  const codigos = datos.products.map((p) => p.legacy_id)
  console.log(`Para importar: ${datos.categories.length} categorías y ${datos.products.length} productos`)
  console.log(`Stock leído de la planilla: ${new Date(datos.stock_leido_el).toLocaleString('es-AR')}\n`)

  const email = (await preguntar('Email del administrador: ')).trim()
  const password = await preguntar('Contraseña (no se ve al escribir): ', true)
  console.log('')

  const admin = nuevoCliente()
  const { data: sesion, error: errorLogin } = await admin.auth.signInWithPassword({ email, password })
  if (errorLogin) throw new Error(`no pude iniciar sesión (${errorLogin.message})`)

  const borrarProductos = () => pedir(
    // Al borrar un producto se borran solas sus presentaciones e imágenes (cascade)
    admin.from('products').delete().in('legacy_id', codigos).select('id'),
    'borrar los productos importados',
  )

  try {
    if (sesion.user.app_metadata?.role !== 'admin') {
      throw new Error('ese usuario no tiene la marca de administrador')
    }

    // Pide sort_order a propósito: si falta la columna nueva, frena acá
    const existentes = await pedir(
      admin.from('products').select('id, sort_order').in('legacy_id', codigos),
      'leer los productos (¿ejecutaste el .sql de F2.4 en Supabase?)',
    )
    if (existentes.length > 0 && !reemplazar) {
      throw new Error(`ya hay ${existentes.length} productos importados, así que no toqué nada. `
        + 'Para borrarlos y cargarlos de nuevo, agregá --reemplazar al final del comando')
    }
    if (existentes.length > 0) {
      console.log(`⚠️ Se van a borrar ${existentes.length} productos y se cargan de nuevo desde los archivos.`)
      console.log('   Se pierden los cambios hechos desde el panel.')
      const respuesta = await preguntar('Escribí REEMPLAZAR para seguir: ')
      if (respuesta.trim() !== 'REEMPLAZAR') throw new Error('cancelado, no toqué nada')
      await borrarProductos()
    }

    try {
      await importar(admin, datos)
    } catch (error) {
      // Para no dejar el catálogo a medias, se deshace lo cargado
      try {
        await borrarProductos()
      } catch (errorBorrar) {
        throw new Error(`${error.message}. Además ${errorBorrar.message}: quedaron productos a medias`, { cause: error })
      }
      throw new Error(`${error.message}. Borré los productos cargados para no dejar el catálogo a medias`, { cause: error })
    }

    await controlar(datos)
    console.log('\n🎉 Todo OK')
  } finally {
    await admin.auth.signOut({ scope: 'local' })
  }
}

try {
  await main()
} catch (error) {
  console.error(`\n❌ ERROR: ${error.message}.`)
  process.exitCode = 1
}
