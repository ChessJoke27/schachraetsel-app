// Lebender Pixel-Art-Hintergrund. Das Motiv wechselt mit der Material-Stufe des Rangs.
// Gezeichnet in sehr kleiner Auflösung und hochskaliert, damit echte Pixel entstehen.
import { useEffect, useRef, useState } from 'react'
import { usePrefs } from './prefs'
import { useTier } from './bgTier'

declare const __BG_IMAGES__: string[]
const BG_IMAGES = new Set(__BG_IMAGES__)

// ---------- Hilfen ----------
type Ctx = CanvasRenderingContext2D

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

/** Himmel in Farbbändern mit Pixel-Dithering an den Übergängen */
function sky(ctx: Ctx, w: number, h: number, colors: string[], until = 1) {
  const H = Math.floor(h * until)
  const n = colors.length
  for (let y = 0; y < H; y++) {
    const t = (y / H) * (n - 1)
    const i = Math.floor(t)
    const f = t - i
    for (let x = 0; x < w; x++) {
      // geordnetes Dithering
      const d = ((x & 1) * 2 + (y & 1)) / 4 + 0.125
      ctx.fillStyle = colors[Math.min(n - 1, f > d ? i + 1 : i)]
      ctx.fillRect(x, y, 1, 1)
    }
  }
}

function ridge(ctx: Ctx, w: number, h: number, base: number, amp: number, rough: number, color: string, seed: number) {
  const r = rng(seed)
  let y = base + (r() - 0.5) * amp
  ctx.fillStyle = color
  for (let x = 0; x < w; x++) {
    y += (r() - 0.5) * rough
    y = Math.max(base - amp, Math.min(base + amp, y))
    ctx.fillRect(x, Math.round(y), 1, h - Math.round(y))
  }
}

function disc(ctx: Ctx, cx: number, cy: number, rad: number, color: string) {
  ctx.fillStyle = color
  for (let y = -rad; y <= rad; y++)
    for (let x = -rad; x <= rad; x++) if (x * x + y * y <= rad * rad) ctx.fillRect(cx + x, cy + y, 1, 1)
}

function pine(ctx: Ctx, x: number, baseY: number, height: number, color: string) {
  ctx.fillStyle = color
  for (let i = 0; i < height; i++) {
    const half = Math.floor((i / height) * height * 0.35) + (i % 4 === 3 ? -1 : 0)
    ctx.fillRect(x - half, baseY - height + i, half * 2 + 1, 1)
  }
  ctx.fillRect(x, baseY, 1, 3)
}

function spike(ctx: Ctx, x: number, baseY: number, height: number, width: number, color: string, up = true) {
  ctx.fillStyle = color
  for (let i = 0; i < height; i++) {
    const half = Math.round(((height - i) / height) * width)
    const y = up ? baseY - i : baseY + i
    ctx.fillRect(x - half, y, half * 2 + 1, 1)
  }
}

function tower(ctx: Ctx, x: number, baseY: number, wdt: number, hgt: number, color: string) {
  ctx.fillStyle = color
  ctx.fillRect(x, baseY - hgt, wdt, hgt)
  for (let i = 0; i < wdt; i += 2) ctx.fillRect(x + i, baseY - hgt - 2, 1, 2)
}

// ---------- Partikel ----------
interface P {
  x: number
  y: number
  vx: number
  vy: number
  c: string
  t: number
  s: number
}

interface Scene {
  build: (ctx: Ctx, w: number, h: number) => void
  spawn: (w: number, h: number, r: () => number) => P
  count: number
  draw?: (ctx: Ctx, p: P, frame: number) => void
  extra?: (ctx: Ctx, w: number, h: number, frame: number, r: () => number) => void
}

const blink = (ctx: Ctx, p: P, frame: number) => {
  if (Math.sin(frame * 0.2 + p.t) > -0.2) {
    ctx.fillStyle = p.c
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s)
  }
}

