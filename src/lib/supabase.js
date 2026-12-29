// Conexión única a Supabase. Todo el proyecto importa "supabase" desde acá.
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Si faltan las variables, avisamos claro en vez de fallar de forma rara.
if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    'Faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY en .env.local. Completalas y reiniciá "npm run dev".'
  )
}

// Protección (regla de oro #3): la clave secreta nunca puede ir en el frontend.
if (supabaseKey.startsWith('sb_secret_')) {
  throw new Error(
    'Pusiste la clave SECRETA de Supabase. En el frontend va solo la publishable (sb_publishable_...).'
  )
}

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    // Los enlaces de "recuperar contraseña" los leemos nosotros en
    // src/services/auth.js, porque chocan con las rutas con # del sitio.
    detectSessionInUrl: false,
  },
})
