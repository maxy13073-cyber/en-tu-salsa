import { ErrorMessage } from './AuthForm.jsx'
import { estiloBotonPrincipal } from './estilos.js'

// Muestra cómo salió el último cambio. Queda pegado arriba al bajar por la
// pantalla, así se ve aunque el botón que se tocó esté al final de la lista.
// "edicion" es lo que devuelve useEdicion.
export default function Avisos({ edicion }) {
  const { datos, aviso, error, limpiar, releer } = edicion

  return (
    <div className="sticky top-16 z-5 mt-4 space-y-3">
      <div role="status">
        {aviso && (
          <div className="flex items-center justify-between gap-3 rounded-lg bg-green-100 p-3 text-green-950 shadow">
            <p className="min-w-0 break-words">{aviso}</p>
            <button type="button" onClick={limpiar} className="shrink-0 p-1 font-bold underline">
              Cerrar
            </button>
          </div>
        )}
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      {error && !datos && (
        <button
          type="button"
          onClick={() => {
            limpiar()
            releer()
          }}
          className={estiloBotonPrincipal}
        >
          Reintentar
        </button>
      )}
    </div>
  )
}
