// Lógica de las promos automáticas (enmienda E4) que no habla con Supabase.
import { formatoPrecio } from './dinero.js'

// "numero" es como se guarda en la base: 0 = domingo ... 6 = sábado
export const DIAS = [
  { numero: 1, nombre: 'lunes' },
  { numero: 2, nombre: 'martes' },
  { numero: 3, nombre: 'miércoles' },
  { numero: 4, nombre: 'jueves' },
  { numero: 5, nombre: 'viernes' },
  { numero: 6, nombre: 'sábado' },
  { numero: 0, nombre: 'domingo' },
]

// En la base, una lista vacía significa "todos los días"
export function diasElegidos(guardados) {
  return guardados.length === 0 ? DIAS.map((d) => d.numero) : guardados
}

export function diasParaGuardar(elegidos) {
  return elegidos.length === DIAS.length ? [] : [...elegidos].sort((a, b) => a - b)
}

// [2, 3, 4, 5] → "de martes a viernes" · [2, 4] → "martes y jueves"
export function textoDias(guardados) {
  const posiciones = DIAS.flatMap((d, i) => (guardados.includes(d.numero) ? [i] : []))
  if (posiciones.length === 0 || posiciones.length === DIAS.length) return 'todos los días'

  const nombres = posiciones.map((i) => DIAS[i].nombre)
  const ultimo = nombres.at(-1)
  const seguidos = posiciones.at(-1) - posiciones[0] === posiciones.length - 1
  if (seguidos && nombres.length > 2) return `de ${nombres[0]} a ${ultimo}`
  if (nombres.length === 1) return ultimo
  return `${nombres.slice(0, -1).join(', ')} y ${ultimo}`
}

// La regla de la promo en una oración. Se arma con los datos, así nunca queda
// vieja si cambian el porcentaje o el precio.
export function textoRegla(promo, categorias) {
  if (promo.type === 'pair_discount') {
    const nombre = (id) => categorias.find((c) => c.id === id)?.name
    return `${Number(promo.discount_percent)}% de descuento en ${nombre(promo.category_a_id)} y ${nombre(promo.category_b_id)}, llevando al menos uno de cada categoría.`
  }
  return `Llevando ${promo.min_quantity} o más, cada uno a ${formatoPrecio(promo.unit_price)}.`
}

// Entiende "10" y "10%". Devuelve null si no es un número entero de 1 a 99.
export function leerPorcentaje(texto) {
  const limpio = texto.replace(/[%\s]/g, '')
  return /^[1-9]\d?$/.test(limpio) ? Number(limpio) : null
}

// Por qué la promo no va a funcionar como se espera (lista vacía = todo bien)
export function problemasDePromo(promo, { categorias, productos }) {
  if (promo.type === 'pair_discount') {
    return categorias
      .filter((c) => [promo.category_a_id, promo.category_b_id].includes(c.id) && !c.is_active)
      .map((c) => `La categoría ${c.name} está oculta, así que esta promo no se puede aplicar.`)
  }
  const incluidos = productos.filter((p) => promo.productos.includes(p.id))
  if (incluidos.length === 0) return ['No tiene ningún producto elegido.']
  const sinRebaja = incluidos.filter((p) =>
    p.product_variants.some((v) => v.is_active && Number(v.price) <= Number(promo.unit_price)),
  )
  if (sinRebaja.length === 0) return []
  const nombres = sinRebaja.map((p) => p.name).join(', ')
  return [`Sin rebaja, porque ya cuestan lo mismo o menos que el precio de la promo: ${nombres}.`]
}
