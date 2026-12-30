import { useEffect, useState } from 'react'
import { leerResumen } from '../../services/resumen.js'
import { ErrorMessage } from './AuthForm.jsx'

const ESTADOS = [
  { clave: 'available', nombre: 'Disponibles' },
  { clave: 'limited', nombre: 'Stock limitado' },
  { clave: 'out_of_stock', nombre: 'Sin stock' },
  { clave: 'made_to_order', nombre: 'Solo por pedido' },
]

function Dato({ nombre, valor }) {
  return (
    <div className="flex flex-col-reverse justify-end rounded-2xl bg-white p-4 shadow">
      <dt>{nombre}</dt>
      <dd className="text-3xl font-bold text-red-900">{valor}</dd>
    </div>
  )
}

export default function SummaryPage() {
  const [resumen, setResumen] = useState(null)
  const [error, setError] = useState(false)
  const [intento, setIntento] = useState(0) // al sumar 1 se vuelve a leer

  useEffect(() => {
    let vigente = true // evita usar una respuesta que llega cuando ya se salió de la pantalla
    leerResumen()
      .then((datos) => vigente && setResumen(datos))
      .catch((e) => {
        console.error(e)
        if (vigente) setError(true)
      })
    return () => {
      vigente = false
    }
  }, [intento])

  function reintentar() {
    setError(false)
    setIntento(intento + 1)
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Resumen</h1>

      {error && (
        <div className="mt-4 space-y-3">
          <ErrorMessage>
            No se pudieron leer los datos. Revisá tu conexión a internet y probá de nuevo.
          </ErrorMessage>
          <button
            type="button"
            onClick={reintentar}
            className="rounded-lg bg-red-900 px-4 py-3 font-bold text-white hover:bg-red-800"
          >
            Reintentar
          </button>
        </div>
      )}

      {!error && !resumen && <p className="mt-4 text-stone-600">Cargando…</p>}

      {!error && resumen && (
        <>
          <h2 className="mt-6 text-lg font-bold">Productos</h2>
          <dl className="mt-2 grid grid-cols-2 gap-3">
            <Dato nombre="En la tienda" valor={resumen.visibles} />
            <Dato nombre="Ocultos" valor={resumen.ocultos} />
          </dl>

          <h2 className="mt-6 text-lg font-bold">Presentaciones en la tienda</h2>
          <p className="text-sm text-stone-600">
            Un producto puede tener más de una. Por ejemplo: fideos finos y anchos.
          </p>
          <dl className="mt-2 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {ESTADOS.map(({ clave, nombre }) => (
              <Dato key={clave} nombre={nombre} valor={resumen.cantidades[clave]} />
            ))}
          </dl>

          <h2 className="mt-6 text-lg font-bold">Qué está sin stock</h2>
          {resumen.sinStock.length === 0 ? (
            <p className="mt-2">No hay nada sin stock.</p>
          ) : (
            <ul className="mt-2 divide-y divide-stone-200 rounded-2xl bg-white px-4 shadow">
              {resumen.sinStock.map(({ id, producto, presentacion }) => (
                <li key={id} className="py-3">
                  <span className="font-medium">{producto}</span>
                  <span className="block text-sm text-stone-600">{presentacion}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  )
}
