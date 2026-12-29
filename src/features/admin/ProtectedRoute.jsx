import { Navigate, Outlet } from 'react-router'
import { useAuth } from './useAuth.js'

// El "portero" del panel: si no hay sesión de administrador, manda al ingreso.
export default function ProtectedRoute() {
  const { cargando, esAdmin } = useAuth()

  if (cargando) return <p className="p-4 text-stone-600">Cargando…</p>
  if (!esAdmin) return <Navigate to="/admin/ingresar" replace />
  return <Outlet />
}
