import { useState } from 'react'
import Dialog from '../../components/Dialog.jsx'
import { borrarCategoria, crearCategoria, editarCategoria } from '../../services/categorias.js'
import { nombreRepetido, textoCantidad } from '../../utils/categorias.js'
import { mensajeDeErrorDatos } from '../../utils/erroresDatos.js'
import { ErrorMessage, SubmitButton } from './AuthForm.jsx'

const estiloCampo =
  'mt-1 w-full rounded-lg border border-stone-400 bg-white p-3 text-base focus:outline-2 focus:outline-red-900'

function CancelButton({ onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="w-full rounded-lg border border-stone-400 p-3 font-bold hover:bg-stone-100 disabled:opacity-60"
    >
      Cancelar
    </button>
  )
}

// Sirve para crear (sin "categoria") y para editar (con "categoria")
export function CategoryFormDialog({ categoria, categorias, onClose, onSaved }) {
  const [nombre, setNombre] = useState(categoria?.name ?? '')
  const [descripcion, setDescripcion] = useState(categoria?.description ?? '')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  async function guardar(e) {
    e.preventDefault()
    const datos = { nombre: nombre.trim(), descripcion: descripcion.trim() }
    if (!datos.nombre) return setError('Escribí el nombre de la categoría.')
    if (nombreRepetido(datos.nombre, categorias, categoria?.id)) {
      return setError('Ya hay una categoría con ese nombre.')
    }

    setError('')
    setGuardando(true)
    try {
      if (categoria) await editarCategoria(categoria.id, datos)
      else await crearCategoria(datos, categorias)
      onSaved(categoria ? 'Cambios guardados.' : `Se creó "${datos.nombre}".`)
    } catch (err) {
      console.error(err)
      setError(mensajeDeErrorDatos(err))
      setGuardando(false)
    }
  }

  return (
    <Dialog
      titulo={categoria ? 'Editar categoría' : 'Nueva categoría'}
      ocupado={guardando}
      onClose={onClose}
    >
      <form onSubmit={guardar} className="space-y-4">
        <label className="block font-medium">
          Nombre
          <input
            type="text"
            required
            maxLength={60}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className={estiloCampo}
          />
        </label>
        <label className="block font-medium">
          Descripción (opcional)
          <textarea
            rows={3}
            maxLength={200}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            className={estiloCampo}
          />
        </label>
        <ErrorMessage>{error}</ErrorMessage>
        <SubmitButton enviando={guardando}>Guardar</SubmitButton>
        <CancelButton onClick={onClose} disabled={guardando} />
      </form>
    </Dialog>
  )
}

export function DeleteCategoryDialog({ categoria, categorias, onClose, onDeleted }) {
  const [destino, setDestino] = useState('')
  const [borrando, setBorrando] = useState(false)
  const [error, setError] = useState('')
  const otras = categorias.filter((c) => c.id !== categoria.id)
  const tieneProductos = categoria.cantidad > 0
  const sinDestinos = tieneProductos && otras.length === 0
  const destinoElegido = otras.find((c) => c.id === destino)

  async function borrar(e) {
    e.preventDefault()
    setError('')
    setBorrando(true)
    try {
      await borrarCategoria(categoria.id, tieneProductos ? destino : null)
      onDeleted(`Se borró "${categoria.name}".`)
    } catch (err) {
      console.error(err)
      setError(mensajeDeErrorDatos(err))
      setBorrando(false)
    }
  }

  return (
    <Dialog titulo={`Borrar "${categoria.name}"`} ocupado={borrando} onClose={onClose}>
      <form onSubmit={borrar} className="space-y-4">
        {tieneProductos && (
          <p className="rounded-lg bg-amber-100 p-3 text-amber-950">
            <strong>Atención:</strong> esta categoría tiene {textoCantidad(categoria.cantidad)}.
            {sinDestinos
              ? ' Para borrarla, primero creá otra categoría a donde pasarlos.'
              : ' No se borran: elegí a qué categoría pasarlos.'}
          </p>
        )}

        {tieneProductos && !sinDestinos && (
          <label className="block font-medium">
            Pasar los productos a
            <select
              required
              value={destino}
              onChange={(e) => setDestino(e.target.value)}
              className={estiloCampo}
            >
              <option value="">Elegí una categoría</option>
              {otras.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.is_active ? '' : ' (oculta)'}
                </option>
              ))}
            </select>
          </label>
        )}

        {destinoElegido && destinoElegido.is_active !== categoria.is_active && (
          <p>
            {destinoElegido.is_active
              ? 'Esa categoría se ve en la tienda: los productos van a volver a verse, salvo los que estén ocultos.'
              : 'Esa categoría está oculta: los productos van a dejar de verse en la tienda.'}
          </p>
        )}

        <p>
          La categoría se borra para siempre. Si solo querés que no se vea en la tienda, usá
          “Ocultar”.
        </p>
        <ErrorMessage>{error}</ErrorMessage>
        {!sinDestinos && (
          <SubmitButton enviando={borrando}>
            {tieneProductos ? 'Pasar productos y borrar' : 'Borrar categoría'}
          </SubmitButton>
        )}
        <CancelButton onClick={onClose} disabled={borrando} />
      </form>
    </Dialog>
  )
}
