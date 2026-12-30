import { useEffect, useState } from 'react'
import { leerStock } from '../../services/presentaciones.js'
import { agrupar } from '../../utils/productos.js'
import Avisos from './Avisos.jsx'
import Filtros from './Filtros.jsx'
import StockControl from './StockControl.jsx'
import { useEdicion } from './useEdicion.js'
import { useStock } from './useStock.js'

// Todas las presentaciones juntas, para actualizar el stock del día
export default function StockPage() {
  const edicion = useEdicion(leerStock)
  const { datos, setDatos, ocupado, error, releer } = edicion
  const stock = useStock((id, cambios) => setDatos((d) => aplicarCambios(d, id, cambios)))
  const { hayPendientes } = stock
  const [categoriaId, setCategoriaId] = useState('') // '' = todas
  const [busqueda, setBusqueda] = useState('')

  // Al volver a esta pantalla del celular, se lee de nuevo por si el stock
  // cambió desde otro dispositivo
  useEffect(() => {
    const alVolver = () => {
      if (!document.hidden && !hayPendientes()) releer()
    }
    document.addEventListener('visibilitychange', alVolver)
    return () => document.removeEventListener('visibilitychange', alVolver)
  })

  const categorias = datos?.categorias ?? []
  const filtro = categorias.some((c) => c.id === categoriaId) ? categoriaId : ''
  const conPresentaciones = (datos?.productos ?? []).filter((p) => p.product_variants.length > 0)
  const grupos = agrupar(categorias, conPresentaciones, { categoriaId: filtro, busqueda })

  return (
    <>
      <h1 className="text-2xl font-bold">Stock rápido</h1>
      <p className="mt-2 text-stone-600">
        Los cambios se guardan solos. La cantidad es opcional: vacía significa que no se controla, y
        no baja sola cuando hay un pedido.
      </p>

      <Avisos edicion={edicion} />
      {!datos && !error && <p className="mt-4 text-stone-600">Cargando…</p>}

      {datos && (
        <>
          <Filtros
            categorias={categorias}
            busqueda={busqueda}
            onBusqueda={setBusqueda}
            categoriaId={filtro}
            onCategoria={setCategoriaId}
          />
          {grupos.length === 0 && (
            <p className="mt-4">
              {busqueda.trim() ? 'No hay productos con ese nombre.' : 'Todavía no hay productos acá.'}
            </p>
          )}
        </>
      )}

      {grupos.map(({ categoria, productos }) => (
        <section key={categoria.id} className="mt-6">
          <h2 className="text-lg font-bold">
            {categoria.name}
            {!categoria.is_active && ' (oculta)'}
          </h2>
          <ul className="mt-2 divide-y divide-stone-200 rounded-2xl bg-white px-4 shadow">
            {productos.flatMap((producto) =>
              producto.product_variants.map((presentacion) => (
                <li key={presentacion.id} className="py-3">
                  <h3 className="font-bold break-words">
                    {producto.name}{' '}
                    <span className="text-sm font-normal text-stone-600">
                      {presentacion.label}
                      {!(producto.is_published && presentacion.is_active) && ' (oculto)'}
                    </span>
                  </h3>
                  <StockControl
                    presentacion={presentacion}
                    nombre={`${producto.name}, ${presentacion.label}`}
                    stock={stock}
                    ocupado={ocupado}
                  />
                </li>
              )),
            )}
          </ul>
        </section>
      ))}
    </>
  )
}

function aplicarCambios(datos, id, cambios) {
  return {
    ...datos,
    productos: datos.productos.map((p) => ({
      ...p,
      product_variants: p.product_variants.map((v) => (v.id === id ? { ...v, ...cambios } : v)),
    })),
  }
}
