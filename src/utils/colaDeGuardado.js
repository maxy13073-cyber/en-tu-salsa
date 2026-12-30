// Guarda solo, sin botón "Guardar": espera un momento por si siguen tocando
// (cinco toques en "+" se guardan una sola vez) y nunca manda dos cambios de la
// misma fila a la vez, así el último siempre gana. No habla con Supabase.
//
// guardar(id, cambios):   función que guarda (devuelve una promesa)
// alGuardar(id, cambios): se llama cuando quedaron guardados
// alCambiar(id, fila):    fila = { cambios, estado: 'guardando' | 'guardado' | 'error', error }
export function crearCola({ guardar, alGuardar, alCambiar }) {
  const filas = new Map() // id → { pendientes, enviando, reloj }
  const hay = (cambios) => Object.keys(cambios).length > 0

  function avisar(id, estado, error) {
    const { enviando, pendientes } = filas.get(id)
    alCambiar(id, { cambios: { ...enviando, ...pendientes }, estado, error })
  }

  function cambiar(id, cambios, espera = 0) {
    if (!filas.has(id)) filas.set(id, { pendientes: {}, enviando: null, reloj: null })
    const fila = filas.get(id)
    fila.pendientes = { ...fila.pendientes, ...cambios }
    clearTimeout(fila.reloj)
    fila.reloj = setTimeout(() => enviar(id), espera)
    avisar(id, 'guardando')
  }

  async function enviar(id) {
    const fila = filas.get(id)
    clearTimeout(fila.reloj)
    fila.reloj = null
    if (fila.enviando || !hay(fila.pendientes)) return

    fila.enviando = fila.pendientes
    fila.pendientes = {}
    avisar(id, 'guardando')
    try {
      await guardar(id, fila.enviando)
      alGuardar(id, fila.enviando)
      fila.enviando = null
    } catch (error) {
      // No se pierde: queda pendiente para reintentar
      fila.pendientes = { ...fila.enviando, ...fila.pendientes }
      fila.enviando = null
      avisar(id, 'error', error)
      return
    }
    avisar(id, hay(fila.pendientes) ? 'guardando' : 'guardado')
    // Si tocaron algo mientras se guardaba y ya pasó la espera, sale ahora
    if (!fila.reloj) enviar(id)
  }

  return {
    cambiar,
    enviar,
    enviarTodo: () => [...filas.keys()].forEach(enviar),
    ocupada: () => [...filas.values()].some((f) => f.enviando || hay(f.pendientes)),
  }
}
