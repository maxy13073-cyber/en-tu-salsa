import { useState } from 'react'
import {
  activarPromo,
  borrarCombo,
  leerCombosYPromos,
  marcarDisponible,
  mostrarCombo,
} from '../../services/combos.js'
import { cambiarFotoCombo, quitarFotoCombo } from '../../services/fotos.js'
import { estadoDelCombo } from '../../utils/combos.js'
import { formatoPrecio } from '../../utils/dinero.js'
import { nombreEstado } from '../../utils/presentaciones.js'
import { problemasDePromo, textoDias, textoRegla } from '../../utils/promos.js'
import Avisos from './Avisos.jsx'
import ComboFormDialog from './ComboFormDialog.jsx'
import ConfirmDialog from './ConfirmDialog.jsx'
import { estiloBoton, estiloBotonPrincipal } from './estilos.js'
import PhotoDialog from './PhotoDialog.jsx'
import PromoFormDialog from './PromoFormDialog.jsx'
import { useEdicion } from './useEdicion.js'

export default function PromosPage() {
  const edicion = useEdicion(leerCombosYPromos)
  const { datos, ocupado, error, limpiar, releer, guardar } = edicion
  // { tipo: 'promo' | 'combo' | 'foto' | 'quitar' | 'borrar', elegido }
  const [ventana, setVentana] = useState(null)
  const elegido = ventana?.elegido
  const cerrar = () => setVentana(null)

  function abrir(tipo, elegido) {
    limpiar()
    setVentana({ tipo, elegido })
  }

  function terminar(mensaje) {
    cerrar()
    releer(mensaje)
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Combos y promos</h1>
      <Avisos edicion={edicion} />
      {!datos && !error && <p className="mt-4 text-stone-600">Cargando…</p>}

      {datos && (
        <>
          <section className="mt-6">
            <h2 className="text-xl font-bold">Promos automáticas</h2>
            <p className="mt-1 text-stone-600">
              El cliente no tiene que elegirlas: el descuento se aplica solo en el carrito.
            </p>
            {datos.promos.length === 0 && <p className="mt-4">No hay promos cargadas.</p>}
            <ul className="mt-4 space-y-3">
              {datos.promos.map((promo) => (
                <PromoCard
                  key={promo.id}
                  promo={promo}
                  datos={datos}
                  ocupado={ocupado}
                  onEditar={() => abrir('promo', promo)}
                  onActivar={() =>
                    guardar(
                      () => activarPromo(promo.id, !promo.is_active),
                      `"${promo.name}" quedó ${promo.is_active ? 'desactivada' : 'activada'}.`,
                    )
                  }
                />
              ))}
            </ul>
          </section>

          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Combos</h2>
              <button
                type="button"
                disabled={ocupado}
                onClick={() => abrir('combo')}
                className={estiloBotonPrincipal}
              >
                Nuevo combo
              </button>
            </div>
            <p className="mt-1 text-stone-600">
              Varios productos juntos con un precio propio. Si cambia el precio de un producto, el
              del combo queda igual.
            </p>
            {datos.combos.length === 0 && <p className="mt-4">Todavía no hay combos.</p>}
            <ul className="mt-4 space-y-3">
              {datos.combos.map((combo) => (
                <ComboCard
                  key={combo.id}
                  combo={combo}
                  ocupado={ocupado}
                  onAbrir={(tipo) => abrir(tipo, combo)}
                  onMostrar={() =>
                    guardar(
                      () => mostrarCombo(combo.id, !combo.is_active),
                      `"${combo.name}" ${combo.is_active ? 'ya no se ve' : 'ya se ve'} en la tienda.`,
                    )
                  }
                  onDisponible={() =>
                    guardar(
                      () => marcarDisponible(combo.id, !combo.is_available),
                      combo.is_available
                        ? `"${combo.name}" quedó sin stock.`
                        : `Se quitó la marca "sin stock" de "${combo.name}".`,
                    )
                  }
                />
              ))}
            </ul>
          </section>
        </>
      )}

      {ventana?.tipo === 'promo' && (
        <PromoFormDialog
          promo={elegido}
          categorias={datos.categorias}
          productos={datos.productos}
          onClose={cerrar}
          onSaved={terminar}
        />
      )}
      {ventana?.tipo === 'combo' && (
        <ComboFormDialog
          combo={elegido}
          combos={datos.combos}
          presentaciones={datos.presentaciones}
          onClose={cerrar}
          onSaved={terminar}
        />
      )}
      {ventana?.tipo === 'foto' && (
        <PhotoDialog
          titulo={`Foto de ${elegido.name}`}
          actual={elegido.foto}
          onGuardar={(blob) => cambiarFotoCombo(elegido, blob)}
          onClose={cerrar}
          onSaved={terminar}
        />
      )}
      {ventana?.tipo === 'quitar' && (
        <ConfirmDialog
          titulo={`Quitar la foto de "${elegido.name}"`}
          boton="Quitar foto"
          onConfirmar={async () => {
            await quitarFotoCombo(elegido)
            terminar('Foto quitada.')
          }}
          onClose={cerrar}
        >
          <p>La foto se borra para siempre. El combo no cambia.</p>
        </ConfirmDialog>
      )}
      {ventana?.tipo === 'borrar' && (
        <ConfirmDialog
          titulo={`Borrar "${elegido.name}"`}
          boton="Borrar definitivamente"
          onConfirmar={async () => {
            await borrarCombo(elegido)
            terminar(`Se borró "${elegido.name}".`)
          }}
          onClose={cerrar}
        >
          <p className="rounded-lg bg-amber-100 p-3 text-amber-950">
            <strong>Atención:</strong> el combo se borra para siempre, con su foto. Los productos que
            trae no se borran. Si más adelante lo podés volver a ofrecer, dejalo oculto.
          </p>
        </ConfirmDialog>
      )}
    </>
  )
}

