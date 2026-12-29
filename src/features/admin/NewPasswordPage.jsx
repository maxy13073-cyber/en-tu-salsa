import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { enlaceDelMail, guardarClaveNueva } from '../../services/auth.js'
import { mensajeDeError } from '../../utils/erroresAuth.js'
import { AuthCard, ErrorMessage, PasswordField, SubmitButton } from './AuthForm.jsx'
import { useAuth } from './useAuth.js'

const LARGO_MINIMO = 8

// Acá se llega desde el enlace del mail de recuperación.
export default function NewPasswordPage() {
  const { cargando, esAdmin } = useAuth()
  const navigate = useNavigate()
  const [enlace, setEnlace] = useState(undefined) // undefined = todavía se está revisando
  const [password, setPassword] = useState('')
  const [repetida, setRepetida] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    enlaceDelMail.then(setEnlace)
  }, [])

  async function enviar(evento) {
    evento.preventDefault()
    setError('')
    if (password !== repetida) {
      setError('Las dos contraseñas no coinciden.')
      return
    }
    setEnviando(true)
    try {
      await guardarClaveNueva(password)
      navigate('/admin', { replace: true })
    } catch (e) {
      setError(mensajeDeError(e))
      setEnviando(false)
    }
  }

  if (cargando || enlace === undefined) {
    return <AuthCard titulo="Contraseña nueva">Revisando el enlace…</AuthCard>
  }

  if (enlace?.ok === false || !esAdmin) {
    return (
      <AuthCard titulo="El enlace no sirve">
        <p>El enlace venció o ya se usó. Cada enlace funciona una sola vez: pedí uno nuevo.</p>
        <Link to="/admin/recuperar" className="mt-4 inline-block py-2 font-bold underline">
          Pedir otro enlace
        </Link>
      </AuthCard>
    )
  }

  return (
    <AuthCard titulo="Contraseña nueva">
      <form onSubmit={enviar} className="space-y-4">
        <PasswordField
          label={`Contraseña nueva (mínimo ${LARGO_MINIMO} caracteres)`}
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          minLength={LARGO_MINIMO}
        />
        <PasswordField
          label="Repetir contraseña"
          value={repetida}
          onChange={setRepetida}
          autoComplete="new-password"
        />
        <ErrorMessage>{error}</ErrorMessage>
        <SubmitButton enviando={enviando}>Guardar contraseña</SubmitButton>
      </form>
    </AuthCard>
  )
}
