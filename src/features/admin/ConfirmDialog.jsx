import { useState } from 'react'
import Dialog from '../../components/Dialog.jsx'
import { mensajeDeErrorDatos } from '../../utils/erroresDatos.js'
import { CancelButton, ErrorMessage, SubmitButton } from './AuthForm.jsx'

// Pregunta antes de hacer algo que no se puede deshacer
export default function ConfirmDialog({ titulo, boton, onConfirmar, onClose, children }) {
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')

  async function confirmar(e) {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await onConfirmar()
    } catch (err) {
      console.error(err)
      setError(mensajeDeErrorDatos(err))
      setEnviando(false)
    }
  }

  return (
    <Dialog titulo={titulo} ocupado={enviando} onClose={onClose}>
      <form onSubmit={confirmar} className="space-y-4">
        {children}
        <ErrorMessage>{error}</ErrorMessage>
        <SubmitButton enviando={enviando}>{boton}</SubmitButton>
        <CancelButton onClick={onClose} disabled={enviando} />
      </form>
    </Dialog>
  )
}
