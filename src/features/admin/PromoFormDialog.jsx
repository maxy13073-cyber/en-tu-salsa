import { useState } from 'react'
import Dialog from '../../components/Dialog.jsx'
import { guardarPromoCantidad, guardarPromoPar } from '../../services/combos.js'
import { formatoPrecio, leerPrecio } from '../../utils/dinero.js'
import { mensajeDeErrorDatos } from '../../utils/erroresDatos.js'
import { agrupar } from '../../utils/productos.js'
import { DIAS, diasElegidos, diasParaGuardar, leerPorcentaje } from '../../utils/promos.js'
import { CancelButton, ErrorMessage, SubmitButton } from './AuthForm.jsx'
import { estiloCampo } from './estilos.js'
import PriceField from './PriceField.jsx'

// Edita una promo. Según el tipo, cambia la parte de la regla:
// "par" = % de descuento juntando dos categorías; "cantidad" = precio desde N unidades.
export default function PromoFormDialog({ promo, categorias, productos, onClose, onSaved }) {
  const esPar = promo.type === 'pair_discount'
  const [campos, setCampos] = useState({
    nombre: promo.name,
    dias: diasElegidos(promo.valid_days),
    aviso: promo.notice ?? '',
    porcentaje: String(Number(promo.discount_percent)),
    categoriaA: promo.category_a_id,
    categoriaB: promo.category_b_id,
    minimo: String(promo.min_quantity),
    precio: formatoPrecio(promo.unit_price).slice(1),
    productos: promo.productos,
  })
  const [cambioDias, setCambioDias] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const cambiar = (cambios) => setCampos((c) => ({ ...c, ...cambios }))

  // Devuelve qué falta corregir, o nada si está todo bien
  function revisar() {
    if (!campos.nombre.trim()) return 'Escribí el nombre de la promo.'
    if (esPar) {
      if (!leerPorcentaje(campos.porcentaje)) return 'El descuento tiene que ser un número entero, de 1 a 99.'
      if (campos.categoriaA === campos.categoriaB) return 'Elegí dos categorías distintas.'
    } else {
      const minimo = Number(campos.minimo)
      if (!Number.isInteger(minimo) || minimo < 2 || minimo > 99) {
        return 'La cantidad mínima tiene que ser un número de 2 a 99.'
      }
      if (!leerPrecio(campos.precio)) return 'Revisá el precio: sin centavos. Por ejemplo, 5500.'
      if (campos.productos.length === 0) return 'Elegí al menos un producto.'
    }
    if (campos.dias.length === 0) return 'Elegí al menos un día. Para frenar la promo, usá "Desactivar".'
  }

  async function guardar(e) {
    e.preventDefault()
    const problema = revisar()
    if (problema) return setError(problema)

    const comunes = {
      nombre: campos.nombre.trim(),
      aviso: campos.aviso.trim(),
      dias: diasParaGuardar(campos.dias),
    }
    setError('')
    setGuardando(true)
    try {
      if (esPar) {
        await guardarPromoPar(promo.id, {
          ...comunes,
          porcentaje: leerPorcentaje(campos.porcentaje),
          categoriaA: campos.categoriaA,
          categoriaB: campos.categoriaB,
        })
      } else {
        await guardarPromoCantidad(promo.id, {
          ...comunes,
          minimo: Number(campos.minimo),
          precio: leerPrecio(campos.precio),
          productos: campos.productos,
        })
      }
      onSaved('Cambios guardados.')
    } catch (err) {
      console.error(err)
      setError(mensajeDeErrorDatos(err))
      setGuardando(false)
    }
  }

  return (
    <Dialog titulo={`Editar "${promo.name}"`} ocupado={guardando} onClose={onClose}>
      <form onSubmit={guardar} className="space-y-4">
        <label className="block font-medium">
          Nombre
          <input
            type="text"
            required
            maxLength={60}
            value={campos.nombre}
            onChange={(e) => cambiar({ nombre: e.target.value })}
            className={estiloCampo}
          />
        </label>

        {esPar ? (
          <>
            <label className="block font-medium">
              Descuento (%)
              <input
                type="text"
                inputMode="numeric"
                required
                maxLength={4}
                value={campos.porcentaje}
                onChange={(e) => cambiar({ porcentaje: e.target.value })}
                className={estiloCampo}
              />
            </label>
            <SelectCategoria
              label="Llevando algo de"
              categorias={categorias}
              value={campos.categoriaA}
              onChange={(categoriaA) => cambiar({ categoriaA })}
            />
            <SelectCategoria
              label="Y algo de"
              categorias={categorias}
              value={campos.categoriaB}
              onChange={(categoriaB) => cambiar({ categoriaB })}
            />
          </>
        ) : (
          <>
            <label className="block font-medium">
              Desde cuántas unidades
              <input
                type="text"
                inputMode="numeric"
                required
                maxLength={2}
                value={campos.minimo}
                onChange={(e) => cambiar({ minimo: e.target.value })}
                className={estiloCampo}
              />
            </label>
            <PriceField
              label="Precio de cada una"
              value={campos.precio}
              onChange={(precio) => cambiar({ precio })}
            />
            <fieldset>
              <legend className="font-medium">Productos que entran ({campos.productos.length})</legend>
              <div className="mt-1 max-h-64 overflow-y-auto rounded-lg border border-stone-400 p-3">
                {agrupar(categorias, productos).map(({ categoria, productos: lista }) => (
                  <div key={categoria.id} className="mb-3">
                    <p className="text-sm font-bold text-stone-600">{categoria.name}</p>
                    {lista.map((p) => (
                      <Casilla
                        key={p.id}
                        marcada={campos.productos.includes(p.id)}
                        onChange={() => cambiar({ productos: alternar(campos.productos, p.id) })}
                      >
                        {p.name}
                        {p.is_published ? '' : ' (oculto)'}
                      </Casilla>
                    ))}
                  </div>
                ))}
              </div>
            </fieldset>
          </>
        )}

        <fieldset>
          <legend className="font-medium">Días en que vale</legend>
          <div className="mt-1 grid grid-cols-2">
            {DIAS.map(({ numero, nombre }) => (
              <Casilla
                key={numero}
                marcada={campos.dias.includes(numero)}
                onChange={() => {
                  setCambioDias(true)
                  cambiar({ dias: alternar(campos.dias, numero) })
                }}
              >
                <span className="capitalize">{nombre}</span>
              </Casilla>
            ))}
          </div>
        </fieldset>

        <label className="block font-medium">
          Aviso para el cliente (opcional)
          <textarea
            rows={2}
            maxLength={200}
            value={campos.aviso}
            onChange={(e) => cambiar({ aviso: e.target.value })}
            className={estiloCampo}
          />
        </label>
        {cambioDias && campos.aviso && (
          <p className="rounded-lg bg-amber-100 p-3 text-sm text-amber-950">
            Cambiaste los días: fijate que el aviso diga los mismos.
          </p>
        )}

        <ErrorMessage>{error}</ErrorMessage>
        <SubmitButton enviando={guardando}>Guardar</SubmitButton>
        <CancelButton onClick={onClose} disabled={guardando} />
      </form>
    </Dialog>
  )
}

// Agrega el elemento a la lista o, si ya estaba, lo saca
function alternar(lista, elemento) {
  return lista.includes(elemento) ? lista.filter((e) => e !== elemento) : [...lista, elemento]
}

function Casilla({ marcada, onChange, children }) {
  return (
    <label className="flex min-h-11 items-center gap-3">
      <input
        type="checkbox"
        checked={marcada}
        onChange={onChange}
        className="size-5 shrink-0 accent-red-900"
      />
      <span className="min-w-0 break-words">{children}</span>
    </label>
  )
}

function SelectCategoria({ label, categorias, value, onChange }) {
  return (
    <label className="block font-medium">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={estiloCampo}>
        {categorias.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
            {c.is_active ? '' : ' (oculta)'}
          </option>
        ))}
      </select>
    </label>
  )
}
