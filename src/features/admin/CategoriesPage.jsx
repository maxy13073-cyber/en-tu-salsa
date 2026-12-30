import { useEffect, useState } from 'react'
import { guardarOrden, leerCategorias, mostrarCategoria } from '../../services/categorias.js'
import { mover, textoCantidad } from '../../utils/categorias.js'
import { mensajeDeErrorDatos } from '../../utils/erroresDatos.js'
import { ErrorMessage } from './AuthForm.jsx'
import { CategoryFormDialog, DeleteCategoryDialog } from './CategoryDialogs.jsx'

const estiloBoton =
  'min-h-11 rounded-lg border border-stone-400 px-3 py-2 font-medium hover:bg-stone-100 disabled:opacity-40'

export default function CategoriesPage() {
  const [categorias, setCategorias] = useState(null)
  const [version, setVersion] = useState(0) // al sumar 1 se vuelve a leer la lista
  const [ventana, setVentana] = useState(null) // { tipo: 'form' | 'borrar', categoria }
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true
    leerCategorias()
      .then((datos) => vigente && setCategorias(datos))
      .catch((e) => {
        console.error(e)
        if (vigente) setError(mensajeDeErrorDatos(e))
      })
      .finally(() => vigente && setOcupado(false))
    return () => {
      vigente = false
    }
  }, [version])

  function releer() {
    setOcupado(true)
    setVersion((v) => v + 1)
  }

  function abrir(tipo, categoria) {
    setAviso('')
    setError('')
    setVentana({ tipo, categoria })
  }

  function terminar(mensaje) {
    setVentana(null)
    setAviso(mensaje)
    releer()
  }

  // Hace un cambio y, salga bien o mal, vuelve a leer lo que quedó guardado
  async function guardar(cambio, mensaje) {
    setAviso('')
    setError('')
    setOcupado(true)
    try {
      await cambio()
      setAviso(mensaje)
    } catch (e) {
      console.error(e)
      setError(mensajeDeErrorDatos(e))
    }
    releer()
  }

  function cambiarOrden(indice, paso) {
    const nueva = mover(categorias, indice, paso)
    setCategorias(nueva) // se ve al instante, mientras se guarda
    guardar(() => guardarOrden(nueva.map((c) => c.id)), 'Orden guardado.')
  }

  function cambiarVisible({ id, name, is_active }) {
    guardar(
      () => mostrarCategoria(id, !is_active),
      is_active ? `"${name}" ya no se ve en la tienda.` : `"${name}" ya se ve en la tienda.`,
    )
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Categorías</h1>
        {categorias && (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => abrir('form')}
            className="rounded-lg bg-red-900 px-4 py-3 font-bold text-white hover:bg-red-800 disabled:opacity-60"
          >
            Nueva categoría
          </button>
        )}
      </div>
      <p className="mt-2 text-stone-600">En la tienda aparecen en este mismo orden.</p>

      <div className="mt-4 space-y-3">
        <p role="status" className={aviso ? 'rounded-lg bg-green-100 p-3 text-green-950' : 'sr-only'}>
          {aviso}
        </p>
        <ErrorMessage>{error}</ErrorMessage>
        {error && !categorias && (
          <button
            type="button"
            onClick={() => {
              setError('')
              releer()
            }}
            className="rounded-lg bg-red-900 px-4 py-3 font-bold text-white hover:bg-red-800"
          >
            Reintentar
          </button>
        )}
      </div>

      {!categorias && !error && <p className="mt-4 text-stone-600">Cargando…</p>}
      {categorias?.length === 0 && <p className="mt-4">Todavía no hay categorías.</p>}

      {categorias?.length > 0 && (
        <ol className="mt-4 space-y-3">
          {categorias.map((categoria, i) => (
            <li key={categoria.id} className="rounded-2xl bg-white p-4 shadow">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold break-words">{categoria.name}</h2>
                  {categoria.description && (
                    <p className="break-words">{categoria.description}</p>
                  )}
                  <p className="text-sm text-stone-600">{textoCantidad(categoria.cantidad)}</p>
                  {!categoria.is_active && (
                    <p className="mt-2 rounded-lg bg-stone-200 px-3 py-2 text-sm">
                      <strong>Oculta.</strong> Ni la categoría ni sus productos se ven en la tienda.
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    aria-label={`Subir ${categoria.name}`}
                    disabled={ocupado || i === 0}
                    onClick={() => cambiarOrden(i, -1)}
                    className={`${estiloBoton} min-w-11`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Bajar ${categoria.name}`}
                    disabled={ocupado || i === categorias.length - 1}
                    onClick={() => cambiarOrden(i, 1)}
                    className={`${estiloBoton} min-w-11`}
                  >
                    ↓
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-label={`Editar ${categoria.name}`}
                  disabled={ocupado}
                  onClick={() => abrir('form', categoria)}
                  className={estiloBoton}
                >
                  Editar
                </button>
                <button
                  type="button"
                  aria-label={`${categoria.is_active ? 'Ocultar' : 'Mostrar'} ${categoria.name}`}
                  disabled={ocupado}
                  onClick={() => cambiarVisible(categoria)}
                  className={estiloBoton}
                >
                  {categoria.is_active ? 'Ocultar' : 'Mostrar'}
                </button>
                <button
                  type="button"
                  aria-label={`Borrar ${categoria.name}`}
                  disabled={ocupado}
                  onClick={() => abrir('borrar', categoria)}
                  className={`${estiloBoton} text-red-900`}
                >
                  Borrar
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      {ventana?.tipo === 'form' && (
        <CategoryFormDialog
          categoria={ventana.categoria}
          categorias={categorias}
          onClose={() => setVentana(null)}
          onSaved={terminar}
        />
      )}
      {ventana?.tipo === 'borrar' && (
        <DeleteCategoryDialog
          categoria={ventana.categoria}
          categorias={categorias}
          onClose={() => setVentana(null)}
          onDeleted={terminar}
        />
      )}
    </>
  )
}
