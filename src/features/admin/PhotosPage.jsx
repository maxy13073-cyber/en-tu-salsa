import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  agregarFoto,
  borrarFoto,
  cambiarFoto,
  direccionDeFoto,
  guardarOrdenFotos,
  leerProductoConFotos,
} from '../../services/fotos.js'
import { mover } from '../../utils/categorias.js'
import Avisos from './Avisos.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'
import { estiloBoton, estiloBotonPrincipal } from './estilos.js'
import PhotoDialog from './PhotoDialog.jsx'
import { useEdicion } from './useEdicion.js'

// Las fotos de un producto. La primera es la principal.
export default function PhotosPage() {
  const { id } = useParams()
  const edicion = useEdicion(useCallback(() => leerProductoConFotos(id), [id]))
  const { datos, setDatos, ocupado, error, limpiar, releer, guardar } = edicion
  const [ventana, setVentana] = useState(null) // { tipo: 'foto' | 'borrar', foto }

  const producto = datos?.producto
  const fotos = datos?.fotos ?? []

  function abrir(tipo, foto) {
    limpiar()
    setVentana({ tipo, foto })
  }

  function terminar(mensaje) {
    setVentana(null)
    releer(mensaje)
  }

  function cambiarOrden(indice, paso) {
    const nueva = mover(fotos, indice, paso)
    setDatos({ ...datos, fotos: nueva }) // se ve al instante
    guardar(
      () => guardarOrdenFotos(id, nueva.map((f) => f.id)),
      nueva[0].id === fotos[0].id ? 'Orden guardado.' : 'Cambiaste la foto principal.',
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
          {producto ? `Fotos de ${producto.name}` : 'Fotos'}
        </h1>
        {datos && (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => abrir('foto')}
            className={estiloBotonPrincipal}
          >
            Agregar foto
          </button>
        )}
      </div>
      <p className="mt-2 text-stone-600">
        La primera es la principal: la que se ve en la lista de la tienda.
      </p>

      <Avisos edicion={edicion} />
      {!datos && !error && <p className="mt-4 text-stone-600">Cargando…</p>}
      {datos && fotos.length === 0 && <p className="mt-4">Este producto todavía no tiene fotos.</p>}

      <ol className="mt-4 grid gap-4 sm:grid-cols-2">
        {fotos.map((foto, i) => (
          <li key={foto.id} className="rounded-2xl bg-white p-4 shadow">
            <img
              src={direccionDeFoto(foto.storage_path)}
              alt={`Foto ${i + 1} de ${producto.name}`}
              className="h-56 w-full rounded-lg bg-stone-200 object-contain"
            />
            <p className="mt-2 font-medium">{i === 0 ? '★ Principal' : `Foto ${i + 1}`}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {fotos.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label={`Subir foto ${i + 1}`}
                    disabled={ocupado || i === 0}
                    onClick={() => cambiarOrden(i, -1)}
                    className={`${estiloBoton} min-w-11`}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label={`Bajar foto ${i + 1}`}
                    disabled={ocupado || i === fotos.length - 1}
                    onClick={() => cambiarOrden(i, 1)}
                    className={`${estiloBoton} min-w-11`}
                  >
                    ↓
                  </button>
                </>
              )}
              {i > 0 && (
                <button
                  type="button"
                  aria-label={`Hacer principal la foto ${i + 1}`}
                  disabled={ocupado}
                  onClick={() => cambiarOrden(i, -i)}
                  className={estiloBoton}
                >
                  Hacer principal
                </button>
              )}
              <button
                type="button"
                aria-label={`Cambiar foto ${i + 1}`}
                disabled={ocupado}
                onClick={() => abrir('foto', foto)}
                className={estiloBoton}
              >
                Cambiar
              </button>
              <button
                type="button"
                aria-label={`Borrar foto ${i + 1}`}
                disabled={ocupado}
                onClick={() => abrir('borrar', foto)}
                className={`${estiloBoton} text-red-900`}
              >
                Borrar
              </button>
            </div>
          </li>
        ))}
      </ol>

      {ventana?.tipo === 'foto' && (
        <PhotoDialog
          titulo={ventana.foto ? 'Cambiar foto' : 'Agregar foto'}
          actual={direccionDeFoto(ventana.foto?.storage_path)}
          onGuardar={(blob) =>
            ventana.foto ? cambiarFoto(id, ventana.foto, blob) : agregarFoto(id, blob)
          }
          onClose={() => setVentana(null)}
          onSaved={terminar}
        />
      )}
      {ventana?.tipo === 'borrar' && (
        <ConfirmDialog
          titulo="Borrar foto"
          boton="Borrar foto"
          onConfirmar={async () => {
            await borrarFoto(ventana.foto.id)
            terminar('Foto borrada.')
          }}
          onClose={() => setVentana(null)}
        >
          <img
            src={direccionDeFoto(ventana.foto.storage_path)}
            alt="Foto que se va a borrar"
            className="max-h-48 w-full rounded-lg bg-stone-200 object-contain"
          />
          <p>
            Se borra para siempre.
            {fotos.length === 1 && ' Es la única: el producto va a quedar sin foto.'}
            {fotos.length > 1 &&
              ventana.foto.id === fotos[0].id &&
              ' Es la principal: la siguiente va a ocupar su lugar.'}
          </p>
        </ConfirmDialog>
      )}
    </>
  )
}
