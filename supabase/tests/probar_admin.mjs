// Prueba de F1.8: el administrador entra y puede escribir, y el registro está cerrado.
// Uso: node --env-file=.env.local supabase/tests/probar_admin.mjs
// Pide el email y la contraseña al ejecutarse. No los guarda en ningún lado.
import { createClient } from '@supabase/supabase-js'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'

const url = process.env.VITE_SUPABASE_URL
const clave = process.env.VITE_SUPABASE_ANON_KEY

let fallas = 0
function resultado(ok, texto, detalle = '') {
  if (!ok) fallas++
  console.log(`${ok ? '✅ OK   ' : '❌ FALLA'} ${texto}${!ok && detalle ? ` → ${detalle}` : ''}`)
}

// Hace una pregunta en la terminal. Si "oculto" es true, no muestra lo que se escribe.
function preguntar(texto, oculto = false) {
  return new Promise((resolver) => {
    process.stdout.write(texto)
    const salida = oculto
      ? new Writable({ write: (_datos, _codificacion, listo) => listo() })
      : process.stdout
    const rl = createInterface({ input: process.stdin, output: salida, terminal: true })
    if (!oculto) rl.setPrompt(texto)
    rl.once('line', (respuesta) => {
      rl.close()
      if (oculto) process.stdout.write('\n')
      resolver(respuesta)
    })
  })
}

function nuevoCliente() {
  return createClient(url, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

async function probar() {
  if (!url || !clave) {
    resultado(false, 'Variables de .env.local', 'faltan VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY')
    return
  }

  // 1) Configuración pública de Auth (solo lectura, no crea usuarios)
  const respuesta = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: clave } })
  if (!respuesta.ok) {
    resultado(false, 'Leer la configuración de Auth', `HTTP ${respuesta.status}`)
    return
  }
  const config = await respuesta.json()
  resultado(config.disable_signup === true, 'El registro de usuarios nuevos está cerrado')
  resultado(config.external?.email === true, 'El login con email sigue habilitado')
  resultado(!config.external?.anonymous_users, 'El ingreso anónimo está apagado')

  // 2) Login del administrador
  const email = (await preguntar('\nEmail del administrador: ')).trim()
  const password = await preguntar('Contraseña (no se ve al escribir): ', true)
  console.log('')

  const admin = nuevoCliente()
  const { data: sesion, error: errorLogin } = await admin.auth.signInWithPassword({ email, password })
  resultado(!errorLogin, 'El administrador inicia sesión', errorLogin?.message)
  if (errorLogin) return

  resultado(sesion.user.app_metadata?.role === 'admin', 'El usuario tiene la marca role = admin')

  // 3) Crear una categoría oculta de prueba, verla solo como admin y borrarla
  const slug = `prueba-f18-${Date.now()}`
  const { data: creada, error: errorCrear } = await admin
    .from('categories')
    .insert({ name: 'PRUEBA F1.8', slug, sort_order: 999, is_active: false })
    .select()
    .single()
  resultado(!errorCrear, 'El administrador puede crear una categoría', errorCrear?.message)

  if (creada) {
    const { data: vistas, error: errorVer } = await nuevoCliente()
      .from('categories').select('id').eq('id', creada.id)
    resultado(!errorVer && vistas.length === 0, 'Un visitante no ve esa categoría oculta', errorVer?.message)

    const { data: borradas, error: errorBorrar } = await admin
      .from('categories').delete().eq('id', creada.id).select()
    resultado(!errorBorrar && borradas.length === 1, 'El administrador puede borrarla (no queda nada)', errorBorrar?.message)
  }

  await admin.auth.signOut({ scope: 'local' })
}

try {
  await probar()
} catch (error) {
  resultado(false, 'Error inesperado', error.message)
}
console.log(fallas === 0 ? '\n🎉 Todo OK' : `\n⚠️ ${fallas} prueba(s) con falla`)
process.exitCode = fallas === 0 ? 0 : 1
