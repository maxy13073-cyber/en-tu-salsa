// F2.5 - Compara el catálogo de Supabase con el sitio viejo, producto por producto
// Uso (desde la raíz del proyecto):
//   node --env-file=.env.local migration/scripts/verificar_catalogo.mjs
//
// Compara directo contra https://entusalsa.github.io (no contra los JSON
// intermedios), así también detecta errores de los scripts anteriores.
//
// Solo LEE, y como un cliente cualquiera (sin sesión): no cambia nada en
// Supabase ni en el sitio viejo. Se puede correr todas las veces que quieras.
//
// Genera: migration/revision.html, una página para revisar a ojo (no se sube al repo)

import { createClient } from '@supabase/supabase-js'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'

const SITIO_VIEJO = 'https://entusalsa.github.io/'
const archivoClon = new URL('../source/index.html', import.meta.url)
const archivoPagina = new URL('../revision.html', import.meta.url)

const url = process.env.VITE_SUPABASE_URL
const clave = process.env.VITE_SUPABASE_ANON_KEY

const PREFIJO_POSTRE = 'Postre individual: '
const NOMBRES_ESTADO = {
  available: 'Disponible',
  limited: 'Stock limitado',
  out_of_stock: 'Sin stock',
  made_to_order: 'Solo por pedido',
}
// Categorías nuevas, en orden. "vieja" = de cuál se copió la descripción
const CATEGORIAS = [
  { slug: 'pastas-artesanales', nombre: 'Pastas artesanales', vieja: 'pastas' },
  { slug: 'salsas', nombre: 'Salsas', vieja: 'salsas' },
  { slug: 'postres', nombre: 'Postres' },
  { slug: 'comidas-y-otros', nombre: 'Comidas y otros', vieja: 'comidas' },
  { slug: 'tortas', nombre: 'Tortas' },
]

// En qué categoría nueva tiene que estar cada producto viejo
function categoriaEsperada(p) {
  if (p.cat === 'pastas') return 'pastas-artesanales'
  if (p.cat === 'salsas') return 'salsas'
  if (p.soloPedido) return 'tortas'
  return p.nombre.startsWith(PREFIJO_POSTRE) ? 'postres' : 'comidas-y-otros'
}

const pesos = (n) => `$${n.toLocaleString('es-AR')}`
const sumar = (numeros) => numeros.reduce((suma, n) => suma + n, 0)

// ---------------------------------------------------------------------
// 1. Leer el sitio viejo
// ---------------------------------------------------------------------
async function bajar(direccion, queEs) {
  let respuesta
  try {
    respuesta = await fetch(direccion, { signal: AbortSignal.timeout(30000), cache: 'no-store' })
  } catch (error) {
    throw new Error(`no pude bajar ${queEs} (${error.cause?.message ?? error.message})`, { cause: error })
  }
  if (!respuesta.ok) throw new Error(`no pude bajar ${queEs} (error ${respuesta.status})`)
  return respuesta
}

function recortarLista(html, nombre) {
  const texto = html.replaceAll('\r\n', '\n').match(new RegExp(`const ${nombre} = (\\[\\n[\\s\\S]*?\\n\\]);`))?.[1]
  if (!texto) throw new Error(`no encuentro la lista ${nombre} en el sitio viejo`)
  return texto
}

async function leerSitioViejo() {
  const clon = readFileSync(archivoClon, 'utf8')
  const online = await (await bajar(SITIO_VIEJO, 'el sitio viejo')).text()
  const leer = (nombre) => {
    const texto = recortarLista(clon, nombre)
    if (texto !== recortarLista(online, nombre)) {
      throw new Error(`el sitio viejo cambió desde que lo copiamos (lista ${nombre}); hay que actualizar la copia y repetir la migración`)
    }
    return runInNewContext(`(${texto})`)
  }
  const linkPlanilla = clon.match(/hojaStock:\s*"([^"]+)"/)?.[1]
  if (!linkPlanilla) throw new Error('no encuentro el link de la planilla en el sitio viejo')
  return { categorias: leer('CATEGORIAS'), productos: leer('PRODUCTOS'), linkPlanilla }
}

// Convierte el texto CSV en filas y columnas (respeta las celdas entre comillas)
function leerCSV(texto) {
  const filas = [['']]
  let entreComillas = false
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    const fila = filas.at(-1)
    if (c === '"') {
      if (entreComillas && texto[i + 1] === '"') { fila[fila.length - 1] += '"'; i++ }
      else entreComillas = !entreComillas
    } else if (entreComillas) fila[fila.length - 1] += c
    else if (c === ',') fila.push('')
    else if (c === '\n') filas.push([''])
    else if (c !== '\r') fila[fila.length - 1] += c
  }
  return filas
}

