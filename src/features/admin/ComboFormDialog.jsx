import { useState } from 'react'
import Dialog from '../../components/Dialog.jsx'
import { guardarCombo } from '../../services/combos.js'
import { nombreRepetido } from '../../utils/categorias.js'
import { precioPorSeparado } from '../../utils/combos.js'
import { formatoPrecio, leerPrecio } from '../../utils/dinero.js'
import { mensajeDeErrorDatos } from '../../utils/erroresDatos.js'
import { CancelButton, ErrorMessage, SubmitButton } from './AuthForm.jsx'
import { estiloBoton, estiloCampo } from './estilos.js'
import PriceField from './PriceField.jsx'

// Sirve para crear (sin "combo") y para editar (con "combo").
// "presentaciones" son todas las del catálogo.
export default function ComboFormDialog({ combo, combos, presentaciones, onClose, onSaved }) {
  const [nombre, setNombre] = useState(combo?.name ?? '')
  const [descripcion, setDescripcion] = useState(combo?.description ?? '')
  const [precio, setPrecio] = useState(combo ? formatoPrecio(combo.price).slice(1) : '')
  const [componentes, setComponentes] = useState(combo?.componentes ?? [])
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const precioLeido = leerPrecio(precio)
  const separado = precioPorSeparado(componentes)
  const unidades = componentes.reduce((total, c) => total + c.cantidad, 0)
  const paraElegir = presentaciones.filter(
    (p) => p.visible && !componentes.some((c) => c.id === p.id),
  )
  const categorias = [...new Set(paraElegir.map((p) => p.categoria))]

  function agregar(id) {
    const elegida = presentaciones.find((p) => p.id === id)
    if (elegida) setComponentes([...componentes, { ...elegida, cantidad: 1 }])
  }

  function cambiarCantidad(id, cantidad) {
    setComponentes(componentes.map((c) => (c.id === id ? { ...c, cantidad } : c)))
  }

  async function guardar(e) {
    e.preventDefault()
    const datos = {
      nombre: nombre.trim(),
      descripcion: descripcion.trim(),
      precio: precioLeido,
      componentes,
    }
    if (!datos.nombre) return setError('Escribí el nombre del combo.')
    if (nombreRepetido(datos.nombre, combos, combo?.id)) {
      return setError('Ya hay un combo con ese nombre. Fijate si está oculto.')
    }
    if (unidades < 2) return setError('Agregá al menos 2 productos al combo.')
    if (!datos.precio) return setError('Revisá el precio: sin centavos. Por ejemplo, 12500.')

    setError('')
    setGuardando(true)
    try {
      await guardarCombo(combo?.id, datos)
      onSaved(
        combo
          ? 'Cambios guardados.'
          : `Se creó "${datos.nombre}". Está oculto: agregale una foto y tocá "Mostrar".`,
      )
    } catch (err) {
      console.error(err)
      setError(mensajeDeErrorDatos(err))
      setGuardando(false)
    }
  }

  return (
    <Dialog titulo={combo ? 'Editar combo' : 'Nuevo combo'} ocupado={guardando} onClose={onClose}>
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
            rows={2}
            maxLength={300}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            className={estiloCampo}
          />
        </label>

        <fieldset>
          <legend className="font-medium">Qué trae</legend>
          <ul className="mt-1 space-y-2">
            {componentes.map(({ id, producto, presentacion, cantidad, visible }) => (
              <li key={id} className="rounded-lg border border-stone-300 p-3">
                <p className="break-words">
                  <strong>{producto}</strong> · {presentacion}
                  {!visible && ' (oculto)'}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Una unidad menos de ${producto}, ${presentacion}`}
                    disabled={cantidad === 1}
                    onClick={() => cambiarCantidad(id, cantidad - 1)}
                    className={`${estiloBoton} min-w-11`}
                  >
                    −
                  </button>
                  <span role="status" className="min-w-8 text-center text-lg font-bold">
                    {cantidad}
                  </span>
                  <button
                    type="button"
                    aria-label={`Una unidad más de ${producto}, ${presentacion}`}
                    disabled={cantidad === 99}
                    onClick={() => cambiarCantidad(id, cantidad + 1)}
                    className={`${estiloBoton} min-w-11`}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    aria-label={`Quitar ${producto}, ${presentacion}`}
                    onClick={() => setComponentes(componentes.filter((c) => c.id !== id))}
                    className={`${estiloBoton} ml-auto text-red-900`}
                  >
                    Quitar
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <label className="mt-2 block">
            <span className="text-sm">Agregar un producto</span>
            <select value="" onChange={(e) => agregar(e.target.value)} className={estiloCampo}>
              <option value="">Elegí un producto</option>
              {categorias.map((categoria) => (
                <optgroup key={categoria} label={categoria}>
                  {paraElegir
                    .filter((p) => p.categoria === categoria)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.producto} · {p.presentacion} ({formatoPrecio(p.precio)})
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
        </fieldset>

        <PriceField label="Precio del combo" value={precio} onChange={setPrecio} />
        {componentes.length > 0 && (
          <p className="rounded-lg bg-stone-100 p-3 text-sm">
            Por separado cuesta <strong>{formatoPrecio(separado)}</strong>.{' '}
            {precioLeido && precioLeido < separado && (
              <>El cliente ahorra {formatoPrecio(separado - precioLeido)}.</>
            )}
            {precioLeido && precioLeido >= separado && (
              <strong>Con este precio, el combo no le conviene al cliente.</strong>
            )}
          </p>
        )}

        <ErrorMessage>{error}</ErrorMessage>
        <SubmitButton enviando={guardando}>Guardar</SubmitButton>
        <CancelButton onClick={onClose} disabled={guardando} />
      </form>
    </Dialog>
  )
}
