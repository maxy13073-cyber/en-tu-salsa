import { useState } from 'react'
import { guardarOrden, leerCategorias, mostrarCategoria } from '../../services/categorias.js'
import { cambiarFotoCategoria, quitarFotoCategoria } from '../../services/fotos.js'
import { mover, textoCantidad } from '../../utils/categorias.js'
import Avisos from './Avisos.jsx'
import { CategoryFormDialog, DeleteCategoryDialog } from './CategoryDialogs.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'
import { estiloBoton, estiloBotonPrincipal } from './estilos.js'
import PhotoDialog from './PhotoDialog.jsx'
import { useEdicion } from './useEdicion.js'

export default function CategoriesPage() {
  const edicion = useEdicion(leerCategorias)
  const { datos: categorias, setDatos, ocupado, error, limpiar, releer, guardar } = edicion
  const [ventana, setVentana] = useState(null) // { tipo: 'form' | 'foto' | 'quitar' | 'borrar', categoria }

  function abrir(tipo, categoria) {
    limpiar()
    setVentana({ tipo, categoria })
  }

  function terminar(mensaje) {
    setVentana(null)
    releer(mensaje)
  }

  function cambiarOrden(indice, paso) {
    const nueva = mover(categorias, indice, paso)
    setDatos(nueva) // se ve al instante, mientras se guarda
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
            className={estiloBotonPrincipal}
          >
            Nueva categoría
          </button>
        )}
      </div>
      <p className="mt-2 text-stone-600">En la tienda aparecen en este mismo orden.</p>

      <Avisos edicion={edicion} />

      {!categorias && !error && <p className="mt-4 text-stone-600">Cargando…</p>}
      {categorias?.length === 0 && <p className="mt-4">Todavía no hay categorías.</p>}

      {categorias?.length > 0 && (
        <ol className="mt-4 space-y-3">
          {categorias.map((categoria, i) => (
            <li key={categoria.id} className="rounded-2xl bg-white p-4 shadow">
              <div className="flex items-start gap-3">
                {categoria.foto && (
                  <img
                    src={categoria.foto}
                    alt=""
                    className={`size-16 shrink-0 rounded-lg object-cover ${categoria.is_active ? '' : 'opacity-50'}`}
                  />
                )}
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
                  aria-label={`${categoria.foto ? 'Cambiar' : 'Agregar'} foto de ${categoria.name}`}
                  disabled={ocupado}
                  onClick={() => abrir('foto', categoria)}
                  className={estiloBoton}
                >
                  {categoria.foto ? 'Cambiar foto' : 'Agregar foto'}
                </button>
                {categoria.foto && (
                  <button
                    type="button"
                    aria-label={`Quitar foto de ${categoria.name}`}
                    disabled={ocupado}
                    onClick={() => abrir('quitar', categoria)}
                    className={estiloBoton}
                  >
                    Quitar foto
                  </button>
                )}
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
      {ventana?.tipo === 'foto' && (
        <PhotoDialog
          titulo={`Foto de ${ventana.categoria.name}`}
          actual={ventana.categoria.foto}
          onGuardar={(blob) => cambiarFotoCategoria(ventana.categoria, blob)}
          onClose={() => setVentana(null)}
          onSaved={terminar}
        />
      )}
      {ventana?.tipo === 'quitar' && (
        <ConfirmDialog
          titulo={`Quitar la foto de "${ventana.categoria.name}"`}
          boton="Quitar foto"
          onConfirmar={async () => {
            await quitarFotoCategoria(ventana.categoria)
            terminar('Foto quitada.')
          }}
          onClose={() => setVentana(null)}
        >
          <p>La foto se borra para siempre. La categoría y sus productos no cambian.</p>
        </ConfirmDialog>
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