// Devuelve un Map: código -> estado, según la planilla en este momento
async function leerPlanilla(link) {
  const texto = await (await bajar(`${link}&t=${Date.now()}`, 'la planilla de stock')).text()
  const normalizar = (t) => (t ?? '').trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
  const [cabecera, ...filas] = leerCSV(texto)
  const titulos = cabecera.map(normalizar)
  const colCodigo = titulos.indexOf('codigo')
  const colEstado = titulos.indexOf('estado')
  if (colCodigo < 0 || colEstado < 0) throw new Error('la planilla no tiene las columnas "codigo" y "estado"')

  const estados = new Map()
  for (const fila of filas) {
    const codigo = (fila[colCodigo] ?? '').trim()
    const estado = normalizar(fila[colEstado])
    if (!codigo) continue
    if (estado.includes('sin') || estado.includes('agot')) estados.set(codigo, 'out_of_stock')
    else if (estado.includes('limit')) estados.set(codigo, 'limited')
    else estados.set(codigo, 'available')
  }
  return estados
}

// ---------------------------------------------------------------------
// 2. Leer Supabase como visitante
// ---------------------------------------------------------------------
async function leerSupabase(supabase) {
  const categorias = await supabase.from('categories').select('slug, name, description').order('sort_order')
  if (categorias.error) throw new Error(`no pude leer las categorías (${categorias.error.message})`)
  const productos = await supabase.from('products').select(`
    legacy_id, name, description, sort_order,
    categories ( slug ),
    product_variants ( label, unit, price, availability, sort_order ),
    product_images ( storage_path, is_main )
  `).order('sort_order')
  if (productos.error) throw new Error(`no pude leer los productos (${productos.error.message})`)
  for (const p of productos.data) p.product_variants.sort((a, b) => a.sort_order - b.sort_order)
  return { categorias: categorias.data, productos: productos.data }
}

// ---------------------------------------------------------------------
// 3. Comparar
// ---------------------------------------------------------------------
// Devuelve la lista de problemas de un producto (vacía = está bien)
async function compararProducto(viejo, nuevo, fotoNueva) {
  if (!nuevo) return ['no está en Supabase, o está oculto']
  const problemas = []
  const comparar = (que, esperado, encontrado) => {
    if (esperado !== encontrado) problemas.push(`${que}: se esperaba "${esperado}" y hay "${encontrado}"`)
  }

  comparar('nombre', viejo.nombre.replace(PREFIJO_POSTRE, ''), nuevo.name)
  comparar('descripción', viejo.desc, nuevo.description ?? '')
  comparar('categoría', categoriaEsperada(viejo), nuevo.categories?.slug)

  // Si el producto viejo tenía variedades (Finos / Anchos), hay una presentación por cada una
  const variantes = nuevo.product_variants
  comparar('cantidad de presentaciones', Math.max(1, viejo.variedades.length), variantes.length)
  for (const variedad of viejo.variedades) {
    if (!variantes.some((v) => v.label.startsWith(variedad))) problemas.push(`falta la variedad "${variedad}"`)
  }
  for (const v of variantes) {
    comparar(`precio de "${v.label}"`, viejo.precio, v.price)
    comparar(`unidad de "${v.label}"`, viejo.u[0], v.unit)
    if (viejo.soloPedido) comparar(`estado de "${v.label}"`, 'made_to_order', v.availability)
  }

  comparar('cantidad de fotos', 1, nuevo.product_images.length)
  if (fotoNueva) {
    try {
      const [a, b] = await Promise.all([
        bajar(new URL(viejo.img, SITIO_VIEJO), 'la foto del sitio viejo'),
        bajar(fotoNueva, 'la foto de Supabase'),
      ])
      const [bytesA, bytesB] = await Promise.all([a.arrayBuffer(), b.arrayBuffer()])
      if (!Buffer.from(bytesA).equals(Buffer.from(bytesB))) problemas.push('la foto no es la misma')
    } catch (error) {
      problemas.push(error.message)
    }
  }
  return problemas
}

