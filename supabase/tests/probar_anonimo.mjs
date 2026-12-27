// Prueba "desde afuera" (F1.6): se conecta igual que lo haría un visitante,
// con la clave publishable, y verifica que puede leer pero NO escribir.
// Uso, desde la carpeta del proyecto:
//   node --env-file=.env.local supabase/tests/probar_anonimo.mjs
import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const clave = process.env.VITE_SUPABASE_ANON_KEY

if (!url || !clave) {
  console.error('Faltan las variables de .env.local. ¿Usaste --env-file=.env.local?')
  process.exit(1)
}
if (clave.startsWith('sb_secret_')) {
  console.error('Esa es la clave SECRETA: esta prueba va con la publishable.')
  process.exit(1)
}

const supabase = createClient(url, clave, { auth: { persistSession: false } })

const ID_INEXISTENTE = '00000000-0000-0000-0000-000000000000'
const tablas = {
  categories: ['id', ID_INEXISTENTE],
  products: ['id', ID_INEXISTENTE],
  product_variants: ['id', ID_INEXISTENTE],
  product_images: ['id', ID_INEXISTENTE],
  combos: ['id', ID_INEXISTENTE],
  combo_items: ['id', ID_INEXISTENTE],
  promotions: ['id', ID_INEXISTENTE],
  promotion_products: ['promotion_id', ID_INEXISTENTE],
  store_settings: ['id', 0],
  business_hours: ['id', ID_INEXISTENTE],
}

const SIN_PERMISO = '42501' // código de Postgres para "permiso denegado"
let fallos = 0

function revisar(ok, error) {
  if (ok) return 'OK'
  fallos++
  return `FALLO (${error ? `${error.code} ${error.message}` : 'lo dejó pasar'})`
}

const resumen = {}
for (const [tabla, [columna, valor]] of Object.entries(tablas)) {
  const leer = await supabase.from(tabla).select('*').limit(1)
  const crear = await supabase.from(tabla).insert({})
  const editar = await supabase.from(tabla).update({ [columna]: valor }).eq(columna, valor)
  const borrar = await supabase.from(tabla).delete().eq(columna, valor)

  resumen[tabla] = {
    'puede leer': revisar(!leer.error, leer.error),
    'NO crea': revisar(crear.error?.code === SIN_PERMISO, crear.error),
    'NO edita': revisar(editar.error?.code === SIN_PERMISO, editar.error),
    'NO borra': revisar(borrar.error?.code === SIN_PERMISO, borrar.error),
  }
}

console.table(resumen)
console.log(
  fallos === 0
    ? '✅ Todo bien: un visitante puede leer pero no puede escribir.'
    : `❌ Hay ${fallos} fallo(s). Copiá esta tabla completa y pasásela a Claude.`
)
process.exitCode = fallos === 0 ? 0 : 1
