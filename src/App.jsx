function App() {
  return (
    <main className="min-h-screen bg-amber-50 flex flex-col items-center justify-center gap-6 p-6">
      <h1 className="text-4xl font-bold text-red-900 text-center">
        En Tu Salsa
      </h1>
      <p className="text-lg text-stone-700 text-center max-w-md">
        Pastas artesanales. Si ves este texto centrado, con fondo crema y el
        título bordó, Tailwind está funcionando.
      </p>
      <button className="rounded-full bg-lime-800 px-6 py-3 font-semibold text-white shadow-md hover:bg-lime-900 transition">
        Botón de prueba
      </button>
    </main>
  )
}

export default App