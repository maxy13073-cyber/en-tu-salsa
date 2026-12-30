import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  guardarOrdenPresentaciones,
  leerProductoConPresentaciones,
  mostrarPresentacion,
} from '../../services/presentaciones.js'
import { mover } from '../../utils/categorias.js'
import { formatoPrecio } from '../../utils/dinero.js'
import Avisos from './Avisos.jsx'
import { estiloBoton, estiloBotonPrincipal } from './estilos.js'
import StockControl from './StockControl.jsx'
import { useEdicion } from './useEdicion.js'
import { useStock } from './useStock.js'
import { DeleteVariantDialog, VariantFormDialog } from './VariantDialogs.jsx'

// Las presentaciones de un producto: precio, estado, cantidad y orden
export default function VariantsPage() {
  const { id } = useParams()
  const edicion = useEdicion(useCallback(() => leerProductoConPresentaciones(id), [id]))
  const { datos, setDatos, ocupado: ocupadoEdicion, error, limpiar, releer, guardar } = edicion
  const stock = useStock((idPresentacion, cambios) =>
    setDatos((d) => ({
      ...d,
      presentaciones: d.presentaciones.map((p) =>
        p.id === idPresentacion ? { ...p, ...cambios } : p,
      ),
    })),
  )
  const [ventana, setVentana] = useState(null) // { tipo: 'form' | 'borrar', presentacion }

  const producto = datos?.producto
  const presentaciones = datos?.presentaciones ?? []
  const activas = presentaciones.filter((p) => p.is_active).length
  // Mientras se guarda el stock, los demás botones esperan
  const ocupado = ocupadoEdicion || stock.guardando

  function abrir(tipo, presentacion) {
    limpiar()
    setVentana({ tipo, presentacion })
  }

  function terminar(mensaje) {
    setVentana(null)
    releer(mensaje)
  }

  function cambiarOrden(indice, paso) {
    const nueva = mover(presentaciones, indice, paso)
    setDatos({ ...datos, presentaciones: nueva }) // se ve al instante
    guardar(() => guardarOrdenPresentaciones(id, nueva.map((p) => p.id)), 'Orden guardado.')
  }

  function cambiarVisible({ id: idPresentacion, label, is_active }) {
    guardar(
      () => mostrarPresentacion(idPresentacion, !is_active),
      `"${label}" ${is_active ? 'quedó oculta' : 'ya no está oculta'}.`,
    )
  }

  return (
    <>
      <Link
        to="/admin/productos"
        state={{ categoriaId: producto?.category_id }}
        className="inline-block py-2 font-medium text-red-900 underline"
      >
        ← Volver a Productos
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 text-2xl font-bold break-words">
          {producto?.name ?? 'Presentaciones'}
        </h1>
        {datos && (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => abrir('form')}
            className={estiloBotonPrincipal}
          >
            Nueva presentación
          </button>
        )}
      </div>
      <p className="mt-2 text-stone-600">
        Las formas en que se vende, cada una con su precio. El estado y la cantidad se guardan solos.
      </p>

      <Avisos edicion={edicion} />
      {!datos && !error && <p className="mt-4 text-stone-600">Cargando…</p>}

      {producto && !producto.is_published && (
        <p className="mt-4 rounded-lg bg-stone-200 px-3 py-2 text-sm">
          <strong>Este producto está oculto.</strong>{' '}
          {activas > 0
            ? 'Para que se vea en la tienda, tocá "Mostrar" en Productos.'
            : 'Para poder mostrarlo, agregale una presentación.'}
        </p>
      )}

      <ol className="mt-4 space-y-3">
        {presentaciones.map((presentacion, i) => {
          const { label, unit, price, is_active } = presentacion
          // Un producto a la vista no puede quedarse sin nada para elegir
          const esLaUnica = producto.is_published && is_active && activas === 1
          return (
            <li key={presentacion.id} className="rounded-2xl bg-white p-4 shadow">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="font-bold break-words">{label}</h2>
                  <p>
                    {formatoPrecio(price)}{' '}
                    <span className="text-sm text-stone-600">por {unit}</span>
                  </p>
                </div>
                {presentaciones.length > 1 && (
                  <div className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      aria-label={`Subir ${label}`}
                      disabled={ocupado || i === 0}
                      onClick={() => cambiarOrden(i, -1)}
                      className={`${estiloBoton} min-w-11`}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      aria-label={`Bajar ${label}`}
                      disabled={ocupado || i === presentaciones.length - 1}
                      onClick={() => cambiarOrden(i, 1)}
                      className={`${estiloBoton} min-w-11`}
                    >
                      ↓
                    </button>
                  </div>
                )}
              </div>

              <StockControl
                presentacion={presentacion}
                nombre={label}
                stock={stock}
                ocupado={ocupadoEdicion}
              />

              {!is_active && (
                <p className="mt-3 rounded-lg bg-stone-200 px-3 py-2 text-sm">
                  <strong>Oculta.</strong> No se ve en la tienda.
                </p>
              )}

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-label={`Editar ${label}`}
                  disabled={ocupado}
                  onClick={() => abrir('form', presentacion)}
                  className={estiloBoton}
                >
                  Editar nombre y precio
                </button>
                <button
                  type="button"
                  aria-label={`${is_active ? 'Ocultar' : 'Mostrar'} ${label}`}
                  disabled={ocupado || esLaUnica}
                  onClick={() => cambiarVisible(presentacion)}
                  className={estiloBoton}
                >
                  {is_active ? 'Ocultar' : 'Mostrar'}
                </button>
                {/* Para borrar, primero hay que ocultarla */}
                {!is_active && (
                  <button
                    type="button"
                    aria-label={`Borrar ${label}`}
                    disabled={ocupado}
                    onClick={() => abrir('borrar', presentacion)}
                    className={`${estiloBoton} text-red-900`}
                  >
                    Borrar
                  </button>
                )}
              </div>
              {esLaUnica && (
                <p className="mt-2 text-sm text-stone-600">
                  Es la única a la vista. Para dejar de venderla, ocultá el producto.
                </p>
              )}
            </li>
          )
        })}
      </ol>

      {ventana?.tipo === 'form' && (
        <VariantFormDialog
          productoId={id}
          presentacion={ventana.presentacion}
          presentaciones={presentaciones}
          onClose={() => setVentana(null)}
          onSaved={terminar}
        />
      )}
      {ventana?.tipo === 'borrar' && (
        <DeleteVariantDialog
          presentacion={ventana.presentacion}
          onClose={() => setVentana(null)}
          onDeleted={terminar}
        />
      )}
    </>
  )
}
