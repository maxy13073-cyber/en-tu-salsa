import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import {
  guardarOrdenProductos,
  leerProductos,
  publicarProducto,
} from '../../services/productos.js'
import { mover, textoCantidad } from '../../utils/categorias.js'
import { formatoPrecio } from '../../utils/dinero.js'
import { agrupar, aplicarOrden } from '../../utils/productos.js'
import Avisos from './Avisos.jsx'
import { estiloBoton, estiloBotonPrincipal } from './estilos.js'
import Filtros from './Filtros.jsx'
import { DeleteProductDialog, ProductFormDialog } from './ProductDialogs.jsx'
import { useEdicion } from './useEdicion.js'

export default function ProductsPage() {
  const edicion = useEdicion(leerProductos)
  const { datos, setDatos, ocupado, error, limpiar, releer, guardar } = edicion
  // Al volver de las presentaciones, se muestra la categoría de ese producto
  const { state } = useLocation()
  const [categoriaId, setCategoriaId] = useState(state?.categoriaId ?? '') // '' = todas
  const [busqueda, setBusqueda] = useState('')
  const [ventana, setVentana] = useState(null) // { tipo: 'form' | 'borrar', producto }

  const categorias = datos?.categorias ?? []
  const productos = datos?.productos ?? []
  // Si borraron la categoría elegida desde otro dispositivo, se muestran todas
  const filtro = categorias.some((c) => c.id === categoriaId) ? categoriaId : ''
  const grupos = agrupar(categorias, productos, { categoriaId: filtro, busqueda })
  const buscando = busqueda.trim() !== ''

  function abrir(tipo, producto) {
    limpiar()
    setVentana({ tipo, producto })
  }

  function terminar(mensaje, categoriaNueva) {
    setVentana(null)
    if (categoriaNueva) {
      // Recién creado: mostramos su categoría para que se encuentre fácil
      setCategoriaId(categoriaNueva)
      setBusqueda('')
    }
    releer(mensaje)
  }

  function cambiarOrden(grupo, indice, paso) {
    const ids = mover(grupo.productos, indice, paso).map((p) => p.id)
    setDatos({ categorias, productos: aplicarOrden(productos, ids) }) // se ve al instante
    guardar(() => guardarOrdenProductos(grupo.categoria.id, ids), 'Orden guardado.')
  }

  function cambiarVisible({ id, name, is_published }, categoria) {
    let mensaje = `"${name}" ya se ve en la tienda.`
    if (is_published) mensaje = `"${name}" quedó oculto.`
    else if (!categoria.is_active) {
      mensaje = `"${name}" ya no está oculto, pero se va a ver recién cuando muestres la categoría "${categoria.name}".`
    }
    guardar(() => publicarProducto(id, !is_published), mensaje)
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Productos</h1>
        {categorias.length > 0 && (
          <button
            type="button"
            disabled={ocupado}
            onClick={() => abrir('form')}
            className={estiloBotonPrincipal}
          >
            Nuevo producto
          </button>
        )}
      </div>
      <p className="mt-2 text-stone-600">
        En la tienda aparecen en este mismo orden dentro de cada categoría.
      </p>

      <Avisos edicion={edicion} />

      {!datos && !error && <p className="mt-4 text-stone-600">Cargando…</p>}
      {datos && categorias.length === 0 && (
        <p className="mt-4">Para cargar productos, primero creá una categoría.</p>
      )}

      {categorias.length > 0 && (
        <Filtros
          categorias={categorias}
          busqueda={busqueda}
          onBusqueda={setBusqueda}
          categoriaId={filtro}
          onCategoria={setCategoriaId}
        />
      )}

      {buscando && grupos.length > 0 && (
        <p className="mt-3 text-sm text-stone-600">
          Para cambiar el orden, primero borrá la búsqueda.
        </p>
      )}
      {categorias.length > 0 && grupos.length === 0 && (
        <p className="mt-4">
          {buscando ? 'No hay productos con ese nombre.' : 'Todavía no hay productos acá.'}
        </p>
      )}

      {grupos.map((grupo) => (
        <section key={grupo.categoria.id} className="mt-6">
          <h2 className="text-lg font-bold">{grupo.categoria.name}</h2>
          <p className="text-sm text-stone-600">
            {textoCantidad(grupo.productos.length)}
            {!grupo.categoria.is_active &&
              '. Esta categoría está oculta: sus productos no se ven en la tienda.'}
          </p>
          <ol className="mt-2 space-y-3">
            {grupo.productos.map((producto, i) => (
              <ProductCard
                key={producto.id}
                producto={producto}
                ocupado={ocupado}
                onSubir={i > 0 ? () => cambiarOrden(grupo, i, -1) : null}
                onBajar={
                  i < grupo.productos.length - 1 ? () => cambiarOrden(grupo, i, 1) : null
                }
                ordenable={!buscando}
                onEditar={() => abrir('form', producto)}
                onVisible={() => cambiarVisible(producto, grupo.categoria)}
                onBorrar={() => abrir('borrar', producto)}
              />
            ))}
          </ol>
        </section>
      ))}

      {ventana?.tipo === 'form' && (
        <ProductFormDialog
          producto={ventana.producto}
          productos={productos}
          categorias={categorias}
          categoriaInicial={filtro}
          onClose={() => setVentana(null)}
          onSaved={terminar}
        />
      )}
      {ventana?.tipo === 'borrar' && (
        <DeleteProductDialog
          producto={ventana.producto}
          onClose={() => setVentana(null)}
          onDeleted={terminar}
        />
      )}
    </>
  )
}

