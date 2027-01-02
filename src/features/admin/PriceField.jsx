import { formatoPrecio, leerPrecio } from '../../utils/dinero.js'
import { estiloCampo } from './estilos.js'

// Casillero de precio: muestra abajo cómo se va a ver en la tienda.
// "value" es el texto escrito; para usarlo como número, leerPrecio(value).
export default function PriceField({ label, value, onChange }) {
  const leido = leerPrecio(value)
  return (
    <div>
      <label className="block font-medium">
        {label}
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          required
          maxLength={12}
          placeholder="Ej.: 12500"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={estiloCampo}
        />
      </label>
      {leido && (
        <p className="mt-1 text-sm text-stone-600">
          Se va a ver así: <strong>{formatoPrecio(leido)}</strong>
        </p>
      )}
    </div>
  )
}
