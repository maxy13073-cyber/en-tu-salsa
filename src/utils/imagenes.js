// Lógica de fotos que no habla con Supabase ni usa la pantalla.

export const LADO_MAXIMO = 1600 // píxeles
export const PESO_MAXIMO = 2 * 1024 * 1024 // 2 MB, el límite del bucket (F1.7)
export const LADO_CHICO = 600 // con menos que esto se puede ver borrosa

// Achica las medidas para que entren en 1600 × 1600 sin deformar la foto.
// Si ya entra, no la agranda.
export function medidasFinales(ancho, alto) {
  const escala = Math.min(1, LADO_MAXIMO / Math.max(ancho, alto))
  return {
    ancho: Math.max(1, Math.round(ancho * escala)),
    alto: Math.max(1, Math.round(alto * escala)),
  }
}

export function esChica({ ancho, alto }) {
  return Math.max(ancho, alto) < LADO_CHICO
}

// HEIC/HEIF: el formato en que guardan las fotos los iPhone (y algunos Samsung)
export function esHeic({ name = '', type = '' }) {
  return /hei[cf]/i.test(type) || /\.hei[cf]$/i.test(name)
}

// Cada foto se guarda con un nombre que no se repite. El navegador recuerda
// cada archivo durante un año: si se reusara el nombre, seguiría viéndose la vieja.
export function rutaNueva(carpeta) {
  const azar = crypto.getRandomValues(new Uint8Array(12))
  const nombre = Array.from(azar, (n) => n.toString(16).padStart(2, '0')).join('')
  return `${carpeta}/${nombre}.webp`
}

// 250000 → "244 KB"
export function textoPeso(bytes) {
  const kb = bytes / 1024
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} KB`
  return `${(kb / 1024).toFixed(1).replace('.', ',')} MB`
}
