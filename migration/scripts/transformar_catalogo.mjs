// F2.2 - Convierte el catálogo viejo al formato de las tablas nuevas
// Uso (desde la raíz del proyecto): node migration/scripts/transformar_catalogo.mjs
//
// Lee:    migration/data/catalogo.json (F2.1) y la planilla de stock de los dueños
// Genera: migration/data/catalogo_nuevo.json
//
// No toca Supabase. Se puede correr todas las veces que haga falta: cada vez
// vuelve a leer el stock del momento.

import { readFileSync, writeFileSync } from 'node:fs'

const archivoCatalogo = new URL('../data/catalogo.json', import.meta.url)
const archivoSitioViejo = new URL('../source/index.html', import.meta.url)
const archivoSalida = new URL('../data/catalogo_nuevo.json', import.meta.url)

// ---------------------------------------------------------------------
// 1. Categorías nuevas y qué productos van en cada una
// ---------------------------------------------------------------------
// "descripcionDe" = categoría vieja de la que se copia la descripción
const CATEGORIAS = [
  { slug: 'pastas-artesanales', name: 'Pastas artesanales', descripcionDe: 'pastas' },
  { slug: 'salsas', name: 'Salsas', descripcionDe: 'salsas' },
  { slug: 'postres', name: 'Postres' },
  { slug: 'comidas-y-otros', name: 'Comidas y otros', descripcionDe: 'comidas' },
  { slug: 'tortas', name: 'Tortas' },
]

// Cada grupo: categoría nueva, etiquetas de sus presentaciones y códigos.
// Más de una etiqueta = más de una presentación, todas con el mismo precio.
const GRUPOS = [
  { categoria: 'pastas-artesanales', etiquetas: ['Pack x 16 unidades'], codigos: ['sjq', 'sver', 's4q', 'soso', 'scal', 'scap'] },
  { categoria: 'pastas-artesanales', etiquetas: ['Pack x 2 planchas'], codigos: ['rjr', 'rvr'] },
  { categoria: 'pastas-artesanales', etiquetas: ['1 kg'], codigos: ['nrel', 'ntrad', 'fver', 'fmor'] },
  { categoria: 'pastas-artesanales', etiquetas: ['Finos - 1 kg', 'Anchos - 1 kg'], codigos: ['fhue'] },
  { categoria: 'pastas-artesanales', etiquetas: ['Bandeja x 6 unidades'], codigos: ['cver', 'cpol'] },
  { categoria: 'pastas-artesanales', etiquetas: ['Porción individual'], codigos: ['lasv'] },
  { categoria: 'salsas', etiquetas: ['500 g'], codigos: ['s4qs', 'sbol', 'sfil'] },
  { categoria: 'postres', etiquetas: ['Individual'], codigos: ['pi0', 'pi1', 'pi2', 'pi3', 'pi4'] },
  { categoria: 'comidas-y-otros', etiquetas: ['Unidad'], codigos: ['tver', 'tpol'] },
  { categoria: 'comidas-y-otros', etiquetas: ['Media docena'], codigos: ['ejq', 'epol'] },
  { categoria: 'comidas-y-otros', etiquetas: ['1 kg'], codigos: ['miga'] },
  { categoria: 'tortas', etiquetas: ['Entera (8 porciones)'], codigos: ['t0', 't1', 't2', 't3', 't4'] },
]

// ---------------------------------------------------------------------
// 2. Planilla de stock
// ---------------------------------------------------------------------
// Saca espacios, mayúsculas y tildes: " Código " -> "codigo"
function normalizar(texto) {
  return (texto ?? '').trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
}

// Convierte el texto CSV en filas y columnas (respeta las celdas entre comillas)
function leerCSV(texto) {
  const filas = []
  let fila = []
  let celda = ''
  let entreComillas = false
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (entreComillas) {
      if (c !== '"') celda += c
      else if (texto[i + 1] === '"') { celda += '"'; i++ }
      else entreComillas = false
    } else if (c === '"') entreComillas = true
    else if (c === ',') { fila.push(celda); celda = '' }
    else if (c === '\n') { fila.push(celda); filas.push(fila); fila = []; celda = '' }
    else if (c !== '\r') celda += c
  }
  if (celda || fila.length > 0) { fila.push(celda); filas.push(fila) }
  return filas
}

function traducirEstado(estadoPlanilla) {
  const estado = normalizar(estadoPlanilla)
  if (estado.includes('sin') || estado.includes('agot')) return 'out_of_stock'
  if (estado.includes('limit')) return 'limited'
  if (estado === 'disponible') return 'available'
  return null
}