const SCENES: Record<string, Scene> = {
  // Holz: Wald in der Abenddämmerung mit Glühwürmchen
  wood: {
    build: (ctx, w, h) => {
      sky(ctx, w, h, ['#1b1030', '#3a1f4a', '#7a3b52', '#c4643f', '#e89b4a'], 0.75)
      disc(ctx, Math.floor(w * 0.72), Math.floor(h * 0.18), 6, '#ffd98a')
      ridge(ctx, w, h, h * 0.62, 6, 1.5, '#2c1a33', 3)
      const r = rng(7)
      for (let x = -4; x < w + 4; x += 5 + Math.floor(r() * 4)) pine(ctx, x, Math.floor(h * 0.7 + r() * 4), 14 + Math.floor(r() * 10), '#1d1424')
      ridge(ctx, w, h, h * 0.82, 3, 1, '#120c18', 9)
      for (let x = -4; x < w + 4; x += 7 + Math.floor(r() * 5)) pine(ctx, x, Math.floor(h * 0.88 + r() * 3), 22 + Math.floor(r() * 12), '#0b0710')
    },
    count: 26,
    spawn: (w, h, r) => ({ x: r() * w, y: h * 0.45 + r() * h * 0.5, vx: (r() - 0.5) * 0.15, vy: (r() - 0.5) * 0.1, c: r() > 0.5 ? '#d8ff7a' : '#fff3a0', t: r() * 10, s: 1 }),
    draw: blink,
  },
  // Stein: Berge im Regen mit ziehenden Wolken
  stone: {
    build: (ctx, w, h) => {
      sky(ctx, w, h, ['#1a2129', '#2a333d', '#3e4852', '#56616b'], 0.8)
      ridge(ctx, w, h, h * 0.5, 14, 3, '#353d46', 21)
      ridge(ctx, w, h, h * 0.66, 10, 2.5, '#262c33', 22)
      ridge(ctx, w, h, h * 0.84, 6, 2, '#161a1f', 23)
    },
    count: 90,
    spawn: (w, h, r) => ({ x: r() * w * 1.3, y: -r() * h, vx: -0.35, vy: 1.6 + r() * 0.6, c: 'rgba(170,190,210,0.55)', t: 0, s: 1 }),
    draw: (ctx, p) => {
      ctx.fillStyle = p.c
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 2)
    },
    extra: (ctx, w, h, frame) => {
      ctx.fillStyle = 'rgba(120,135,150,0.25)'
      for (let i = 0; i < 3; i++) {
        const x = ((frame * (0.1 + i * 0.05) + i * 60) % (w + 50)) - 50
        const y = h * (0.18 + i * 0.1)
        ctx.fillRect(Math.round(x), Math.round(y), 30, 3)
        ctx.fillRect(Math.round(x) + 5, Math.round(y) - 2, 18, 2)
      }
    },
  },
  // Bronze: Wüste mit Ruinen, Sand weht
  bronze: {
    build: (ctx, w, h) => {
      sky(ctx, w, h, ['#3b1d1a', '#7a3220', '#c4602a', '#f09a3e', '#ffd07a'], 0.7)
      disc(ctx, Math.floor(w * 0.3), Math.floor(h * 0.52), 11, '#ffe3a0')
      ridge(ctx, w, h, h * 0.66, 4, 0.8, '#a8552a', 31)
      tower(ctx, Math.floor(w * 0.62), Math.floor(h * 0.68), 4, 18, '#6e3018')
      tower(ctx, Math.floor(w * 0.72), Math.floor(h * 0.68), 4, 12, '#6e3018')
      tower(ctx, Math.floor(w * 0.8), Math.floor(h * 0.68), 4, 22, '#6e3018')
      ctx.fillStyle = '#6e3018'
      ctx.fillRect(Math.floor(w * 0.62), Math.floor(h * 0.68) - 22, Math.floor(w * 0.18) + 4, 3)
      ridge(ctx, w, h, h * 0.8, 5, 0.9, '#7a3a1c', 32)
      ridge(ctx, w, h, h * 0.92, 3, 0.7, '#4a2010', 33)
    },
    count: 60,
    spawn: (w, h, r) => ({ x: -r() * w, y: h * 0.55 + r() * h * 0.45, vx: 0.8 + r() * 0.8, vy: (r() - 0.5) * 0.15, c: r() > 0.5 ? '#ffcf8a' : '#e0a060', t: 0, s: 1 }),
  },
  // Eisen: dunkle Festung, aufsteigende Glut
  iron: {
    build: (ctx, w, h) => {
      sky(ctx, w, h, ['#0d0b10', '#1d1418', '#3a1a16', '#6a2814', '#9a3a12'], 0.85)
      ridge(ctx, w, h, h * 0.7, 5, 1.5, '#1a1214', 41)
      const base = Math.floor(h * 0.72)
      tower(ctx, Math.floor(w * 0.15), base, 8, 34, '#120c0e')
      tower(ctx, Math.floor(w * 0.25), base, 22, 20, '#120c0e')
      tower(ctx, Math.floor(w * 0.47), base, 8, 40, '#120c0e')
      ctx.fillStyle = '#ffb347'
      ctx.fillRect(Math.floor(w * 0.18), base - 28, 1, 2)
      ctx.fillRect(Math.floor(w * 0.5), base - 32, 1, 2)
      ctx.fillRect(Math.floor(w * 0.32), base - 14, 2, 2)
      ridge(ctx, w, h, h * 0.86, 3, 1, '#0a0708', 42)
    },
    count: 50,
    spawn: (w, h, r) => ({ x: r() * w, y: h + r() * h * 0.4, vx: (r() - 0.5) * 0.3, vy: -(0.4 + r() * 0.7), c: r() > 0.6 ? '#ffd27a' : r() > 0.3 ? '#ff8a2a' : '#ff4a1a', t: r() * 10, s: 1 }),
    draw: blink,
  },
  // Silber: verschneite Mondnacht
  silver: {
    build: (ctx, w, h) => {
      sky(ctx, w, h, ['#070b1c', '#0f1a3a', '#1e2f5a', '#3a4f80'], 0.8)
      const r = rng(51)
      ctx.fillStyle = '#c8d4ff'
      for (let i = 0; i < 40; i++) ctx.fillRect(Math.floor(r() * w), Math.floor(r() * h * 0.5), 1, 1)
      disc(ctx, Math.floor(w * 0.25), Math.floor(h * 0.16), 8, '#eef2ff')
      disc(ctx, Math.floor(w * 0.25) + 3, Math.floor(h * 0.16) - 2, 2, '#c9d1ee')
      ridge(ctx, w, h, h * 0.58, 12, 2.5, '#8fa1c8', 52)
      ridge(ctx, w, h, h * 0.6, 12, 2.5, '#41507a', 53)
      ridge(ctx, w, h, h * 0.8, 5, 1.2, '#8b9cc4', 54)
      ridge(ctx, w, h, h * 0.83, 5, 1.2, '#5e6f9a', 55)
    },
    count: 70,
    spawn: (w, h, r) => ({ x: r() * w, y: -r() * h, vx: 0, vy: 0.25 + r() * 0.35, c: '#ffffff', t: r() * 10, s: r() > 0.8 ? 2 : 1 }),
    draw: (ctx, p, frame) => {
      ctx.fillStyle = p.c
      ctx.fillRect(Math.round(p.x + Math.sin(frame * 0.05 + p.t) * 1.5), Math.round(p.y), p.s, p.s)
    },
  },
  // Gold: goldener Sonnenuntergang über einer Burg, Glitzer steigt auf
  gold: {
    build: (ctx, w, h) => {
      sky(ctx, w, h, ['#3a1d3a', '#8a3a4a', '#e0703a', '#ffb347', '#ffe08a'], 0.72)
      disc(ctx, Math.floor(w * 0.5), Math.floor(h * 0.62), 14, '#fff2b0')
      ridge(ctx, w, h, h * 0.68, 4, 1, '#6a2a2a', 61)
      const base = Math.floor(h * 0.72)
      const cx = Math.floor(w * 0.5)
      tower(ctx, cx - 16, base, 6, 26, '#3a1414')
      tower(ctx, cx - 9, base, 18, 16, '#3a1414')
      tower(ctx, cx + 10, base, 6, 26, '#3a1414')
      tower(ctx, cx - 3, base, 6, 34, '#3a1414')
      ctx.fillStyle = '#f5c542'
      ctx.fillRect(cx, base - 40, 1, 5)
      ctx.fillRect(cx + 1, base - 40, 3, 2)
      ridge(ctx, w, h, h * 0.84, 3, 1, '#2a0e12', 62)
    },
    count: 40,
    spawn: (w, h, r) => ({ x: r() * w, y: h * 0.5 + r() * h * 0.5, vx: (r() - 0.5) * 0.1, vy: -(0.15 + r() * 0.25), c: r() > 0.5 ? '#fff6c2' : '#f5c542', t: r() * 10, s: 1 }),
    draw: (ctx, p, frame) => {
      const b = Math.sin(frame * 0.25 + p.t)
      if (b < 0) return
      ctx.fillStyle = p.c
      const x = Math.round(p.x)
      const y = Math.round(p.y)
      ctx.fillRect(x, y, 1, 1)
      if (b > 0.8) {
        ctx.fillRect(x - 1, y, 3, 1)
        ctx.fillRect(x, y - 1, 1, 3)
      }
    },
  },
  // Diamant: Eiskristall-Höhle mit Funkeln
  diamond: {
    build: (ctx, w, h) => {
      sky(ctx, w, h, ['#020a14', '#06182c', '#0b2a46', '#124064', '#0b2a46'])
      const r = rng(71)
      for (let i = 0; i < 9; i++) spike(ctx, Math.floor(r() * w), 0, 10 + Math.floor(r() * 20), 2 + Math.floor(r() * 3), '#1b5a80', false)
      for (let i = 0; i < 8; i++) {
        const x = Math.floor(r() * w)
        const hh = 18 + Math.floor(r() * 30)
        spike(ctx, x, h, hh, 3 + Math.floor(r() * 4), '#2a86b8')
        spike(ctx, x - 1, h, hh - 3, 1, '#7fe3ff')
      }
      for (let i = 0; i < 10; i++) spike(ctx, Math.floor(r() * w), h, 8 + Math.floor(r() * 12), 2 + Math.floor(r() * 2), '#0f3a5a')
    },
    count: 35,
    spawn: (w, h, r) => ({ x: r() * w, y: r() * h, vx: 0, vy: -0.05, c: r() > 0.5 ? '#ffffff' : '#9ff0ff', t: r() * 20, s: 1 }),
    draw: (ctx, p, frame) => {
      const b = Math.sin(frame * 0.15 + p.t)
      if (b < 0.3) return
      ctx.fillStyle = p.c
      const x = Math.round(p.x)
      const y = Math.round(p.y)
      ctx.fillRect(x, y, 1, 1)
      if (b > 0.85) {
        ctx.fillRect(x - 2, y, 5, 1)
        ctx.fillRect(x, y - 2, 1, 5)
      }
    },
  },
  // Astral: Weltall mit Nebel, Planet und Sternschnuppen
  astral: {
    build: (ctx, w, h) => {
      sky(ctx, w, h, ['#05020f', '#0c0520', '#160a33', '#0c0520', '#05020f'])
      const r = rng(81)
      for (let i = 0; i < 260; i++) {
        const x = r() * w
        const y = r() * h
        const d = Math.hypot(x - w * 0.6, (y - h * 0.4) * 0.6)
        if (d < w * 0.5 && r() > d / (w * 0.5)) {
          ctx.fillStyle = r() > 0.5 ? 'rgba(160,80,255,0.35)' : 'rgba(80,200,255,0.3)'
          ctx.fillRect(Math.floor(x), Math.floor(y), 2, 2)
        }
      }
      disc(ctx, Math.floor(w * 0.2), Math.floor(h * 0.75), 12, '#3b1f6e')
      disc(ctx, Math.floor(w * 0.2) - 3, Math.floor(h * 0.75) - 3, 8, '#5a35a0')
      ctx.fillStyle = '#c08bff'
      for (let x = -18; x <= 18; x++) ctx.fillRect(Math.floor(w * 0.2) + x, Math.floor(h * 0.75) + Math.round(x * 0.25), 1, 1)
    },
    count: 70,
    spawn: (w, h, r) => ({ x: r() * w, y: r() * h, vx: 0, vy: 0, c: r() > 0.7 ? '#9ff0ff' : r() > 0.4 ? '#ffffff' : '#c08bff', t: r() * 20, s: 1 }),
    draw: (ctx, p, frame) => {
      if (Math.sin(frame * 0.12 + p.t) > -0.4) {
        ctx.fillStyle = p.c
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1)
      }
    },
    extra: (ctx, w, h, frame) => {
      // Sternschnuppe alle paar Sekunden
      const period = 90
      const t = frame % period
      if (t < 14) {
        const seed = Math.floor(frame / period)
        const sx = ((seed * 37) % w) + w * 0.2
        const sy = (seed * 23) % Math.floor(h * 0.4)
        for (let i = 0; i < 8; i++) {
          ctx.fillStyle = `rgba(255,255,255,${1 - i / 8})`
          ctx.fillRect(Math.round(sx - t * 3 + i * 2), Math.round(sy + t * 1.5 - i), 1, 1)
        }
      }
    },
  },
}

