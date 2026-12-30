import { useEffect, useId, useRef } from 'react'

// Ventana que aparece encima de la pantalla. Usa <dialog>, que ya trae el
// navegador: se cierra con Escape y no deja tocar lo que quedó atrás.
// Mientras "ocupado" es true (se está guardando) no se puede cerrar.
export default function Dialog({ titulo, ocupado = false, onClose, children }) {
  const ref = useRef(null)
  const idTitulo = useId()

  useEffect(() => {
    const dialogo = ref.current
    dialogo.showModal()
    return () => dialogo.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        // Cancelar el selector de archivos también avisa por acá: no es para la ventana
        if (e.target !== e.currentTarget) return
        e.preventDefault() // la ventana la cierra React, no el navegador
        if (!ocupado) onClose()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl bg-white p-6 text-stone-800 shadow-xl backdrop:bg-black/50"
    >
      <h2 id={idTitulo} className="mb-4 text-xl font-bold">
        {titulo}
      </h2>
      {children}
    </dialog>
  )
}
