import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { ingresar } from '../../services/auth.js'
import { mensajeDeError } from '../../utils/erroresAuth.js'
import { AuthCard, EmailField, ErrorMessage, PasswordField, SubmitButton } from './AuthForm.jsx'
import { useAuth } from './useAuth.js'

export default function LoginPage() {
  const { esAdmin } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  // Si ya está adentro (o acaba de entrar), va derecho al panel
  if (esAdmin) return <Navigate to="/admin" replace />

  async function enviar(evento) {
    evento.preventDefault() // evita que el navegador recargue la página
    setError('')
    setEnviando(true)
    try {
      await ingresar(email.trim(), password)
    } catch (e) {
      setError(mensajeDeError(e))
    }
    setEnviando(false)
  }

  return (
    <AuthCard titulo="Ingresar al panel">
      <form onSubmit={enviar} className="space-y-4">
        <EmailField value={email} onChange={setEmail} />
        <PasswordField
          label="Contraseña"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />
        <ErrorMessage>{error}</ErrorMessage>
        <SubmitButton enviando={enviando}>Ingresar</SubmitButton>
      </form>
      <Link to="/admin/recuperar" className="mt-4 inline-block py-2 underline">
        Olvidé mi contraseña
      </Link>
    </AuthCard>
  )
}
