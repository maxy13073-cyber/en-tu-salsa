import { useEffect, useState } from 'react'
import Dialog from '../../components/Dialog.jsx'
import { mensajeDeErrorDatos } from '../../utils/erroresDatos.js'
import { esChica, textoPeso } from '../../utils/imagenes.js'
import { ErrorDeFoto, prepararFoto } from '../../utils/prepararFoto.js'
import { CancelButton, ErrorMessage, SubmitButton } from './AuthForm.jsx'

// Elegir una foto, ver cómo queda y recién ahí guardarla.
// "actual" es la dirección de la foto que se va a reemplazar (si hay).
// "onGuardar" recibe la foto ya convertida a WebP.
export default function PhotoDialog({ titulo, actual, onGuardar, onClose, onSaved }) {
  const [foto, setFoto] = useState(null) // { blob, ancho, alto, url }
  const [preparando, setPreparando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const ocupado = preparando || guardando

  // Libera la memoria de la vista previa al cambiarla o cerrar la ventana
  useEffect(() => () => foto && URL.revokeObjectURL(foto.url), [foto])

  async function elegir(e) {
    const [archivo] = e.target.files
    e.target.value = '' // permite volver a elegir el mismo archivo
    if (!archivo) return

    setError('')
    setFoto(null)
    setPreparando(true)
    try {
      const lista = await prepararFoto(archivo)
      setFoto({ ...lista, url: URL.createObjectURL(lista.blob) })
    } catch (err) {
      console.error(err)
      setError(
        err instanceof ErrorDeFoto ? err.message : 'No se pudo preparar la foto. Probá con otra.',
      )
    }
    setPreparando(false)
  }

  async function guardar(e) {
    e.preventDefault()
    setError('')
    setGuardando(true)
    try {
      await onGuardar(foto.blob)
      onSaved('Foto guardada.')
    } catch (err) {
      console.error(err)
      setError(mensajeDeErrorDatos(err))
      setGuardando(false)
    }
  }

  const vista = foto?.url ?? actual

  return (
    <Dialog titulo={titulo} ocupado={guardando} onClose={onClose}>
      <form onSubmit={guardar} className="space-y-4">
        {vista && !preparando && (
          <figure>
            <img
              src={vista}
              alt={foto ? 'Vista previa de la foto nueva' : 'Foto actual'}
              className="max-h-72 w-full rounded-lg bg-stone-200 object-contain"
            />
            <figcaption className="mt-2 text-sm text-stone-600">
              {foto
                ? `Así va a quedar. ${foto.ancho} × ${foto.alto} píxeles, ${textoPeso(foto.blob.size)}.`
                : 'Foto actual.'}
            </figcaption>
          </figure>
        )}
        <p role="status">{preparando && 'Preparando la foto…'}</p>
        {foto && esChica(foto) && (
          <p className="rounded-lg bg-amber-100 p-3 text-sm text-amber-950">
            Es una foto chica: en la tienda se puede ver borrosa. Si tenés una más grande, usá esa.
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {/* En el celular, "capture" abre directamente la cámara */}
          <FileButton disabled={ocupado} onChange={elegir} capture="environment" soloCelular>
            Sacar foto
          </FileButton>
          <FileButton disabled={ocupado} onChange={elegir}>
            {foto ? 'Elegir otra' : 'Elegir foto'}
          </FileButton>
        </div>

        <ErrorMessage>{error}</ErrorMessage>
        {foto && <SubmitButton enviando={guardando}>Guardar foto</SubmitButton>}
        <CancelButton onClick={onClose} disabled={guardando} />
      </form>
    </Dialog>
  )
}

function FileButton({ children, disabled, soloCelular = false, ...resto }) {
  return (
    <label
      className={`min-h-11 flex-1 cursor-pointer items-center justify-center rounded-lg border border-stone-400 px-3 py-2 text-center font-medium hover:bg-stone-100 has-focus-visible:outline-2 has-focus-visible:outline-red-900 has-disabled:cursor-default has-disabled:opacity-40 ${
        soloCelular ? 'hidden pointer-coarse:flex' : 'flex'
      }`}
    >
      {children}
      <input type="file" accept="image/*" disabled={disabled} className="sr-only" {...resto} />
    </label>
  )
}
