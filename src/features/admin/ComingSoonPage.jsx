import { useLocation } from 'react-router'
import { secciones } from './secciones.js'

// Provisoria: se reemplaza a medida que se hace cada sección (F3.3 a F3.10)
export default function ComingSoonPage() {
  const { pathname } = useLocation()
  const seccion = secciones.find(({ ruta }) => ruta === pathname)

  return (
    <>
      <h1 className="text-2xl font-bold">{seccion?.nombre}</h1>
      <p className="mt-4 rounded-2xl bg-white p-4 shadow">
        <strong className="block">Todavía no está disponible.</strong>
        {seccion?.descripcion}
      </p>
    </>
  )
}
