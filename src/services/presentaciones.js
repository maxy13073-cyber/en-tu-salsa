// Todo lo que el panel lee y escribe de las presentaciones (precio, estado y stock).
import { supabase } from '../lib/supabase.js'

const COLUMNAS = 'id, label, unit, price, availability, stock_quantity, is_active, sort_order'

// Un producto con todas sus presentaciones, también las ocultas
export async function leerProductoConPresentaciones(id) {
  const { data, error } = await supabase
    .from('products')
    .select(`id, name, category_id, is_published, product_variants(${COLUMNAS})`)
    .eq('id', id)
    .order('sort_order', { referencedTable: 'product_variants' })
    .order('label', { referencedTable: 'product_variants' })
    .single()
  if (error) throw error
  const { product_variants: presentaciones, ...producto } = data
  return { producto, presentaciones }
}

// Todo el catálogo, para la pantalla de stock rápido
export async function leerStock() {
  const [categorias, productos] = await Promise.all([
    supabase.from('categories').select('id, name, is_active').order('sort_order').order('name'),
    supabase
      .from('products')
      .select(`id, name, category_id, is_published, sort_order, product_variants(${COLUMNAS})`)
      .order('sort_order', { referencedTable: 'product_variants' })
      .order('label', { referencedTable: 'product_variants' }),
  ])
  if (categorias.error) throw categorias.error
  if (productos.error) throw productos.error
  return { categorias: categorias.data, productos: productos.data }
}

// Va al final. "presentaciones" es la lista actual del producto.
export async function crearPresentacion(productoId, datos, presentaciones) {
  const { error } = await supabase.from('product_variants').insert({
    ...aColumnas(datos),
    availability: datos.estado,
    product_id: productoId,
    sort_order: Math.max(0, ...presentaciones.map((p) => p.sort_order)) + 1,
  })
  if (error) throw error
}

export async function editarPresentacion(id, datos) {
  await actualizar(id, aColumnas(datos))
}

export async function mostrarPresentacion(id, visible) {
  await actualizar(id, { is_active: visible })
}

// cambios: { availability } y/o { stock_quantity }
export async function guardarStock(id, cambios) {
  await actualizar(id, cambios)
}

function aColumnas({ nombre, unidad, precio }) {
  return { label: nombre, unit: unidad, price: precio }
}

async function actualizar(id, cambios) {
  // .select().single() hace que dé error si no se cambió ninguna fila
  const { error } = await supabase
    .from('product_variants')
    .update(cambios)
    .eq('id', id)
    .select('id')
    .single()
  if (error) throw error
}

// ids: todas las presentaciones del producto, en el orden en que tienen que quedar
export async function guardarOrdenPresentaciones(productoId, ids) {
  const { error } = await supabase.rpc('ordenar_presentaciones', {
    p_producto: productoId,
    p_ids: ids,
  })
  if (error) throw error
}

export async function borrarPresentacion(id) {
  const { error } = await supabase
    .from('product_variants')
    .delete()
    .eq('id', id)
    .select('id')
    .single()
  if (error) throw error
}