function ProductCard({
  producto,
  ocupado,
  ordenable,
  onSubir,
  onBajar,
  onEditar,
  onVisible,
  onBorrar,
}) {
  const { id, name, description, foto, is_featured, is_published, presentaciones } = producto
  const sinPresentaciones = presentaciones.length === 0

  return (
    <li className="rounded-2xl bg-white p-4 shadow">
      <div className="flex items-start gap-3">
        {foto ? (
          <img
            src={foto}
            alt=""
            loading="lazy"
            className={`size-16 shrink-0 rounded-lg object-cover ${is_published ? '' : 'opacity-50'}`}
          />
        ) : (
          <div className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-stone-200 text-center text-xs text-stone-600">
            Sin foto
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="font-bold break-words">{name}</h3>
          {description && <p className="text-sm break-words">{description}</p>}
          {presentaciones.map((p) => (
            <p key={p.id} className="text-sm text-stone-600">
              {p.label}: <strong>{formatoPrecio(p.price)}</strong>
            </p>
          ))}
          {is_featured && <p className="mt-1 text-sm font-medium text-red-900">★ Destacado</p>}
        </div>
        {ordenable && (
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
            <button
              type="button"
              aria-label={`Subir ${name}`}
              disabled={ocupado || !onSubir}
              onClick={onSubir}
              className={`${estiloBoton} min-w-11`}
            >
              ↑
            </button>
            <button
              type="button"
              aria-label={`Bajar ${name}`}
              disabled={ocupado || !onBajar}
              onClick={onBajar}
              className={`${estiloBoton} min-w-11`}
            >
              ↓
            </button>
          </div>
        )}
      </div>

      {!is_published && (
        <p className="mt-3 rounded-lg bg-stone-200 px-3 py-2 text-sm">
          <strong>Oculto.</strong> No se ve en la tienda.
        </p>
      )}
      {sinPresentaciones && (
        <p className="mt-3 rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-950">
          Le falta una presentación con precio{is_published ? '.' : ' para poder mostrarlo.'}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          to={`/admin/productos/${id}`}
          aria-label={`Presentaciones y precios de ${name}`}
          className={estiloBoton}
        >
          Presentaciones y precios
        </Link>
        <Link
          to={`/admin/productos/${id}/fotos`}
          aria-label={`Fotos de ${name}`}
          className={estiloBoton}
        >
          Fotos
        </Link>
        <button
          type="button"
          aria-label={`Editar ${name}`}
          disabled={ocupado}
          onClick={onEditar}
          className={estiloBoton}
        >
          Editar
        </button>
        <button
          type="button"
          aria-label={`${is_published ? 'Ocultar' : 'Mostrar'} ${name}`}
          disabled={ocupado || (!is_published && sinPresentaciones)}
          onClick={onVisible}
          className={estiloBoton}
        >
          {is_published ? 'Ocultar' : 'Mostrar'}
        </button>
        {/* Para borrar, primero hay que ocultarlo */}
        {!is_published && (
          <button
            type="button"
            aria-label={`Borrar ${name}`}
            disabled={ocupado}
            onClick={onBorrar}
            className={`${estiloBoton} text-red-900`}
          >
            Borrar
          </button>
        )}
      </div>
    </li>
  )
}
