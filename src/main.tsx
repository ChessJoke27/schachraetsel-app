import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/jersey-10/400.css'
import '@fontsource/press-start-2p/400.css'
import './index.css'
import './pixel.css'
import App from './App.tsx'
import Background from './Background'
import { startUpdateChecks } from './update'

startUpdateChecks()

// Zoomen mit zwei Fingern verhindern (iOS ignoriert user-scalable=no). Doppeltipp-Zoom: touch-action in CSS.
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false })
}
document.addEventListener(
  'touchmove',
  (e) => {
    if (e.touches.length > 1) e.preventDefault()
  },
  { passive: false },
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Background />
    <App />
  </StrictMode>,
)
