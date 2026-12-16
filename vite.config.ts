import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const BUILD_ID = Date.now().toString(36)

// Schreibt version.json, damit die App erkennt, dass es eine neue Version gibt (siehe src/update.ts).
const versionFile = (): Plugin => ({
  name: 'version-file',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build: BUILD_ID }) })
  },
})

// Die App wird unter https://<nutzer>.github.io/schachraetsel-app/ ausgeliefert.
export default defineConfig({
  base: '/schachraetsel-app/',
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  plugins: [react(), versionFile()],
})