// Cosas que no son de un producto solo: categorías, orden y productos de más
function compararConjunto(viejo, nuevo) {
  const problemas = []
  const slugs = nuevo.categorias.map((c) => c.slug).join(', ')
  const slugsEsperados = CATEGORIAS.map((c) => c.slug).join(', ')
  if (slugs !== slugsEsperados) problemas.push(`categorías: se esperaba "${slugsEsperados}" y hay "${slugs}"`)

  for (const c of CATEGORIAS) {
    const encontrada = nuevo.categorias.find((x) => x.slug === c.slug)
    if (!encontrada) continue
    const descripcion = viejo.categorias.find((x) => x.id === c.vieja)?.sub ?? ''
    if (encontrada.name !== c.nombre) problemas.push(`la categoría "${c.nombre}" se llama "${encontrada.name}"`)
    if ((encontrada.description ?? '') !== descripcion) problemas.push(`la descripción de "${c.nombre}" es distinta`)

    const ordenViejo = viejo.productos.filter((p) => categoriaEsperada(p) === c.slug).map((p) => p.id)
    const ordenNuevo = nuevo.productos.filter((p) => p.categories?.slug === c.slug).map((p) => p.legacy_id)
    if (ordenViejo.join() !== ordenNuevo.join()) problemas.push(`el orden o la lista de productos de "${c.nombre}" es distinto`)
  }

  const codigos = new Set(viejo.productos.map((p) => p.id))
  for (const p of nuevo.productos) {
    if (!codigos.has(p.legacy_id)) problemas.push(`"${p.name}" está en Supabase pero no en el sitio viejo`)
  }
  return problemas
}

// ---------------------------------------------------------------------
// 4. Página para revisar a ojo
// ---------------------------------------------------------------------
function escapar(texto) {
  return String(texto).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
}

