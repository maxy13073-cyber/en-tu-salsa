// Cuenta lo que muestra la pantalla de resumen. No habla con Supabase:
// recibe los productos ya leídos y devuelve los números.

// Un producto se ve en la tienda si está publicado Y su categoría está activa
function seVe(producto) {
  return producto.is_published && producto.categories.is_active
}

export function armarResumen(productos) {
  const visibles = productos.filter(seVe)
  const cantidades = { available: 0, limited: 0, out_of_stock: 0, made_to_order: 0 }
  const sinStock = []

  for (const producto of visibles) {
    for (const presentacion of producto.product_variants) {
      if (!presentacion.is_active) continue
      cantidades[presentacion.availability] += 1
      if (presentacion.availability === 'out_of_stock') {
        sinStock.push({
          id: presentacion.id,
          producto: producto.name,
          presentacion: presentacion.label,
        })
      }
    }
  }

  sinStock.sort(
    (a, b) =>
      a.producto.localeCompare(b.producto, 'es') ||
      a.presentacion.localeCompare(b.presentacion, 'es'),
  )

  return {
    visibles: visibles.length,
    ocultos: productos.length - visibles.length,
    cantidades,
    sinStock,
  }
}