// Devuelve un Map: código -> estado nuevo
async function leerStock(productos, avisos) {
  // El link se toma del sitio viejo, así no queda escrito en nuestro repo
  const link = readFileSync(archivoSitioViejo, 'utf8').match(/hojaStock:\s*"([^"]+)"/)?.[1]
  if (!link) throw new Error('no encuentro el link de la planilla en migration/source/index.html')

  let respuesta
  try {
    respuesta = await fetch(`${link}&t=${Date.now()}`, { signal: AbortSignal.timeout(30000) })
  } catch (error) {
    throw new Error(`no pude conectarme a la planilla (${error.cause?.message ?? error.message})`)
  }
  if (!respuesta.ok) throw new Error(`la planilla respondió con error ${respuesta.status}`)

  const [cabecera = [], ...filas] = leerCSV(await respuesta.text())
  const titulos = cabecera.map(normalizar)
  const colCodigo = titulos.indexOf('codigo')
  const colEstado = titulos.indexOf('estado')
  if (colCodigo < 0 || colEstado < 0) {
    throw new Error('la planilla no tiene las columnas "codigo" y "estado"')
  }

  const porCodigo = new Map(productos.map((p) => [p.id, p]))
  const stock = new Map()
  for (const fila of filas) {
    const codigo = (fila[colCodigo] ?? '').trim()
    if (!codigo) continue
    const producto = porCodigo.get(codigo)
    if (!producto) {
      avisos.push(`la planilla tiene un código que no existe en el catálogo: "${codigo}"`)
      continue
    }
    if (stock.has(codigo)) throw new Error(`el código "${codigo}" está repetido en la planilla`)
    const estado = traducirEstado(fila[colEstado])
    if (!estado) {
      throw new Error(`no entiendo el estado de "${codigo}" en la planilla: "${fila[colEstado] ?? ''}"`)
    }
    stock.set(codigo, estado)
  }
  if (stock.size === 0) throw new Error('la planilla no tiene ningún producto')
  return stock
}

// ---------------------------------------------------------------------
// 3. Transformar
// ---------------------------------------------------------------------
async function main() {
  const viejo = JSON.parse(readFileSync(archivoCatalogo, 'utf8'))
  const avisos = []

  // Cada producto tiene que estar en un grupo, y en uno solo
  const grupoDe = new Map()
  for (const grupo of GRUPOS) {
    for (const codigo of grupo.codigos) {
      if (grupoDe.has(codigo)) throw new Error(`"${codigo}" está en dos grupos`)
      if (!viejo.productos.some((p) => p.id === codigo)) throw new Error(`"${codigo}" no existe en catalogo.json`)
      grupoDe.set(codigo, grupo)
    }
  }
  for (const p of viejo.productos) {
    if (!grupoDe.has(p.id)) throw new Error(`"${p.id}" (${p.nombre}) no tiene categoría nueva asignada`)
  }

  const stock = await leerStock(viejo.productos, avisos)

  const categories = CATEGORIAS.map((c, i) => ({
    slug: c.slug,
    name: c.name,
    description: viejo.categorias.find((v) => v.id === c.descripcionDe)?.descripcion ?? null,
    sort_order: i + 1,
  }))

  // Posición de cada producto dentro de su categoría: la misma del sitio viejo
  const ultimoOrden = new Map()

  const products = viejo.productos.map((p) => {
    const grupo = grupoDe.get(p.id)
    const orden = (ultimoOrden.get(grupo.categoria) ?? 0) + 1
    ultimoOrden.set(grupo.categoria, orden)
    let availability = 'made_to_order'
    if (!p.solo_por_pedido) {
      availability = stock.get(p.id) ?? 'available'
      if (!stock.has(p.id)) avisos.push(`"${p.id}" (${p.nombre}) no está en la planilla: queda disponible`)
    }
    return {
      legacy_id: p.id,
      name: p.nombre.replace(/^Postre individual: /, ''),
      description: p.descripcion || null,
      category_slug: grupo.categoria,
      sort_order: orden,
      imagen_origen: p.imagen,
      variants: grupo.etiquetas.map((label, i) => ({
        label,
        unit: p.unidad.singular,
        price: p.precio,
        availability,
        stock_quantity: null, // la planilla no tiene cantidades (E3)
        sort_order: i + 1,
      })),
    }
  })

  const nuevo = { stock_leido_el: new Date().toISOString(), categories, products }
  writeFileSync(archivoSalida, JSON.stringify(nuevo, null, 2) + '\n')

  // -------------------------------------------------------------------
  // 4. Resumen para revisar
  // -------------------------------------------------------------------
  const nombresEstado = {
    available: 'Disponible',
    limited: 'Stock limitado',
    out_of_stock: 'Sin stock',
    made_to_order: 'Solo por pedido',
  }
  for (const c of categories) {
    const propios = products.filter((p) => p.category_slug === c.slug)
    console.log(`\n${c.name.toUpperCase()} (${propios.length})`)
    for (const p of propios) {
      for (const v of p.variants) {
        const precio = `$${v.price.toLocaleString('es-AR')}`
        console.log(`  ${p.name} | ${v.label} | ${precio} | ${nombresEstado[v.availability]}`)
      }
    }
  }

  const variants = products.flatMap((p) => p.variants)
  console.log('\n--- CONTROL ---')
  console.log(`Categorías: ${categories.length}`)
  console.log(`Productos: ${products.length}`)
  console.log(`Presentaciones: ${variants.length}`)
  console.log(`Suma de precios: ${variants.reduce((suma, v) => suma + v.price, 0)}`)
  for (const [estado, nombre] of Object.entries(nombresEstado)) {
    console.log(`${nombre}: ${variants.filter((v) => v.availability === estado).length}`)
  }
  for (const aviso of avisos) console.log(`AVISO: ${aviso}`)
  console.log('\nGuardado en migration/data/catalogo_nuevo.json')
}

try {
  await main()
} catch (error) {
  console.error(`ERROR: ${error.message}. No se guardó nada.`)
  process.exitCode = 1
}
