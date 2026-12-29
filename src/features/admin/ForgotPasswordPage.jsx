import { useState } from 'react'
import { Link } from 'react-router'
import { pedirRecuperacion } from '../../services/auth.js'
import { mensajeDeError } from '../../utils/erroresAuth.js'
import { AuthCard, EmailField, ErrorMessage, SubmitButton } from './AuthForm.jsx'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await pedirRecuperacion(email.trim())
      setEnviado(true)
    } catch (e) {
      setError(mensajeDeError(e))
    }
    setEnviando(false)
  }

  return (
    <AuthCard titulo="Recuperar contraseña">
      {enviado ? (
        // No decimos si el email existe o no: así nadie puede averiguar cuál es el del panel
        <p role="status">
          Si ese email es el del panel, en unos minutos llega un mensaje con un enlace para elegir
          una contraseña nueva. Revisá también la carpeta de spam.
        </p>
      ) : (
        <form onSubmit={enviar} className="space-y-4">
          <p>Escribí el email del panel y te mandamos un enlace para elegir una contraseña nueva.</p>
          <EmailField value={email} onChange={setEmail} />
          <ErrorMessage>{error}</ErrorMessage>
          <SubmitButton enviando={enviando}>Enviar enlace</SubmitButton>
        </form>
      )}
      <Link to="/admin/ingresar" className="mt-4 inline-block py-2 underline">
        Volver al ingreso
      </Link>
    </AuthCard>
  )
}
