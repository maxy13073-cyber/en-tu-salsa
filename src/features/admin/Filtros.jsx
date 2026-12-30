import { estiloCampo } from './estilos.js'

// Buscador y categoría. Lo comparten Productos y Stock rápido.
export default function Filtros({
  categorias,
  busqueda,
  onBusqueda,
  categoriaId,
  onCategoria,
}) {
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="block font-medium">
        Buscar por nombre
        <input
          type="search"
          value={busqueda}
          onChange={(e) => onBusqueda(e.target.value)}
          className={estiloCampo}
        />
      </label>
      <label className="block font-medium">
        Categoría
        <select
          value={categoriaId}
          onChange={(e) => onCategoria(e.target.value)}
          className={estiloCampo}
        >
          <option value="">Todas</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
