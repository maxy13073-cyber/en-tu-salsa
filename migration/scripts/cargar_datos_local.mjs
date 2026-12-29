// F2.6 - Carga los datos del local y los horarios en Supabase
// Uso (desde la raíz del proyecto):
//   node --env-file=.env.local migration/scripts/cargar_datos_local.mjs
//
// Carga: store_settings (una sola fila) y business_hours (una fila por turno)
//
// Pide el email y la contraseña del administrador. No los guarda en ningún lado.
//
// Si los datos ya están cargados, NO toca nada. Para borrarlos y cargarlos de
// nuevo hay que agregar --reemplazar al final del comando. Cuidado: eso pisa
// los cambios que se hayan hecho desde el panel.

import { createClient } from '@supabase/supabase-js'
import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'

// Datos confirmados por los dueños. La dirección y el horario del jueves del
// sitio viejo están desactualizados: valen estos.
const LOCAL = {
  id: 1,
  name: 'En Tu Salsa',
  whatsapp: '5493454156026', // solo números, como lo pide wa.me
  instagram: 'entusalsa_pastas', // sin @
  address: 'Vuelta de Obligado 72, Concordia, Entre Ríos',
  welcome_title: 'El sabor de lo artesanal, listo para disfrutar',
  welcome_text: 'Pastas frescas, salsas y comidas caseras, hechas en Concordia con ingredientes de verdad y porciones abundantes.',
  cover_path: 'local/portada.webp',
  timezone: 'America/Argentina/Buenos_Aires',
  currency: 'ARS',
  manual_status: 'auto', // abierto/cerrado según los horarios
  promo_banner_text: null,
  promo_banner_active: false,
  made_to_order_notice: 'Este producto se elabora a pedido. La entrega se coordina por WhatsApp y puede demorar.',
}

const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const MANIANA = ['10:00', '13:00']
const TARDE = ['18:00', '21:00']

// La posición en la lista es el número de día: 0 = domingo ... 6 = sábado
const TURNOS = [
  [MANIANA], // domingo
  [], // lunes: cerrado
  [MANIANA, TARDE], // martes
  [MANIANA, TARDE], // miércoles
  [MANIANA, TARDE], // jueves
  [MANIANA, TARDE], // viernes
  [MANIANA, TARDE], // sábado
]
const HORARIOS = TURNOS.flatMap((turnos, dia) => turnos.map(([abre, cierra]) => ({
  day_of_week: dia,
  open_time: abre,
  close_time: cierra,
  is_enabled: true,
})))

const url = process.env.VITE_SUPABASE_URL
const clave = process.env.VITE_SUPABASE_ANON_KEY
const reemplazar = process.argv.includes('--reemplazar')

// Hace una pregunta en la terminal. Si "oculto" es true, no muestra lo que se escribe.
function preguntar(texto, oculto = false) {
  return new Promise((resolver) => {
    process.stdout.write(texto)
    const salida = oculto
      ? new Writable({ write: (_datos, _codificacion, listo) => listo() })
      : process.stdout
    const rl = createInterface({ input: process.stdin, output: salida, terminal: true })
    if (!oculto) rl.setPrompt(texto)
    rl.once('line', (respuesta) => {
      rl.close()
      if (oculto) process.stdout.write('\n')
      resolver(respuesta)
    })
  })
}

