import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // bind 0.0.0.0 so phones on the LAN can reach the dev server
    port: 8000,
    strictPort: true,
  },
  // @mozabes/ygg-ui is linked from ../../../ygg-ui, which has its own React; keep one copy.
  resolve: { dedupe: ['react', 'react-dom'] },
})
