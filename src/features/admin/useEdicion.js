import { useCallback, useEffect, useState } from 'react'
import { mensajeDeErrorDatos } from '../../utils/erroresDatos.js'

// Lo que hacen todas las pantallas de edición del panel: leer los datos, guardar
// un cambio, avisar cómo salió y volver a leer lo que quedó guardado.
// "leer" es una función de src/services (tiene que ser siempre la misma).
export function useEdicion(leer) {
  const [datos, setDatos] = useState(null)
  const [version, setVersion] = useState(0) // al sumar 1 se vuelve a leer
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true
    leer()
      .then((leidos) => vigente && setDatos(leidos))
      .catch((e) => {
        console.error(e)
        if (vigente) setError(mensajeDeErrorDatos(e))
      })
      .finally(() => vigente && setOcupado(false))
    return () => {
      vigente = false
    }
  }, [leer, version])

  const limpiar = useCallback(() => {
    setAviso('')
    setError('')
  }, [])

  function releer(mensaje = '') {
    setAviso(mensaje)
    setOcupado(true)
    setVersion((v) => v + 1)
  }

  // Hace un cambio y, salga bien o mal, vuelve a leer lo que quedó guardado
  async function guardar(cambio, mensaje) {
    limpiar()
    setOcupado(true)
    try {
      await cambio()
      releer(mensaje)
    } catch (e) {
      console.error(e)
      setError(mensajeDeErrorDatos(e))
      releer()
    }
  }

  return { datos, setDatos, ocupado, aviso, error, limpiar, releer, guardar }
}
