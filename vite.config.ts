import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { existsSync, readdirSync } from 'node:fs'

const BUILD_ID = Date.now().toString(36)

// Eigene Rang-Bilder in public/ranks/ (z. B. wood-pawn.webp, wood-pawn-anim.webp), siehe docs/rang-bilder.md
// Eigene Hintergründe in public/backgrounds/ (z. B. wood.gif), siehe docs/pixel-art-prompts.md
const BG_IMAGES = existsSync('public/backgrounds') ? readdirSync('public/backgrounds').filter((f) => /\.(gif|webp)$/.test(f)) : []
// Eigene Icons in public/icons/ (z. B. hint.gif)
const ICON_IMAGES = existsSync('public/icons') ? readdirSync('public/icons').filter((f) => /\.(gif|png|webp)$/.test(f)) : []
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
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID), __RANK_IMAGES__: JSON.stringify(RANK_IMAGES), __BG_IMAGES__: JSON.stringify(BG_IMAGES), __ICON_IMAGES__: JSON.stringify(ICON_IMAGES) },
  plugins: [react(), versionFile()],
})
