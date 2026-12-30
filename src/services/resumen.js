import { supabase } from '../lib/supabase.js'
import { armarResumen } from '../utils/resumen.js'

// Lee de Supabase solo lo necesario para el resumen del panel.
// Con sesión de administrador también llegan los productos ocultos.
export async function leerResumen() {
  const { data, error } = await supabase
    .from('products')
    .select(
      'name, is_published, categories(is_active), product_variants(id, label, availability, is_active)',
    )
  if (error) throw error
  return armarResumen(data)
}
