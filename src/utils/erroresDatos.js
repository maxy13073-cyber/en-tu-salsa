// Traduce los errores al leer o guardar datos del panel.
export function mensajeDeErrorDatos(error) {
  const codigo = error?.code
  const detalle = `${error?.message ?? ''} ${error?.details ?? ''}`

  if (codigo === '23503') {
    // La base no deja borrar algo que otra tabla está usando
    return detalle.includes('"promotions"')
      ? 'No se puede borrar porque se usa en una promoción. Primero cambiá esa promoción.'
      : 'No se puede borrar porque tiene productos. Elegí a qué categoría pasarlos.'
  }
  if (codigo === '23505') return 'Ya existe otra igual. Probá con otro nombre.'
  if (codigo === 'PGRST116' || codigo === 'PT404') {
    return 'Esa categoría ya no existe. Puede que la hayan borrado desde otro dispositivo.'
  }
  if (codigo === '42501' || codigo === 'PGRST301' || codigo === 'PGRST303') {
    return 'Tu sesión venció. Cerrá sesión y volvé a ingresar.'
  }
  if (/fetch|network|load failed/i.test(detalle)) {
    return 'No se pudo conectar. Revisá tu conexión a internet y probá de nuevo.'
  }
  return `Algo salió mal. Probá de nuevo. (${codigo || error?.message || 'sin detalle'})`
}
