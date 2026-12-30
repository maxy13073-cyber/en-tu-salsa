import { useEffect, useState } from 'react'
import { guardarStock } from '../../services/presentaciones.js'
import { crearCola } from '../../utils/colaDeGuardado.js'

const ESPERA = 800 // milisegundos sin tocar la cantidad antes de guardar

// Guarda solo el estado y la cantidad de cada presentación.
// alGuardar(id, cambios) pasa a los datos de la pantalla lo que ya quedó guardado.
// Se usa la primera función recibida: tiene que depender solo de "setDatos".
export function useStock(alGuardar) {
  const [filas, setFilas] = useState({}) // id → { cambios, estado, error }
  const [cola] = useState(() =>
    crearCola({
      guardar: guardarStock,
      alGuardar,
      alCambiar(id, fila) {
        if (fila.error) console.error(fila.error)
        setFilas((actuales) => ({ ...actuales, [id]: fila }))
      },
    }),
  )

  // Al salir de la pantalla o pasar a otra app, se guarda sin esperar
  useEffect(() => {
    const alOcultar = () => document.hidden && cola.enviarTodo()
    document.addEventListener('visibilitychange', alOcultar)
    return () => {
      document.removeEventListener('visibilitychange', alOcultar)
      cola.enviarTodo()
    }
  }, [cola])

  return {
    filas,
    guardando: Object.values(filas).some((f) => f.estado === 'guardando'),
    hayPendientes: cola.ocupada,
    cambiarEstado: (id, availability) => cola.cambiar(id, { availability }),
    cambiarCantidad: (id, stock_quantity) => cola.cambiar(id, { stock_quantity }, ESPERA),
    reintentar: cola.enviar,
  }
}
