import { NavLink, Outlet } from 'react-router'

const links = [
  { to: '/', label: 'Inicio' },
  { to: '/catalogo', label: 'Catálogo' },
  { to: '/carrito', label: 'Carrito' },
]

// Menú provisorio: el diseño definitivo se hace en F4.2
export default function StoreLayout() {
  return (
    <div className="min-h-screen bg-amber-50 text-stone-800">
      <header className="bg-red-900 text-amber-50">
        <nav className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-6 gap-y-2 p-4">
          <span className="text-lg font-bold">En Tu Salsa</span>
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                isActive ? 'font-bold underline' : 'hover:underline'
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-4xl p-4">
        {/* Acá aparece la página que corresponde a la dirección */}
        <Outlet />
      </main>
    </div>
  )
}