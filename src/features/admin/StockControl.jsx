import { mensajeDeErrorDatos } from '../../utils/erroresDatos.js'
import {
  CANTIDAD_MAXIMA,
  ESTADOS,
  leerCantidad,
  nombreEstado,
  sugerirEstado,
} from '../../utils/presentaciones.js'
import { estiloBoton } from './estilos.js'

const COLORES = {
  available: 'bg-green-50',
  limited: 'bg-amber-100',
  out_of_stock: 'bg-stone-200',
  made_to_order: 'bg-sky-50',
}

// Estado y cantidad de una presentación. Se guarda solo al tocar.
// "stock" es lo que devuelve useStock; "nombre" es para los lectores de pantalla.
export default function StockControl({ presentacion, nombre, stock, ocupado }) {
  const { id } = presentacion
  const fila = stock.filas[id]
  // Lo que se tocó se ve al instante, aunque todavía se esté guardando
  const { availability, stock_quantity } = { ...presentacion, ...fila?.cambios }
  const sugerencia = sugerirEstado({ availability, stock_quantity })

  return (
    <div className="mt-2">
      <div className="flex gap-2">
        <select
          aria-label={`Estado de ${nombre}`}
          value={availability}
          disabled={ocupado}
          onChange={(e) => stock.cambiarEstado(id, e.target.value)}
          className={`min-h-11 min-w-0 flex-1 rounded-lg border border-stone-400 px-2 text-base ${COLORES[availability]}`}
        >
          {ESTADOS.map(({ clave, nombre: texto }) => (
            <option key={clave} value={clave}>
              {texto}
            </option>
          ))}
        </select>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            aria-label={`Restar uno a ${nombre}`}
            disabled={ocupado || !stock_quantity}
            onClick={() => stock.cambiarCantidad(id, stock_quantity - 1)}
            className={`${estiloBoton} min-w-11 touch-manipulation`}
          >
            −
          </button>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            aria-label={`Cantidad de ${nombre}`}
            placeholder="–"
            value={stock_quantity ?? ''}
            disabled={ocupado}
            onFocus={(e) => e.target.select()}
            onChange={(e) => stock.cambiarCantidad(id, leerCantidad(e.target.value))}
            className="w-14 rounded-lg border border-stone-400 bg-white text-center text-base"
          />
          <button
            type="button"
            aria-label={`Sumar uno a ${nombre}`}
            disabled={ocupado || stock_quantity >= CANTIDAD_MAXIMA}
            onClick={() => stock.cambiarCantidad(id, (stock_quantity ?? 0) + 1)}
            className={`${estiloBoton} min-w-11 touch-manipulation`}
          >
            +
          </button>
        </div>
      </div>

      {sugerencia && (
        <p className="mt-2 text-sm">
          {sugerencia.texto}{' '}
          <button
            type="button"
            aria-label={`Pasar ${nombre} a ${nombreEstado(sugerencia.estado)}`}
            disabled={ocupado}
            onClick={() => stock.cambiarEstado(id, sugerencia.estado)}
            className="py-2 font-bold text-red-900 underline"
          >
            Pasar a {nombreEstado(sugerencia.estado)}
          </button>
        </p>
      )}

      <div role="status" className="text-sm">
        {fila?.estado === 'guardando' && <p className="mt-1 text-stone-600">Guardando…</p>}
        {fila?.estado === 'guardado' && <p className="mt-1 text-green-800">✓ Guardado</p>}
        {fila?.estado === 'error' && (
          <p className="mt-1 rounded-lg bg-red-100 p-3 text-red-900">
            <strong>No se guardó.</strong> {mensajeDeErrorDatos(fila.error)}{' '}
            <button
              type="button"
              onClick={() => stock.reintentar(id)}
              className="py-1 font-bold underline"
            >
              Reintentar
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
