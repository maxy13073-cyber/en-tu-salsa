// Todo lo que el panel lee y escribe de los productos.
import { supabase } from '../lib/supabase.js'
import { ultimaPosicion } from '../utils/productos.js'

// Con sesión de administrador también llegan los ocultos.
export async function leerProductos() {
  const [categorias, productos] = await Promise.all([
    supabase.from('categories').select('id, name, is_active').order('sort_order').order('name'),
    supabase
      .from('products')
      .select(
        'id, name, description, category_id, is_featured, is_published, sort_order, product_variants(id, label, price, is_active, sort_order), product_images(storage_path, is_main, sort_order)',
      ),
  ])
  if (categorias.error) throw categorias.error
  if (productos.error) throw productos.error

  return {
    categorias: categorias.data,
    productos: productos.data.map(({ product_variants, product_images, ...producto }) => ({
      ...producto,
      presentaciones: product_variants
        .filter((v) => v.is_active)
        .sort((a, b) => a.sort_order - b.sort_order),
      foto: direccionDeFoto(product_images),
    })),
  }
}

// La principal o, si ninguna está marcada, la primera
function direccionDeFoto(imagenes) {
  const [foto] = [...imagenes].sort(
    (a, b) => b.is_main - a.is_main || a.sort_order - b.sort_order,
  )
  if (!foto) return null
  return supabase.storage.from('catalogo').getPublicUrl(foto.storage_path).data.publicUrl
}

// Nace oculto: todavía no tiene precio ni foto. Va al final de su categoría.
export async function crearProducto(datos, productos) {
  const { error } = await supabase.from('products').insert({
    ...aColumnas(datos),
    is_published: false,
    sort_order: ultimaPosicion(productos, datos.categoriaId),
  })
  if (error) throw error
}

// Si cambia de categoría, pasa al final de la nueva
export async function editarProducto(producto, datos, productos) {
  const cambios = aColumnas(datos)
  if (datos.categoriaId !== producto.category_id) {
    cambios.sort_order = ultimaPosicion(productos, datos.categoriaId)
  }
  await actualizar(producto.id, cambios)
}

export async function publicarProducto(id, visible) {
  await actualizar(id, { is_published: visible })
}

function aColumnas({ nombre, descripcion, categoriaId, destacado }) {
  return {
    name: nombre,
    description: descripcion || null,
    category_id: categoriaId,
    is_featured: destacado,
  }
}

async function actualizar(id, cambios) {
  // .select().single() hace que dé error si no se cambió ninguna fila
  const { error } = await supabase
    .from('products')
    .update(cambios)
    .eq('id', id)
    .select('id')
    .single()
  if (error) throw error
}

// ids: todos los productos de esa categoría, en el orden en que tienen que quedar
export async function guardarOrdenProductos(categoriaId, ids) {
  const { error } = await supabase.rpc('ordenar_productos', {
    p_categoria: categoriaId,
    p_ids: ids,
  })
  if (error) throw error
}

// Las presentaciones y los datos de las fotos se borran solos con el producto
// (on delete cascade, F1.5). Los archivos de las fotos hay que borrarlos aparte.
export async function borrarProducto(id) {
  const imagenes = await supabase.from('product_images').select('storage_path').eq('product_id', id)
  if (imagenes.error) throw imagenes.error

  const { error } = await supabase.from('products').delete().eq('id', id).select('id').single()
  if (error) throw error

  if (imagenes.data.length > 0) {
    const rutas = imagenes.data.map((i) => i.storage_path)
    const { error: errorFotos } = await supabase.storage.from('catalogo').remove(rutas)
    // El producto ya se borró: si falla esto, solo queda un archivo sin uso
    if (errorFotos) console.error('No se pudieron borrar las fotos', rutas, errorFotos)
  }
}
