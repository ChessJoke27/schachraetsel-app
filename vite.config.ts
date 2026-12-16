import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { existsSync, readdirSync } from 'node:fs'

const BUILD_ID = Date.now().toString(36)

// Eigene Rang-Bilder in public/ranks/ (z. B. wood-pawn.webp, wood-pawn-anim.webp), siehe docs/rang-bilder.md
const RANK_IMAGES = existsSync('public/ranks') ? readdirSync('public/ranks').filter((f) => /\.(png|webp)$/.test(f)) : []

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
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID), __RANK_IMAGES__: JSON.stringify(RANK_IMAGES) },
  plugins: [react(), versionFile()],
})
