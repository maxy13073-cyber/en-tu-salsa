import { useState } from 'react'
import { salir } from '../../services/auth.js'
import { mensajeDeError } from '../../utils/erroresAuth.js'
import { ErrorMessage } from './AuthForm.jsx'
import { useAuth } from './useAuth.js'

// Provisoria: el menú y el resumen del panel se hacen en F3.2
export default function AdminPage() {
  const { email } = useAuth()
  const [error, setError] = useState('')

  async function cerrarSesion() {
    setError('')
    try {
      await salir() // al quedar sin sesión, ProtectedRoute lleva solo al ingreso
    } catch (e) {
      setError(mensajeDeError(e))
    }
  }

  return (
    <main className="min-h-screen bg-stone-100 p-4 text-stone-800">
      <h1 className="text-3xl font-bold">Panel administrador</h1>
      <p className="mt-2 mb-4">Ingresaste como {email}</p>
      <ErrorMessage>{error}</ErrorMessage>
      <button
        type="button"
        onClick={cerrarSesion}
        className="mt-4 rounded-lg border border-red-900 px-4 py-3 font-bold text-red-900 hover:bg-red-50"
      >
        Cerrar sesión
      </button>
    </main>
  )
}
