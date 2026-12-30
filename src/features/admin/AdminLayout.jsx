import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { salir } from '../../services/auth.js'
import { mensajeDeError } from '../../utils/erroresAuth.js'
import { ErrorMessage } from './AuthForm.jsx'
import { secciones } from './secciones.js'
import { useAuth } from './useAuth.js'

// El "marco" del panel: encabezado y menú. Cada pantalla aparece en <Outlet />.
// En el celular el menú se abre con un botón; en la compu queda fijo al costado.
export default function AdminLayout() {
  const { email } = useAuth()
  const { pathname } = useLocation()
  // Guardamos en qué pantalla se abrió el menú: al cambiar de pantalla se cierra solo
  const [abiertoEn, setAbiertoEn] = useState(null)
  const [error, setError] = useState('')
  const abierto = abiertoEn === pathname

  async function cerrarSesion() {
    setError('')
    try {
      await salir() // al quedar sin sesión, ProtectedRoute lleva solo al ingreso
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  return (
    <div className="min-h-screen bg-stone-100 text-stone-800">
      <header className="sticky top-0 z-10 flex items-center justify-between bg-red-900 px-4 py-2 text-white">
        <p className="py-2 text-lg font-bold">En Tu Salsa</p>
        <button
          type="button"
          aria-expanded={abierto}
          aria-controls="menu-panel"
          onClick={() => setAbiertoEn(abierto ? null : pathname)}
          className="rounded-lg border border-white px-4 py-2 font-bold md:hidden"
        >
          {abierto ? 'Cerrar' : 'Menú'}
        </button>
      </header>

      <div className="mx-auto max-w-5xl md:flex">
        <div
          id="menu-panel"
          className={`${abierto ? 'block' : 'hidden'} border-b border-stone-300 bg-white p-4 md:block md:w-60 md:shrink-0 md:border-0 md:bg-transparent`}
        >
          <nav aria-label="Secciones del panel">
            <ul className="space-y-1">
              {secciones.map(({ ruta, nombre }) => (
                <li key={ruta}>
                  <NavLink
                    to={ruta}
                    end={ruta === '/admin'}
                    onClick={() => setAbiertoEn(null)}
                    className={({ isActive }) =>
                      `block rounded-lg px-4 py-3 ${
                        isActive ? 'bg-red-900 font-bold text-white' : 'hover:bg-red-100'
                      }`
                    }
                  >
                    {nombre}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-4 space-y-3 border-t border-stone-300 pt-4">
            <p className="px-4 text-sm break-words text-stone-600">Ingresaste como {email}</p>
            <ErrorMessage>{error}</ErrorMessage>
            <button
              type="button"
              onClick={cerrarSesion}
              className="w-full rounded-lg border border-red-900 px-4 py-3 font-bold text-red-900 hover:bg-red-50"
            >
              Cerrar sesión
            </button>
          </div>
        </div>

        <main className="min-w-0 flex-1 p-4">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
