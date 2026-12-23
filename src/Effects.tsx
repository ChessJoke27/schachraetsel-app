import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

export type EffectKind = 'confetti' | 'stars' | 'fireworks'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vr: number
  size: number
  color: string
  life: number
  max: number
  shape: 'rect' | 'star' | 'spark'
}

const COLORS = ['#f5c542', '#5aa9ff', '#6ee08a', '#ff7ab8', '#c08bff', '#ff9f43', '#ffffff']
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

function spawn(kind: EffectKind, w: number, h: number, colors: string[]): Particle[] {
  const ps: Particle[] = []
  if (kind === 'confetti') {
    for (let i = 0; i < 140; i++)
      ps.push({
        x: rnd(0, w), y: rnd(-h * 0.5, -10), vx: rnd(-1.5, 1.5), vy: rnd(2, 5), rot: rnd(0, 6), vr: rnd(-0.2, 0.2),
        size: rnd(6, 11), color: pick(colors), life: 0, max: rnd(140, 200), shape: 'rect',
      })
  } else if (kind === 'stars') {
    for (let i = 0; i < 70; i++) {
      const a = rnd(0, Math.PI * 2)
      const sp = rnd(3, 9)
      ps.push({
        x: w / 2, y: h * 0.42, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, rot: rnd(0, 6), vr: rnd(-0.15, 0.15),
        size: rnd(8, 16), color: pick(['#f5c542', '#ffe08a', '#ffffff']), life: 0, max: rnd(70, 110), shape: 'star',
      })
    }
  } else {
    for (let b = 0; b < 5; b++) {
      const cx = rnd(w * 0.15, w * 0.85)
      const cy = rnd(h * 0.15, h * 0.5)
      const color = pick(colors)
      const delay = b * 18
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * Math.PI * 2
        const sp = rnd(2.5, 5.5)
        ps.push({
          x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: 0, vr: 0,
          size: rnd(2, 3.5), color, life: -delay, max: rnd(60, 90), shape: 'spark',
        })
      }
    }
  }
  return ps
}

function drawStar(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad)
  }
  ctx.closePath()
  ctx.fill()
}

/** Partikel-Effekt über dem ganzen Bildschirm. Ändert sich `play`, startet er neu. */
export default function Effects({ kinds, play, colors = COLORS }: { kinds: EffectKind[]; play: number; colors?: string[] }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!play || kinds.length === 0) return
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1) // mehr sieht man nicht, kostet aber Tempo
    const w = window.innerWidth
    const h = window.innerHeight
    canvas.width = w * dpr
    canvas.height = h * dpr
    ctx.scale(dpr, dpr)
    let ps = kinds.flatMap((k) => spawn(k, w, h, colors))
    let raf = 0
    let last = 0
    const tick = (now: number) => {
      // Schritte in 1/60 s, damit die Effekte bei 120 Hz oder Rucklern gleich schnell laufen
      const dt = last ? Math.min(3, (now - last) / (1000 / 60)) : 1
      last = now
      ctx.clearRect(0, 0, w, h)
      for (const p of ps) {
        p.life += dt
        if (p.life < 0) continue
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.rot += p.vr * dt
        if (p.shape === 'rect') {
          p.vy += 0.03 * dt
          p.vx *= 0.99 ** dt
        } else if (p.shape === 'star') {
          p.vy += 0.12 * dt
          p.vx *= 0.98 ** dt
        } else {
          p.vy += 0.05 * dt
          p.vx *= 0.97 ** dt
          p.vy *= 0.97 ** dt
        }
        const alpha = Math.max(0, 1 - p.life / p.max)
        ctx.globalAlpha = alpha
        ctx.fillStyle = p.color
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        if (p.shape === 'rect') ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2)
        else if (p.shape === 'star') drawStar(ctx, p.size / 2)
        else {
          // Funken als Pixel mit weichem Schein (shadowBlur ruckelt auf dem iPhone)
          ctx.fillRect(-p.size, -p.size, p.size * 2, p.size * 2)
          ctx.globalAlpha = alpha * 0.25
          ctx.fillRect(-p.size * 2, -p.size * 2, p.size * 4, p.size * 4)
        }
        ctx.restore()
      }
      ps = ps.filter((p) => p.life < p.max)
      if (ps.length) raf = requestAnimationFrame(tick)
      else ctx.clearRect(0, 0, w, h)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play])

  return createPortal(<canvas ref={ref} className="effects-canvas" />, document.body)
}
