// Las secciones del panel, en el orden en que aparecen en el menú.
// "descripcion" se muestra mientras la pantalla todavía no está hecha.
export const secciones = [
  { ruta: '/admin', nombre: 'Resumen' },
  {
    ruta: '/admin/stock',
    nombre: 'Stock rápido',
    descripcion: 'Cambiar el estado y la cantidad de cada presentación, todo en una sola lista.',
  },
  {
    ruta: '/admin/productos',
    nombre: 'Productos',
    descripcion: 'Editar productos, precios, presentaciones y fotos.',
  },
  {
    ruta: '/admin/categorias',
    nombre: 'Categorías',
    descripcion: 'Crear, ordenar y ocultar categorías.',
  },
  {
    ruta: '/admin/promos',
    nombre: 'Combos y promos',
    descripcion: 'Armar combos, activar promociones y elegir los destacados.',
  },
  {
    ruta: '/admin/local',
    nombre: 'Local y horarios',
    descripcion: 'Cambiar los datos del local, los horarios y marcar abierto o cerrado.',
  },
  {
    ruta: '/admin/respaldos',
    nombre: 'Respaldos',
    descripcion: 'Descargar una copia del catálogo y volver a cargarla.',
  },
]
