// Lógica de productos que no habla con Supabase.

function normalizar(texto) {
  return (texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // saca los acentos
    .toLowerCase()
    .trim()
}

const porOrden = (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'es')

// Arma un grupo por categoría, con sus productos ordenados.
// "categoriaId" vacío = todas. La búsqueda no distingue mayúsculas ni acentos.
export function agrupar(categorias, productos, { categoriaId = '', busqueda = '' } = {}) {
  const buscado = normalizar(busqueda)
  return categorias
    .filter((c) => !categoriaId || c.id === categoriaId)
    .map((categoria) => ({
      categoria,
      productos: productos
        .filter((p) => p.category_id === categoria.id && normalizar(p.name).includes(buscado))
        .sort(porOrden),
    }))
    .filter((grupo) => grupo.productos.length > 0)
}

// Posición para agregar un producto al final de una categoría
export function ultimaPosicion(productos, categoriaId) {
  const posiciones = productos
    .filter((p) => p.category_id === categoriaId)
    .map((p) => p.sort_order)
  return Math.max(0, ...posiciones) + 1
}

// Numera 1, 2, 3... los productos de "ids"; el resto queda igual
export function aplicarOrden(productos, ids) {
  return productos.map((p) => {
    const i = ids.indexOf(p.id)
    return i === -1 ? p : { ...p, sort_order: i + 1 }
  })
}