function PromoCard({ promo, datos, ocupado, onEditar, onActivar }) {
  const incluidos = datos.productos
    .filter((p) => promo.productos.includes(p.id))
    .map((p) => p.name)
    .sort((a, b) => a.localeCompare(b, 'es'))

  return (
    <li className="rounded-2xl bg-white p-4 shadow">
      <h3 className="text-lg font-bold break-words">{promo.name}</h3>
      <p>{textoRegla(promo, datos.categorias)}</p>
      {incluidos.length > 0 && (
        <p className="text-sm text-stone-600">Entran: {incluidos.join(', ')}.</p>
      )}
      <p className="text-sm text-stone-600">Vale: {textoDias(promo.valid_days)}.</p>
      {promo.notice && (
        <p className="text-sm break-words text-stone-600">Aviso al cliente: “{promo.notice}”</p>
      )}
      {!promo.is_active && (
        <p className="mt-2 rounded-lg bg-stone-200 px-3 py-2 text-sm">
          <strong>Desactivada.</strong> No se aplica ni se muestra en la tienda.
        </p>
      )}
      {problemasDePromo(promo, datos).map((problema) => (
        <p key={problema} className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-950">
          {problema}
        </p>
      ))}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          aria-label={`Editar ${promo.name}`}
          disabled={ocupado}
          onClick={onEditar}
          className={estiloBoton}
        >
          Editar
        </button>
        <button
          type="button"
          aria-label={`${promo.is_active ? 'Desactivar' : 'Activar'} ${promo.name}`}
          disabled={ocupado}
          onClick={onActivar}
          className={estiloBoton}
        >
          {promo.is_active ? 'Desactivar' : 'Activar'}
        </button>
      </div>
    </li>
  )
}

function ComboCard({ combo, ocupado, onAbrir, onMostrar, onDisponible }) {
  const { name, description, price, foto, is_active, is_available, componentes } = combo
  const { estado, motivos } = estadoDelCombo(combo)
  const botones = [
    { texto: 'Editar', onClick: () => onAbrir('combo') },
    { texto: foto ? 'Cambiar foto' : 'Agregar foto', onClick: () => onAbrir('foto') },
    foto && { texto: 'Quitar foto', onClick: () => onAbrir('quitar') },
    { texto: is_available ? 'Marcar sin stock' : 'Quitar "sin stock"', onClick: onDisponible },
    { texto: is_active ? 'Ocultar' : 'Mostrar', onClick: onMostrar },
    // Para borrar, primero hay que ocultarlo
    !is_active && { texto: 'Borrar', onClick: () => onAbrir('borrar'), rojo: true },
  ].filter(Boolean)

  return (
    <li className="rounded-2xl bg-white p-4 shadow">
      <div className="flex items-start gap-3">
        {foto && (
          <img
            src={foto}
            alt=""
            className={`size-16 shrink-0 rounded-lg object-cover ${is_active ? '' : 'opacity-50'}`}
          />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold break-words">{name}</h3>
          <p>{formatoPrecio(price)}</p>
          {description && <p className="break-words">{description}</p>}
          <ul className="mt-1 text-sm text-stone-600">
            {componentes.map((c) => (
              <li key={c.id}>
                {c.cantidad} × {c.producto} · {c.presentacion}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <p
        className={`mt-2 rounded-lg px-3 py-2 text-sm ${
          estado === 'available' ? 'bg-green-100 text-green-950' : 'bg-amber-100 text-amber-950'
        }`}
      >
        <strong>{nombreEstado(estado)}</strong>
        {motivos.length > 0 && `: ${motivos.join(', ')}`}.
      </p>
      {!is_active && (
        <p className="mt-2 rounded-lg bg-stone-200 px-3 py-2 text-sm">
          <strong>Oculto.</strong> No se ve en la tienda.
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {botones.map(({ texto, onClick, rojo }) => (
          <button
            key={texto}
            type="button"
            aria-label={`${texto}: ${name}`}
            disabled={ocupado}
            onClick={onClick}
            className={`${estiloBoton} ${rojo ? 'text-red-900' : ''}`}
          >
            {texto}
          </button>
        ))}
      </div>
    </li>
  )
}
