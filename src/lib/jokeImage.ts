// Desenează un banc ca imagine (PNG) pentru distribuire: fundal mov, logo sus,
// bancul la mijloc, „Bancuri Românești pe Google Play" jos. Fiecare banc trimis
// pe WhatsApp/Facebook devine astfel o mică reclamă pentru aplicație.

const W = 1080
const MIN_H = 1350 // 4:5, arată bine în WhatsApp, Instagram, Facebook
const MAX_H = 1920 // 9:16, pentru bancurile lungi
const PAD_X = 96
const TOP = 300 // logo + categorie
const BOTTOM = 250 // banda de jos
const FONT_MAX = 58
const FONT_MIN = 34

const FAMILY = "'Plus Jakarta Sans', system-ui, sans-serif"

let logoPromise: Promise<HTMLImageElement | null> | null = null
function loadLogo(): Promise<HTMLImageElement | null> {
  if (!logoPromise) {
    logoPromise = new Promise((resolve) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = `${import.meta.env.BASE_URL}logo.png`
    })
  }
  return logoPromise
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = []
  for (const para of text.trim().split(/\n/)) {
    const words = para.trim().split(/\s+/).filter(Boolean)
    if (!words.length) {
      out.push('')
      continue
    }
    let line = ''
    for (const w of words) {
      const test = line ? `${line} ${w}` : w
      if (ctx.measureText(test).width <= maxW || !line) line = test
      else {
        out.push(line)
        line = w
      }
    }
    out.push(line)
  }
  return out
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/**
 * Întoarce PNG-ul ca data URL, sau null dacă bancul e prea lung pentru o imagine
 * lizibilă (atunci se trimite doar text).
 */
export async function renderJokeImage(text: string, category?: string): Promise<string | null> {
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load(`600 ${FONT_MAX}px ${FAMILY}`),
        document.fonts.load(`800 40px ${FAMILY}`),
      ]),
      new Promise((r) => setTimeout(r, 1500)),
    ])
  } catch {
    /* fontul de sistem e ok */
  }

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // Caută cel mai mare font care încape (întâi în 4:5, apoi până la 9:16).
  const textW = W - PAD_X * 2 - 64
  let size = FONT_MAX
  let lines: string[] = []
  let lineH = 0
  let H = MIN_H
  for (; size >= FONT_MIN; size -= 2) {
    ctx.font = `600 ${size}px ${FAMILY}`
    lines = wrap(ctx, text, textW)
    lineH = Math.round(size * 1.42)
    const need = TOP + BOTTOM + lines.length * lineH + 120
    if (need <= MIN_H) {
      H = MIN_H
      break
    }
    if (need <= MAX_H && size <= 46) {
      H = need
      break
    }
  }
  if (size < FONT_MIN) return null

  canvas.width = W
  canvas.height = H

  // Fundal
  const bg = ctx.createLinearGradient(0, 0, W * 0.4, H)
  bg.addColorStop(0, '#2d1475')
  bg.addColorStop(0.55, '#200E57')
  bg.addColorStop(1, '#150a33')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W * 0.85, 120, 10, W * 0.85, 120, 520)
  glow.addColorStop(0, 'rgba(252,186,10,0.18)')
  glow.addColorStop(1, 'rgba(252,186,10,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  // Logo + categorie
  const logo = await loadLogo()
  if (logo) ctx.drawImage(logo, (W - 170) / 2, 52, 170, 170)
  if (category) {
    ctx.font = `700 34px ${FAMILY}`
    ctx.fillStyle = 'rgba(255,255,255,0.72)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(category, W / 2, 268)
  }

  // Cardul cu bancul
  const cardY = TOP
  const cardH = H - TOP - BOTTOM
  roundRect(ctx, PAD_X - 32, cardY, W - (PAD_X - 32) * 2, cardH, 44)
  ctx.fillStyle = 'rgba(255,255,255,0.07)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.font = `600 ${size}px ${FAMILY}`
  ctx.fillStyle = '#f8f5ff'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const blockH = lines.length * lineH
  let y = cardY + (cardH - blockH) / 2 + lineH / 2
  for (const l of lines) {
    ctx.fillText(l, PAD_X, y)
    y += lineH
  }

  // Banda de jos
  const fy = H - BOTTOM + 70
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `800 44px ${FAMILY}`
  ctx.fillStyle = '#FCBA0A'
  ctx.fillText('😂 Bancuri Românești', W / 2, fy + 20)
  ctx.font = `600 32px ${FAMILY}`
  ctx.fillStyle = 'rgba(255,255,255,0.78)'
  ctx.fillText('6.000+ bancuri gratis · pe Google Play', W / 2, fy + 80)

  return canvas.toDataURL('image/png')
}
