// F2.1 - Extrae el catálogo del sitio viejo a migration/data/catalogo.json
// Uso (desde la raíz del proyecto): node migration/scripts/extraer_catalogo.mjs
//
// Copia los datos TAL CUAL están en el sitio viejo. Los cambios de categorías,
// presentaciones y estados se hacen en F2.2, en otro archivo.

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const carpetaVieja = new URL('../source/', import.meta.url)
const archivoSalida = new URL('../data/catalogo.json', import.meta.url)
const PRODUCTOS_ESPERADOS = 34 // cantidad confirmada en la auditoría (F0.4)

function cortar(mensaje) {
  console.error(`ERROR: ${mensaje}`)
  process.exit(1)
}

// 1. Leer el index.html del sitio viejo
const archivoViejo = new URL('index.html', carpetaVieja)
if (!existsSync(archivoViejo)) cortar('no encuentro migration/source/index.html')
const html = readFileSync(archivoViejo, 'utf8')

// 2. Recortar una lista del código, desde "const NOMBRE = [" hasta "];",
//    y convertirla en datos que podamos usar
function leerLista(nombre) {
  const encontrado = html.match(new RegExp(`const ${nombre} = (\\[\\r?\\n[\\s\\S]*?\\r?\\n\\]);`))
  if (!encontrado) cortar(`no encuentro la lista ${nombre} en el index.html`)
  return runInNewContext(`(${encontrado[1]})`)
}

const categorias = leerLista('CATEGORIAS').map((c) => ({
  id: c.id,
  nombre: c.nombre,
  descripcion: c.sub,
}))

const productos = leerLista('PRODUCTOS').map((p) => ({
  id: p.id,
  categoria: p.cat,
  nombre: p.nombre,
  descripcion: p.desc,
  precio: p.precio,
  unidad: { singular: p.u?.[0], plural: p.u?.[1] },
  variedades: p.variedades ?? [],
  solo_por_pedido: p.soloPedido === true,
  imagen: p.img,
}))

// 3. Controlar que los datos estén completos antes de guardar
const problemas = []
if (productos.length !== PRODUCTOS_ESPERADOS) {
  problemas.push(`hay ${productos.length} productos y se esperaban ${PRODUCTOS_ESPERADOS}`)
}
const idsCategorias = categorias.map((c) => c.id)
const idsVistos = new Set()
for (const p of productos) {
  if (!p.id || idsVistos.has(p.id)) problemas.push(`código vacío o repetido: "${p.id}"`)
  idsVistos.add(p.id)
  if (!p.nombre) problemas.push(`${p.id}: no tiene nombre`)
  if (!Number.isFinite(p.precio) || p.precio <= 0) problemas.push(`${p.id}: precio inválido`)
  if (!p.unidad.singular || !p.unidad.plural) problemas.push(`${p.id}: le falta la unidad`)
  if (!idsCategorias.includes(p.categoria)) problemas.push(`${p.id}: categoría desconocida`)
  if (!p.imagen || !existsSync(new URL(p.imagen, carpetaVieja))) {
    problemas.push(`${p.id}: no encuentro su foto (${p.imagen})`)
  }
}
if (problemas.length > 0) cortar(`no se guardó nada.\n- ${problemas.join('\n- ')}`)

// 4. Guardar el JSON y mostrar un resumen
const catalogo = {
  origen: 'https://github.com/entusalsa/entusalsa.github.io',
  categorias,
  productos,
}
writeFileSync(archivoSalida, JSON.stringify(catalogo, null, 2) + '\n')

console.log('Catálogo extraído en migration/data/catalogo.json')
console.log(`Productos: ${productos.length}`)
for (const c of categorias) {
  console.log(`  ${c.id}: ${productos.filter((p) => p.categoria === c.id).length}`)
}
console.log(`Solo por pedido: ${productos.filter((p) => p.solo_por_pedido).length}`)
console.log(`Con variedades: ${productos.filter((p) => p.variedades.length > 0).map((p) => p.nombre).join(', ')}`)
console.log(`Suma de precios: ${productos.reduce((suma, p) => suma + p.precio, 0)}`)