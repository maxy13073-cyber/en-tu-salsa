// Todo lo que el panel lee y escribe de los combos y las promos automáticas.
import { supabase } from '../lib/supabase.js'
import { armarComponentes, listarPresentaciones } from '../utils/combos.js'
import { borrarArchivos, direccionDeFoto } from './fotos.js'
import { leerStock } from './presentaciones.js'

// Con sesión de administrador también llegan los ocultos y las promos apagadas.
export async function leerCombosYPromos() {
  const [catalogo, combos, promos] = await Promise.all([
    leerStock(),
    supabase
      .from('combos')
      .select(
        'id, name, description, price, image_path, is_active, is_available, combo_items(variant_id, quantity)',
      )
      .order('name'),
    supabase
      .from('promotions')
      .select(
        'id, name, type, is_active, valid_days, notice, category_a_id, category_b_id, discount_percent, min_quantity, unit_price, promotion_products(product_id)',
      )
      .order('type')
      .order('name'),
  ])
  if (combos.error) throw combos.error
  if (promos.error) throw promos.error

  const presentaciones = listarPresentaciones(catalogo)
  return {
    ...catalogo,
    presentaciones,
    combos: combos.data.map(({ combo_items, ...combo }) => ({
      ...combo,
      foto: direccionDeFoto(combo.image_path),
      componentes: armarComponentes(combo_items, presentaciones),
    })),
    promos: promos.data.map(({ promotion_products, ...promo }) => ({
      ...promo,
      productos: promotion_products.map((p) => p.product_id),
    })),
  }
}

// Sin id crea uno nuevo, que nace oculto.
// componentes: [{ id (de la presentación), cantidad }]
export async function guardarCombo(id, { nombre, descripcion, precio, componentes }) {
  const { error } = await supabase.rpc('guardar_combo', {
    p_id: id ?? null,
    p_nombre: nombre,
    p_descripcion: descripcion || null,
    p_precio: precio,
    p_items: componentes.map((c) => ({ presentacion: c.id, cantidad: c.cantidad })),
  })
  if (error) throw error
}

export async function mostrarCombo(id, visible) {
  await actualizar('combos', id, { is_active: visible })
}

export async function marcarDisponible(id, disponible) {
  await actualizar('combos', id, { is_available: disponible })
}

// Los componentes se borran solos con el combo; los productos no se tocan
export async function borrarCombo({ id, image_path }) {
  const { error } = await supabase.from('combos').delete().eq('id', id).select('id').single()
  if (error) throw error
  await borrarArchivos([image_path])
}

export async function activarPromo(id, activa) {
  await actualizar('promotions', id, { is_active: activa })
}

export async function guardarPromoPar(id, { nombre, dias, aviso, porcentaje, categoriaA, categoriaB }) {
  await actualizar('promotions', id, {
    name: nombre,
    valid_days: dias,
    notice: aviso || null,
    discount_percent: porcentaje,
    category_a_id: categoriaA,
    category_b_id: categoriaB,
  })
}

// productos: los id de todos los productos que entran en la promo
export async function guardarPromoCantidad(id, { nombre, dias, aviso, minimo, precio, productos }) {
  const { error } = await supabase.rpc('guardar_promo_cantidad', {
    p_id: id,
    p_nombre: nombre,
    p_dias: dias,
    p_aviso: aviso || null,
    p_minimo: minimo,
    p_precio: precio,
    p_productos: productos,
  })
  if (error) throw error
}

async function actualizar(tabla, id, cambios) {
  // .select().single() hace que dé error si no se cambió ninguna fila
  const { error } = await supabase.from(tabla).update(cambios).eq('id', id).select('id').single()
  if (error) throw error
}
