import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// En desarrollo, el navegador solo habla con Vite (localhost:5173).
// Vite reenvía /api al backend Node y /graphql a Hasura: así no hay que
// abrir CORS en Hasura ni exponer sus puertos al navegador.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        rewrite: (ruta) => ruta.replace(/^\/api/, ''),
      },
      // ws: true también reenvía las suscripciones (WebSocket) del seguimiento en vivo.
      '/graphql': {
        target: 'http://localhost:8080',
        rewrite: () => '/v1/graphql',
        ws: true,
      },
    },
  },
})