function armarPagina(filas) {
  const lado = (titulo, foto, nombre, descripcion, lineas) => `
      <div class="lado">
        ${foto ? `<img src="${escapar(foto)}" alt="">` : '<div class="sinfoto">Sin foto</div>'}
        <div>
          <small>${titulo}</small>
          <h3>${escapar(nombre)}</h3>
          <p>${escapar(descripcion || '(sin descripción)')}</p>
          ${lineas.map((l) => `<p class="precio">${escapar(l)}</p>`).join('')}
        </div>
      </div>`

  const secciones = CATEGORIAS.map((c) => {
    const propias = filas.filter((f) => categoriaEsperada(f.viejo) === c.slug)
    return `
  <h2>${escapar(c.nombre)} (${propias.length})</h2>${propias.map(({ viejo, nuevo, fotoNueva, estadoViejo, problemas }) => `
  <section${problemas.length > 0 ? ' class="mal"' : ''}>
    <div class="par">${lado('SITIO VIEJO', new URL(viejo.img, SITIO_VIEJO).href, viejo.nombre, viejo.desc, [
      `${pesos(viejo.precio)} / ${viejo.u[0]}${viejo.variedades.length > 0 ? ` (${viejo.variedades.join(' o ')})` : ''}`,
      NOMBRES_ESTADO[estadoViejo],
    ])}${nuevo
      ? lado('SUPABASE (NUEVO)', fotoNueva, nuevo.name, nuevo.description, nuevo.product_variants.map(
        (v) => `${v.label}: ${pesos(v.price)} · ${NOMBRES_ESTADO[v.availability]}`))
      : '<div class="lado">No está en Supabase</div>'}
    </div>
    ${problemas.map((p) => `<p class="problema">❌ ${escapar(p)}</p>`).join('')}
    <label><input type="checkbox"> Revisado, está bien</label>
  </section>`).join('')}`
  }).join('')

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Revisión del catálogo - En Tu Salsa</title>
<style>
  body { font-family: system-ui, sans-serif; background: #faf5ec; color: #2b2624; max-width: 1000px; margin: 0 auto; padding: 0 16px 48px; }
  header { position: sticky; top: 0; background: #faf5ec; padding: 12px 0; border-bottom: 1px solid #d9cdbb; }
  h1 { font-size: 22px; margin: 0; }
  h2 { color: #7a1f2b; margin: 32px 0 8px; }
  h3 { margin: 2px 0 4px; font-size: 17px; }
  p { margin: 0 0 4px; }
  small { color: #6b6058; }
  section { background: #fff; border: 1px solid #d9cdbb; border-radius: 8px; padding: 12px; margin-bottom: 12px; }
  section:has(input:checked) { background: #eef3e2; border-color: #6b7a3a; }
  section.mal { border: 2px solid #b3261e; }
  .par { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .lado { display: flex; gap: 12px; align-items: flex-start; }
  .lado img, .sinfoto { width: 130px; height: 130px; object-fit: cover; border-radius: 6px; background: #eee; flex: none; }
  .precio { font-weight: 600; }
  .problema { color: #b3261e; margin-top: 8px; }
  label { display: inline-block; margin-top: 10px; cursor: pointer; }
  @media (max-width: 700px) { .par { grid-template-columns: 1fr; } }
</style>
</head>
<body>
<header>
  <h1>Revisión del catálogo</h1>
  <p>Revisados: <strong id="cuenta">0</strong> de ${filas.length} · Generado el ${new Date().toLocaleString('es-AR')}</p>
</header>
${secciones}
<script>
  const contar = () => {
    document.getElementById('cuenta').textContent = document.querySelectorAll('input:checked').length
  }
  document.addEventListener('change', contar)
  window.addEventListener('pageshow', contar)
</script>
</body>
</html>
`
}

// ---------------------------------------------------------------------
async function main() {
  if (!url || !clave) {
    throw new Error('faltan las variables de .env.local (¿corriste el comando con --env-file=.env.local?)')
  }
  if (!clave.startsWith('sb_publishable_')) {
    throw new Error('la clave de .env.local tiene que ser la publishable (sb_publishable_...)')
  }
  const supabase = createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } })

  console.log('Leyendo el sitio viejo, la planilla y Supabase...')
  const viejo = await leerSitioViejo()
  const [planilla, nuevo] = await Promise.all([leerPlanilla(viejo.linkPlanilla), leerSupabase(supabase)])

  console.log('Comparando producto por producto (también las fotos)...\n')
  const filas = await Promise.all(viejo.productos.map(async (p) => {
    const encontrado = nuevo.productos.find((x) => x.legacy_id === p.id)
    const ruta = encontrado?.product_images.find((i) => i.is_main)?.storage_path
    const fotoNueva = ruta ? supabase.storage.from('catalogo').getPublicUrl(ruta).data.publicUrl : null
    return {
      viejo: p,
      nuevo: encontrado,
      fotoNueva,
      estadoViejo: p.soloPedido ? 'made_to_order' : planilla.get(p.id) ?? 'available',
      problemas: await compararProducto(p, encontrado, fotoNueva),
    }
  }))

  for (const c of CATEGORIAS) {
    console.log(c.nombre.toUpperCase())
    for (const f of filas.filter((x) => categoriaEsperada(x.viejo) === c.slug)) {
      console.log(`  ${f.problemas.length === 0 ? '✅' : '❌'} ${f.viejo.nombre}`)
      for (const problema of f.problemas) console.log(`       ${problema}`)
    }
  }

  const generales = compararConjunto(viejo, nuevo)
  for (const problema of generales) console.log(`❌ ${problema}`)

  const variantes = nuevo.productos.flatMap((p) => p.product_variants)
  // Un producto con 2 variedades aparece 2 veces en Supabase: se cuenta igual del lado viejo
  const veces = (p) => Math.max(1, p.variedades.length)
  console.log('\n--- CONTEO ---            Sitio viejo | Supabase')
  const renglon = (nombre, a, b) => {
    console.log(`${a === b ? '✅' : '❌'} ${nombre.padEnd(22)} ${String(a).padStart(11)} | ${b}`)
    return a === b
  }
  const conteosBien = [
    renglon('Productos', viejo.productos.length, nuevo.productos.length),
    renglon('Presentaciones', sumar(viejo.productos.map(veces)), variantes.length),
    renglon('Fotos', viejo.productos.length, nuevo.productos.flatMap((p) => p.product_images).length),
    renglon('Suma de precios', sumar(viejo.productos.map((p) => p.precio * veces(p))), sumar(variantes.map((v) => v.price))),
  ].every(Boolean)

  // El stock cambia todos los días en la planilla: una diferencia acá NO es un error
  const cambiosStock = filas.filter((f) => f.nuevo?.product_variants.some((v) => v.availability !== f.estadoViejo))
  console.log('\n--- STOCK (informativo) ---')
  if (cambiosStock.length === 0) console.log('Igual que en la planilla.')
  for (const f of cambiosStock) {
    const estados = [...new Set(f.nuevo.product_variants.map((v) => NOMBRES_ESTADO[v.availability]))].join(' / ')
    console.log(`ℹ️ ${f.viejo.nombre}: planilla "${NOMBRES_ESTADO[f.estadoViejo]}", Supabase "${estados}"`)
  }
  if (cambiosStock.length > 0) console.log('Es normal si la planilla cambió después de importar. Se pone al día en F5.7.')

  writeFileSync(archivoPagina, armarPagina(filas))
  console.log(`\nPágina para revisar a ojo: ${fileURLToPath(archivoPagina)}`)

  const conProblemas = filas.filter((f) => f.problemas.length > 0).length
  if (conProblemas > 0 || generales.length > 0 || !conteosBien) {
    throw new Error(`hay diferencias: ${conProblemas} productos y ${generales.length} generales (están marcadas arriba con ❌)`)
  }
  console.log('\n🎉 Todo OK: el catálogo de Supabase coincide con el sitio viejo')
}

try {
  await main()
} catch (error) {
  console.error(`\n❌ ERROR: ${error.message}.`)
  process.exitCode = 1
}
