// Lógica de combos que no habla con Supabase.

// Todas las presentaciones del catálogo, en el orden de la tienda y con los
// datos de su producto. "visible" = un cliente la puede ver en la tienda.
export function listarPresentaciones({ categorias, productos }) {
  return categorias.flatMap((categoria) =>
    productos
      .filter((p) => p.category_id === categoria.id)
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'es'))
      .flatMap((producto) =>
        producto.product_variants.map((v) => ({
          id: v.id,
          producto: producto.name,
          presentacion: v.label,
          categoria: categoria.name,
          precio: Number(v.price),
          availability: v.availability,
          visible: v.is_active && producto.is_published && categoria.is_active,
        })),
      ),
  )
}

// Le pone a cada componente del combo los datos de su presentación.
// items: [{ variant_id, quantity }]
export function armarComponentes(items, presentaciones) {
  const cantidades = new Map(items.map((i) => [i.variant_id, i.quantity]))
  return presentaciones
    .filter((p) => cantidades.has(p.id))
    .map((p) => ({ ...p, cantidad: cantidades.get(p.id) }))
}

// El estado del combo sale de su marca manual y del de sus componentes. Gana el
// más restrictivo: si falta uno, no se puede armar; si uno se hace por pedido,
// el combo entero espera. "motivos" explica por qué, para mostrarlo en el panel.
export function estadoDelCombo({ is_available, componentes }) {
  if (!is_available) return { estado: 'out_of_stock', motivos: ['lo marcaste sin stock'] }

  const faltan = componentes.filter((c) => !c.visible || c.availability === 'out_of_stock')
  if (faltan.length > 0 || componentes.length === 0) {
    return {
      estado: 'out_of_stock',
      motivos: faltan.map((c) => `${c.producto} está ${c.visible ? 'sin stock' : 'oculto'}`),
    }
  }
  for (const estado of ['made_to_order', 'limited']) {
    const causas = componentes.filter((c) => c.availability === estado)
    if (causas.length > 0) return { estado, motivos: causas.map((c) => `por ${c.producto}`) }
  }
  return { estado: 'available', motivos: [] }
}

// Lo que costaría comprar todo por separado
export function precioPorSeparado(componentes) {
  return componentes.reduce((total, c) => total + c.precio * c.cantidad, 0)
}