const W = 120
const FPS = 15

export default function Background() {
  const tier = useTier()
  const ref = useRef<HTMLCanvasElement>(null)
  const live = usePrefs().liveBackground
  const [broken, setBroken] = useState<string | null>(null)
  // Ohne Bewegung: animiertes GIF weglassen und die Code-Szene als Standbild zeigen
  const image = live ? [`${tier}.gif`, `${tier}.webp`].find((f) => BG_IMAGES.has(f) && f !== broken) : undefined

  useEffect(() => {
    if (image) return
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const scene = SCENES[tier] ?? SCENES.wood
    let w = W
    let h = W
    const base = document.createElement('canvas')
    let parts: P[] = []
    const r = rng(1234)

    const resize = () => {
      w = W
      h = Math.round((W * window.innerHeight) / window.innerWidth)
      canvas.width = w
      canvas.height = h
      base.width = w
      base.height = h
      const bctx = base.getContext('2d')!
      scene.build(bctx, w, h)
      parts = Array.from({ length: scene.count }, () => scene.spawn(w, h, r))
    }
    resize()
    window.addEventListener('resize', resize)

    let frame = 0
    const tick = () => {
      if (document.hidden) return
      frame++
      ctx.drawImage(base, 0, 0)
      scene.extra?.(ctx, w, h, frame, r)
      for (const p of parts) {
        p.x += p.vx
        p.y += p.vy
        if (p.y > h + 4 || p.y < -h * 1.5 || p.x > w * 1.4 || p.x < -w) Object.assign(p, scene.spawn(w, h, r))
        if (scene === SCENES.wood || scene === SCENES.iron) {
          if (p.y < -2) Object.assign(p, scene.spawn(w, h, r))
        }
        if (scene.draw) scene.draw(ctx, p, frame)
        else {
          ctx.fillStyle = p.c
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s)
        }
      }
    }
    tick()
    const id = live ? window.setInterval(tick, 1000 / FPS) : 0
    if (!live) window.addEventListener('resize', tick)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('resize', tick)
      window.removeEventListener('resize', resize)
    }
  }, [tier, image, live])

  if (image) return <img className="bg-layer bg-image" src={`${import.meta.env.BASE_URL}backgrounds/${image}`} alt="" onError={() => setBroken(image)} />
  return <canvas ref={ref} className="bg-layer" />
}
