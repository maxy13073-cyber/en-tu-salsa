// Traduce los errores al leer o guardar datos del panel.
export function mensajeDeErrorDatos(error) {
  const codigo = error?.code
  const detalle = `${error?.message ?? ''} ${error?.details ?? ''}`

  if (codigo === '23503') {
    // Un dato está relacionado con otro que se quiere borrar o que ya no existe
    if (detalle.includes('"promotions"')) {
      return 'No se puede borrar porque se usa en una promoción. Primero cambiá esa promoción.'
    }
    if (detalle.includes('"combo_items"')) {
      return 'No se puede borrar porque forma parte de un combo. Primero sacalo de ese combo.'
    }
    if (detalle.includes('is not present in table "products"')) {
      return 'Este producto ya no existe. Puede que lo hayan borrado desde otro dispositivo.'
    }
    if (detalle.includes('is not present')) {
      return 'La categoría elegida ya no existe. Cerrá esta ventana, recargá la página y probá de nuevo.'
    }
    return 'No se puede borrar porque tiene productos. Elegí a qué categoría pasarlos.'
  }
  if (codigo === 'PT422') {
    return 'Un producto elegido ya no existe. Cerrá esta ventana, recargá la página y probá de nuevo.'
  }
  if (codigo === '23505') return 'Ya existe otra igual. Probá con otro nombre.'
  if (codigo === 'PGRST116' || codigo === 'PT404') {
    return 'Eso ya no existe. Puede que lo hayan borrado desde otro dispositivo.'
  }
  if (codigo === 'PT409') {
    return 'La lista cambió desde otro dispositivo y el orden no se guardó. Probá de nuevo.'
  }
  if (codigo === '42501' || codigo === 'PGRST301' || codigo === 'PGRST303' || /jwt|row-level security/i.test(detalle)) {
    return 'Tu sesión venció. Cerrá sesión y volvé a ingresar.'
  }
  if (/fetch|network|load failed/i.test(detalle)) {
    return 'No se pudo conectar. Revisá tu conexión a internet y probá de nuevo.'
  }
  return `Algo salió mal. Probá de nuevo. (${codigo || error?.message || 'sin detalle'})`
}
