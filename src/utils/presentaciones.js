// Lógica de presentaciones y stock que no habla con Supabase.

// Los cuatro estados (enmiendas E1 y E2)
export const ESTADOS = [
  { clave: 'available', nombre: 'Disponible' },
  { clave: 'limited', nombre: 'Stock limitado' },
  { clave: 'out_of_stock', nombre: 'Sin stock' },
  { clave: 'made_to_order', nombre: 'Solo por pedido' },
]

// Sugerencias para "Se vende por". Se puede escribir cualquier otra.
export const UNIDADES = [
  'unidad',
  'kg',
  'pack',
  'caja',
  'bandeja',
  'porción',
  'media docena',
  'docena',
  'entera',
]

export const CANTIDAD_MAXIMA = 9999

// Lo que se escribe en el casillero de cantidad. Vacío = null = no se controla.
export function leerCantidad(texto) {
  const digitos = texto.replace(/\D/g, '')
  return digitos === '' ? null : Math.min(Number(digitos), CANTIDAD_MAXIMA)
}

// La cantidad nunca cambia el estado sola (enmienda E3). Si parecen no
// coincidir, el panel lo avisa y ofrece el cambio; decide quien lo usa.
export function sugerirEstado({ availability, stock_quantity }) {
  if (stock_quantity === null) return null
  if (stock_quantity === 0 && (availability === 'available' || availability === 'limited')) {
    return { texto: 'Quedan 0, pero todavía se puede pedir.', estado: 'out_of_stock' }
  }
  if (stock_quantity > 0 && availability === 'out_of_stock') {
    return { texto: 'Hay cantidad cargada, pero sigue sin stock.', estado: 'available' }
  }
  return null
}

export function nombreEstado(clave) {
  return ESTADOS.find((e) => e.clave === clave).nombre
}
