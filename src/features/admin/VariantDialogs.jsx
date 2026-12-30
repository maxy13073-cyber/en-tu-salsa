import { useId, useState } from 'react'
import Dialog from '../../components/Dialog.jsx'
import {
  borrarPresentacion,
  crearPresentacion,
  editarPresentacion,
} from '../../services/presentaciones.js'
import { nombreRepetido } from '../../utils/categorias.js'
import { formatoPrecio, leerPrecio } from '../../utils/dinero.js'
import { mensajeDeErrorDatos } from '../../utils/erroresDatos.js'
import { ESTADOS, UNIDADES } from '../../utils/presentaciones.js'
import { CancelButton, ErrorMessage, SubmitButton } from './AuthForm.jsx'
import { estiloCampo } from './estilos.js'

// Sirve para crear (sin "presentacion") y para editar (con "presentacion").
// Al editar, el estado y la cantidad se cambian en la lista, no acá.
export function VariantFormDialog({ productoId, presentacion, presentaciones, onClose, onSaved }) {
  const [nombre, setNombre] = useState(presentacion?.label ?? '')
  const [unidad, setUnidad] = useState(presentacion?.unit ?? '')
  const [precio, setPrecio] = useState(
    presentacion ? formatoPrecio(presentacion.price).slice(1) : '',
  )
  const [estado, setEstado] = useState('available')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const idUnidades = useId()
  const precioLeido = leerPrecio(precio)

  async function guardar(e) {
    e.preventDefault()
    const datos = { nombre: nombre.trim(), unidad: unidad.trim(), precio: precioLeido, estado }
    if (!datos.nombre) return setError('Escribí el nombre de la presentación.')
    if (!datos.unidad) return setError('Completá "Se vende por".')
    if (!datos.precio) return setError('Revisá el precio: sin centavos. Por ejemplo, 12500.')
    const otras = presentaciones.map((p) => ({ id: p.id, name: p.label }))
    if (nombreRepetido(datos.nombre, otras, presentacion?.id)) {
      return setError('Este producto ya tiene una presentación con ese nombre.')
    }

    setError('')
    setGuardando(true)
    try {
      if (presentacion) {
        await editarPresentacion(presentacion.id, datos)
        onSaved('Cambios guardados.')
      } else {
        await crearPresentacion(productoId, datos, presentaciones)
        onSaved(`Se agregó "${datos.nombre}".`)
      }
    } catch (err) {
      console.error(err)
      setError(mensajeDeErrorDatos(err))
      setGuardando(false)
    }
  }

  return (
    <Dialog
      titulo={presentacion ? 'Editar presentación' : 'Nueva presentación'}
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
            placeholder="Ej.: Pack x 16 unidades"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className={estiloCampo}
          />
        </label>
        <label className="block font-medium">
          Se vende por
          <input
            type="text"
            required
            maxLength={30}
            list={idUnidades}
            autoCapitalize="none"
            placeholder="Ej.: pack, kg, porción"
            value={unidad}
            onChange={(e) => setUnidad(e.target.value)}
            className={estiloCampo}
          />
          <datalist id={idUnidades}>
            {UNIDADES.map((u) => (
              <option key={u} value={u} />
            ))}
          </datalist>
        </label>
        <div>
          <label className="block font-medium">
            Precio
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              required
              maxLength={12}
              placeholder="Ej.: 12500"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
              className={estiloCampo}
            />
          </label>
          {precioLeido && (
            <p className="mt-1 text-sm text-stone-600">
              Se va a ver así: <strong>{formatoPrecio(precioLeido)}</strong>
            </p>
          )}
        </div>
        {!presentacion && (
          <label className="block font-medium">
            Estado
            <select
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
              className={estiloCampo}
            >
              {ESTADOS.map(({ clave, nombre: texto }) => (
                <option key={clave} value={clave}>
                  {texto}
                </option>
              ))}
            </select>
          </label>
        )}
        <ErrorMessage>{error}</ErrorMessage>
        <SubmitButton enviando={guardando}>Guardar</SubmitButton>
        <CancelButton onClick={onClose} disabled={guardando} />
      </form>
    </Dialog>
  )
}

export function DeleteVariantDialog({ presentacion, onClose, onDeleted }) {
  const [borrando, setBorrando] = useState(false)
  const [error, setError] = useState('')

  async function borrar(e) {
    e.preventDefault()
    setError('')
    setBorrando(true)
    try {
      await borrarPresentacion(presentacion.id)
      onDeleted(`Se borró "${presentacion.label}".`)
    } catch (err) {
      console.error(err)
      setError(mensajeDeErrorDatos(err))
      setBorrando(false)
    }
  }

  return (
    <Dialog titulo={`Borrar "${presentacion.label}"`} ocupado={borrando} onClose={onClose}>
      <form onSubmit={borrar} className="space-y-4">
        <p className="rounded-lg bg-amber-100 p-3 text-amber-950">
          <strong>Atención:</strong> se borra para siempre, con su precio y su cantidad. Si más
          adelante la podés volver a vender, dejala oculta.
        </p>
        <ErrorMessage>{error}</ErrorMessage>
        <SubmitButton enviando={borrando}>Borrar definitivamente</SubmitButton>
        <CancelButton onClick={onClose} disabled={borrando} />
      </form>
    </Dialog>
  )
}
