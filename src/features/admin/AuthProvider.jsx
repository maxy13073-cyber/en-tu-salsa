import { useEffect, useState } from 'react'
import { Outlet } from 'react-router'
import { esAdmin, escucharSesion } from '../../services/auth.js'
import { AuthContext } from './useAuth.js'

// Envuelve todo /admin y le cuenta a cada pantalla si hay alguien adentro.
export default function AuthProvider() {
  // undefined = todavía no sabemos · null = no hay sesión · objeto = hay sesión
  const [sesion, setSesion] = useState(undefined)

  useEffect(() => escucharSesion(setSesion), [])

  const valor = {
    cargando: sesion === undefined,
    esAdmin: esAdmin(sesion),
    email: sesion?.user?.email ?? '',
  }

  return (
    <AuthContext.Provider value={valor}>
      <Outlet />
    </AuthContext.Provider>
  )
}
