// Todo lo que el panel lee y escribe de las categorías.
import { supabase } from '../lib/supabase.js'
import { slugLibre } from '../utils/categorias.js'
import { borrarArchivos, direccionDeFoto } from './fotos.js'

// Con sesión de administrador también llegan las ocultas.
export async function leerCategorias() {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, description, image_path, sort_order, is_active, products(count)')
    .order('sort_order')
    .order('name')
  if (error) throw error
  return data.map(({ products, ...categoria }) => ({
    ...categoria,
    foto: direccionDeFoto(categoria.image_path),
    cantidad: products[0]?.count ?? 0,
  }))
}

// La nueva va al final. "categorias" es la lista actual.
export async function crearCategoria({ nombre, descripcion }, categorias) {
  const ultimo = Math.max(0, ...categorias.map((c) => c.sort_order))
  const { error } = await supabase.from('categories').insert({
    name: nombre,
    description: descripcion || null,
    slug: slugLibre(nombre, categorias),
    sort_order: ultimo + 1,
  })
  if (error) throw error
}

// El slug (el nombre para la dirección web) no cambia al editar, así no se
// rompen los enlaces que ya se hayan compartido.
export async function editarCategoria(id, { nombre, descripcion }) {
  await actualizar(id, { name: nombre, description: descripcion || null })
}

export async function mostrarCategoria(id, visible) {
  await actualizar(id, { is_active: visible })
}

async function actualizar(id, cambios) {
  // .select().single() hace que dé error si no se cambió ninguna fila
  const { error } = await supabase
    .from('categories')
    .update(cambios)
    .eq('id', id)
    .select('id')
    .single()
  if (error) throw error
}

// ids: todas las categorías, en el orden en que tienen que quedar
export async function guardarOrden(ids) {
  const { error } = await supabase.rpc('ordenar_categorias', { p_ids: ids })
  if (error) throw error
}

// destino: id de la categoría que recibe los productos (null si está vacía)
export async function borrarCategoria({ id, image_path }, destino) {
  const { error } = await supabase.rpc('borrar_categoria', { p_id: id, p_destino: destino })
  if (error) throw error
  await borrarArchivos([image_path])
}
