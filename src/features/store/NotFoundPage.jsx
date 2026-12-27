import { Link } from 'react-router'

export default function NotFoundPage() {
  return (
    <>
      <h1 className="text-3xl font-bold text-red-900">Página no encontrada</h1>
      <p className="mt-2">La dirección no existe o cambió.</p>
      <Link to="/" className="mt-4 inline-block font-bold underline">
        Volver al inicio
      </Link>
    </>
  )
}