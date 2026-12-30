// Precios en pesos argentinos, sin centavos: 12500 ↔ "$12.500"

export function formatoPrecio(numero) {
  return `$${Number(numero).toLocaleString('es-AR', { maximumFractionDigits: 0 })}`
}

// Entiende "12500", "12.500" y "$ 12.500". Devuelve null si no es un precio
// claro (ej. "12,5" o "12.50"), para no guardar un número equivocado.
export function leerPrecio(texto) {
  const limpio = texto.replace(/[$\s]/g, '')
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(limpio)) return null
  const numero = Number(limpio.replaceAll('.', ''))
  return numero > 0 ? numero : null
}
