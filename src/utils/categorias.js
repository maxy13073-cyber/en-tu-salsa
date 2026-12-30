// Lógica de categorías que no habla con Supabase.

// "Comidas y Otros" → "comidas-y-otros"
export function crearSlug(nombre) {
  const slug = nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // saca los acentos
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return slug || 'categoria'
}

// Si el slug ya está usado, prueba con -2, -3...
export function slugLibre(nombre, categorias) {
  const usados = new Set(categorias.map((c) => c.slug))
  const base = crearSlug(nombre)
  let slug = base
  for (let n = 2; usados.has(slug); n++) slug = `${base}-${n}`
  return slug
}

// Compara sin importar mayúsculas ni acentos. "idPropio" evita que, al editar,
// una categoría choque con ella misma.
export function nombreRepetido(nombre, categorias, idPropio) {
  return categorias.some(
    (c) =>
      c.id !== idPropio &&
      c.name.trim().localeCompare(nombre.trim(), 'es', { sensitivity: 'base' }) === 0,
  )
}

// Devuelve una lista nueva con el elemento movido un lugar (-1 sube, +1 baja)
export function mover(lista, indice, paso) {
  const nueva = [...lista]
  const [elemento] = nueva.splice(indice, 1)
  nueva.splice(indice + paso, 0, elemento)
  return nueva
}

export function textoCantidad(cantidad) {
  if (cantidad === 0) return 'Sin productos'
  return cantidad === 1 ? '1 producto' : `${cantidad} productos`
}
