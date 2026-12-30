import { useState } from 'react'
import Dialog from '../../components/Dialog.jsx'
import { borrarProducto, crearProducto, editarProducto } from '../../services/productos.js'
import { nombreRepetido } from '../../utils/categorias.js'
import { mensajeDeErrorDatos } from '../../utils/erroresDatos.js'
import { CancelButton, ErrorMessage, SubmitButton } from './AuthForm.jsx'
import { estiloCampo } from './estilos.js'

// Sirve para crear (sin "producto") y para editar (con "producto")
export function ProductFormDialog({
  producto,
  productos,
  categorias,
  categoriaInicial,
  onClose,
  onSaved,
}) {
  const [nombre, setNombre] = useState(producto?.name ?? '')
  const [descripcion, setDescripcion] = useState(producto?.description ?? '')
  const [categoriaId, setCategoriaId] = useState(producto?.category_id ?? categoriaInicial)
  const [destacado, setDestacado] = useState(producto?.is_featured ?? false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const cambiaCategoria = producto && categoriaId !== producto.category_id

  async function guardar(e) {
    e.preventDefault()
    const datos = {
      nombre: nombre.trim(),
      descripcion: descripcion.trim(),
      categoriaId,
      destacado,
    }
    if (!datos.nombre) return setError('Escribí el nombre del producto.')
    if (nombreRepetido(datos.nombre, productos, producto?.id)) {
      return setError('Ya hay un producto con ese nombre. Fijate si está oculto.')
    }

    setError('')
    setGuardando(true)
    try {
      if (producto) {
        await editarProducto(producto, datos, productos)
        onSaved('Cambios guardados.')
      } else {
        await crearProducto(datos, productos)
        onSaved(`Se creó "${datos.nombre}". Está oculto: ahora cargale una presentación con precio y una foto.`, categoriaId)
      }
    } catch (err) {
      console.error(err)
      setError(mensajeDeErrorDatos(err))
      setGuardando(false)
    }
  }

  return (
    <Dialog
      titulo={producto ? 'Editar producto' : 'Nuevo producto'}
      ocupado={guardando}
      onClose={onClose}
    >
      <form onSubmit={guardar} className="space-y-4">
        <label className="block font-medium">
          Nombre
          <input
            type="text"
            required
            maxLength={80}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className={estiloCampo}
          />
        </label>
        <label className="block font-medium">
          Descripción (opcional)
          <textarea
            rows={3}
            maxLength={300}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            className={estiloCampo}
          />
        </label>
        <label className="block font-medium">
          Categoría
          <select
            required
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
            className={estiloCampo}
          >
            <option value="">Elegí una categoría</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.is_active ? '' : ' (oculta)'}
              </option>
            ))}
          </select>
        </label>
        {cambiaCategoria && <p className="text-sm">Va a quedar al final de esa categoría.</p>}
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={destacado}
            onChange={(e) => setDestacado(e.target.checked)}
            className="mt-1 size-5 shrink-0 accent-red-900"
          />
          <span>
            <span className="font-medium">Destacado</span>
            <span className="block text-sm text-stone-600">
              Va a aparecer también en la portada de la tienda.
            </span>
          </span>
        </label>
        {!producto && (
          <p className="rounded-lg bg-stone-200 p-3 text-sm">
            Se crea oculto. Vas a poder mostrarlo cuando tenga una presentación con precio.
          </p>
        )}
        <ErrorMessage>{error}</ErrorMessage>
        <SubmitButton enviando={guardando}>Guardar</SubmitButton>
        <CancelButton onClick={onClose} disabled={guardando} />
      </form>
    </Dialog>
  )
}

export function DeleteProductDialog({ producto, onClose, onDeleted }) {
  const [seguro, setSeguro] = useState(false)
  const [borrando, setBorrando] = useState(false)
  const [error, setError] = useState('')

  async function borrar(e) {
    e.preventDefault()
    setError('')
    setBorrando(true)
    try {
      await borrarProducto(producto.id)
      onDeleted(`Se borró "${producto.name}".`)
    } catch (err) {
      console.error(err)
      setError(mensajeDeErrorDatos(err))
      setBorrando(false)
    }
  }

  return (
    <Dialog titulo={`Borrar "${producto.name}"`} ocupado={borrando} onClose={onClose}>
      <form onSubmit={borrar} className="space-y-4">
        <p className="rounded-lg bg-amber-100 p-3 text-amber-950">
          <strong>Atención:</strong> se borra para siempre, con sus precios y sus fotos. Si más
          adelante lo podés volver a vender, dejalo oculto.
        </p>
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            required
            checked={seguro}
            onChange={(e) => setSeguro(e.target.checked)}
            className="mt-1 size-5 shrink-0 accent-red-900"
          />
          Entiendo que no se puede recuperar
        </label>
        <ErrorMessage>{error}</ErrorMessage>
        <SubmitButton enviando={borrando}>Borrar definitivamente</SubmitButton>
        <CancelButton onClick={onClose} disabled={borrando} />
      </form>
    </Dialog>
  )
}
