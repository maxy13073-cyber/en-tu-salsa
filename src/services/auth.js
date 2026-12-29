// Todo lo que tiene que ver con entrar y salir del panel.
// Las pantallas usan estas funciones y no hablan con Supabase Auth directamente.
import { supabase } from '../lib/supabase.js'

// Solo sirve para decidir qué pantalla mostrar. La seguridad real está en
// Supabase (RLS + is_admin()), que controla cada operación por su cuenta.
export function esAdmin(sesion) {
  return sesion?.user?.app_metadata?.role === 'admin'
}

export async function ingresar(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  if (!esAdmin(data.session)) {
    await salir()
    throw new Error('Este usuario no tiene permiso para usar el panel.')
  }
}

// scope 'local' = cierra la sesión solo en este dispositivo. Matías y Mili
// comparten el usuario: si sale uno, el otro tiene que seguir adentro.
export async function salir() {
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error) throw error
}

export async function pedirRecuperacion(email) {
  // Dirección a la que vuelve el enlace del mail. Tiene que estar autorizada en
  // Supabase: Authentication → URL Configuration → Redirect URLs.
  const redirectTo = window.location.origin + import.meta.env.BASE_URL
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
  if (error) throw error
}

export async function guardarClaveNueva(password) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}

// Avisa cada vez que cambia la sesión (también al abrir la página).
// Devuelve la función para dejar de escuchar.
export function escucharSesion(avisar) {
  const { data } = supabase.auth.onAuthStateChange((_evento, sesion) => avisar(sesion))
  return () => data.subscription.unsubscribe()
}

// El enlace del mail vuelve así:  .../en-tu-salsa/#access_token=...&type=recovery
// o, si venció o ya se usó:       .../en-tu-salsa/#error=...&error_code=otp_expired
// El sitio también usa el # para sus rutas, así que lo leemos una sola vez antes
// de que arranque el router y lo cambiamos por la pantalla que corresponde
// (de paso, los datos de acceso no quedan a la vista en la dirección).
async function leerEnlaceDelMail() {
  const datos = new URLSearchParams(window.location.hash.slice(1))
  const irA = (ruta) => window.history.replaceState(null, '', `#${ruta}`)

  if (datos.has('error') || datos.has('error_code')) {
    irA('/admin/nueva-clave')
    return { ok: false }
  }
  if (datos.get('type') === 'recovery' && datos.has('access_token')) {
    irA('/admin/nueva-clave')
    const { error } = await supabase.auth.setSession({
      access_token: datos.get('access_token'),
      refresh_token: datos.get('refresh_token') ?? '',
    })
    return { ok: !error }
  }
  return null // Se abrió el sitio normalmente, sin enlace de recuperación
}

export const enlaceDelMail = leerEnlaceDelMail().catch(() => ({ ok: false }))
