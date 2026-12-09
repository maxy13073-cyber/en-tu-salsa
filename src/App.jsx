import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

function App() {
  const [estado, setEstado] = useState({
    tipo: 'cargando',
    texto: 'Probando conexión con Supabase…',
  })

  useEffect(() => {
    async function probarConexion() {
      const { error } = await supabase.from('prueba_conexion').select('*').limit(1)
      console.log('Resultado de la prueba de Supabase:', error)

      if (!error || error.code === 'PGRST205' || error.code === '42P01') {
        setEstado({
          tipo: 'ok',
          texto: '✅ Conectado a Supabase. (La tabla de prueba no existe, y está bien: las tablas se crean en F1.5.)',
        })
      } else {
        setEstado({ tipo: 'error', texto: `❌ No se pudo conectar: ${error.message}` })
      }
    }
    probarConexion()
  }, [])

  const colores = {
    cargando: 'text-stone-600',
    ok: 'text-green-700',
    error: 'text-red-700',
  }

  return (
    <main className="min-h-screen bg-amber-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-2xl shadow p-6 space-y-3">
        <h1 className="text-2xl font-bold text-red-900">En Tu Salsa — Prueba de conexión</h1>
        <p className={`font-medium ${colores[estado.tipo]}`}>{estado.texto}</p>
        <p className="text-sm text-stone-500 break-all">
          URL: {import.meta.env.VITE_SUPABASE_URL}
        </p>
      </div>
    </main>
  )
}

export default App