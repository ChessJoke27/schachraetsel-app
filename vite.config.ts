import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Die App wird unter https://<nutzer>.github.io/schachraetsel-app/ ausgeliefert.
export default defineConfig({
  base: '/schachraetsel-app/',
  plugins: [react()],
})