function nuevoCliente() {
  return createClient(url, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

// Espera la respuesta de Supabase y corta con un mensaje claro si hubo un error
async function pedir(consulta, accion) {
  const { data, error } = await consulta
  if (error) throw new Error(`no pude ${accion} (${error.message})`)
  return data
}

async function borrarTodo(admin) {
  await pedir(admin.from('business_hours').delete().gte('day_of_week', 0), 'borrar los horarios')
  await pedir(admin.from('store_settings').delete().eq('id', 1), 'borrar los datos del local')
}

// Lee todo como un cliente cualquiera (sin sesión) y lo compara con lo de arriba
async function controlar() {
  const visitante = nuevoCliente()
  const locales = await pedir(visitante.from('store_settings').select('*'), 'leer los datos del local como visitante')
  const horarios = await pedir(
    visitante.from('business_hours').select('*').order('day_of_week').order('open_time'),
    'leer los horarios como visitante',
  )
  const local = locales[0] ?? {}
  const turno = (h) => `${h.open_time.slice(0, 5)} a ${h.close_time.slice(0, 5)}`

  console.log('\n--- CONTROL (leído como un cliente, sin sesión) ---')
  console.log(`Nombre:       ${local.name}`)
  console.log(`WhatsApp:     ${local.whatsapp}`)
  console.log(`Instagram:    @${local.instagram}`)
  console.log(`Dirección:    ${local.address}`)
  console.log(`Título:       ${local.welcome_title}`)
  console.log(`Texto:        ${local.welcome_text}`)
  console.log(`Aviso pedido: ${local.made_to_order_notice}`)
  console.log(`Zona horaria: ${local.timezone}`)
  console.log(`Moneda:       ${local.currency}`)
  console.log(`Estado:       ${local.manual_status}`)
  console.log('Horarios:')
  for (const dia of [1, 2, 3, 4, 5, 6, 0]) {
    const turnos = horarios.filter((h) => h.day_of_week === dia).map(turno)
    console.log(`  ${DIAS[dia].padEnd(10)} ${turnos.join(' y ') || 'cerrado'}`)
  }

  const portada = visitante.storage.from('catalogo').getPublicUrl(local.cover_path ?? '').data.publicUrl
  const respuesta = await fetch(portada)
  console.log(`Portada:      ${respuesta.ok ? 'se ve bien' : `no se ve (HTTP ${respuesta.status})`}`)
  console.log(`              ${portada}`)

  const diferencias = Object.keys(LOCAL).filter((campo) => local[campo] !== LOCAL[campo])
  const resumir = (lista) => lista.map((h) => `${h.day_of_week} ${turno(h)}`).sort().join(', ')
  if (resumir(horarios) !== resumir(HORARIOS)) diferencias.push('horarios')
  if (!respuesta.ok) diferencias.push('portada')
  if (diferencias.length > 0) {
    throw new Error(`lo que hay en Supabase no coincide con este archivo: ${diferencias.join(', ')}`)
  }
}

async function main() {
  if (!url || !clave) {
    throw new Error('faltan las variables de .env.local (¿corriste el comando con --env-file=.env.local?)')
  }
  if (!clave.startsWith('sb_publishable_')) {
    throw new Error('la clave de .env.local tiene que ser la publishable (sb_publishable_...)')
  }

  const email = (await preguntar('Email del administrador: ')).trim()
  const password = await preguntar('Contraseña (no se ve al escribir): ', true)
  console.log('')

  const admin = nuevoCliente()
  const { data: sesion, error: errorLogin } = await admin.auth.signInWithPassword({ email, password })
  if (errorLogin) throw new Error(`no pude iniciar sesión (${errorLogin.message})`)

  try {
    if (sesion.user.app_metadata?.role !== 'admin') {
      throw new Error('ese usuario no tiene la marca de administrador')
    }

    const locales = await pedir(admin.from('store_settings').select('id'), 'leer los datos del local')
    const horarios = await pedir(admin.from('business_hours').select('id'), 'leer los horarios')
    const yaHayDatos = locales.length > 0 || horarios.length > 0

    if (yaHayDatos && !reemplazar) {
      throw new Error('ya hay datos del local cargados, así que no toqué nada. '
        + 'Para borrarlos y cargarlos de nuevo, agregá --reemplazar al final del comando')
    }
    if (yaHayDatos) {
      console.log('⚠️ Se van a borrar los datos del local y los horarios, y se cargan los de este archivo.')
      console.log('   Se pierden los cambios hechos desde el panel.')
      const respuesta = await preguntar('Escribí REEMPLAZAR para seguir: ')
      if (respuesta.trim() !== 'REEMPLAZAR') throw new Error('cancelado, no toqué nada')
      await borrarTodo(admin)
    }

    try {
      await pedir(admin.from('store_settings').insert(LOCAL), 'cargar los datos del local')
      console.log('✅ Datos del local cargados')
      await pedir(admin.from('business_hours').insert(HORARIOS), 'cargar los horarios')
      console.log(`✅ Horarios: ${HORARIOS.length} turnos`)
    } catch (error) {
      // Para no dejar los datos a medias, se deshace lo cargado
      try {
        await borrarTodo(admin)
      } catch (errorBorrar) {
        throw new Error(`${error.message}. Además ${errorBorrar.message}: quedaron datos a medias`, { cause: error })
      }
      throw new Error(`${error.message}. Borré lo cargado para no dejar datos a medias`, { cause: error })
    }

    await controlar()
    console.log('\n🎉 Todo OK')
  } finally {
    await admin.auth.signOut({ scope: 'local' })
  }
}

try {
  await main()
} catch (error) {
  console.error(`\n❌ ERROR: ${error.message}.`)
  process.exitCode = 1
}
