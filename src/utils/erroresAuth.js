// Traduce los errores de Supabase Auth a mensajes que se entiendan.
const MENSAJES = {
  invalid_credentials: 'El email o la contraseña no son correctos.',
  email_address_invalid: 'Ese email no es válido.',
  validation_failed: 'Revisá que el email esté bien escrito.',
  email_address_not_authorized:
    'Supabase todavía no puede enviar mails a esa dirección. Avisale al desarrollador.',
  over_email_send_rate_limit: 'Se pidieron demasiados mails. Esperá un rato y probá de nuevo.',
  over_request_rate_limit: 'Demasiados intentos. Esperá unos minutos y probá de nuevo.',
  weak_password: 'Esa contraseña es muy fácil de adivinar. Elegí otra más larga.',
  same_password: 'La contraseña nueva tiene que ser distinta de la anterior.',
}

export function mensajeDeError(error) {
  if (MENSAJES[error?.code]) return MENSAJES[error.code]
  if (error?.name === 'AuthRetryableFetchError') {
    return 'No se pudo conectar. Revisá tu conexión a internet y probá de nuevo.'
  }
  // Los errores propios (sin código de Supabase) ya vienen en español
  if (error?.constructor === Error) return error.message
  return `Algo salió mal. Probá de nuevo. (${error?.code ?? error?.message ?? 'sin detalle'})`
}
