import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  // El sitio se publica en https://maxy13073-cyber.github.io/en-tu-salsa/
  // Tiene que coincidir con el nombre del repo, con las dos barras.
  base: '/en-tu-salsa/',
  plugins: [react(), tailwindcss()],
  // Conversor de fotos a WebP para iPhone (F3.6): trae un archivo .wasm que
  // "npm run dev" no encuentra si Vite lo procesa de antemano
  optimizeDeps: { exclude: ['@jsquash/webp'] },
})