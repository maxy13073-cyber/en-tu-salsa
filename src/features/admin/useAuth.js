import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

// Cualquier pantalla del panel puede preguntar: const { esAdmin } = useAuth()
export function useAuth() {
  return useContext(AuthContext)
}
