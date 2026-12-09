import {
  BoxGeometry,
  BufferAttribute,
  CanvasTexture,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  LatheGeometry,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PMREMGenerator,
  Path,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  type BufferGeometry,
  type Curve,
  type Texture,
  type Vector3,
  type WebGLRenderer,
} from "three"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { getTextures } from "@/lib/textures"

export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash(key: string) {
  let h = 7
  for (let i = 0; i < key.length; i += 1) h = (h * 31 + key.charCodeAt(i)) >>> 0
  return (h % 997) / 997
}

const geometries = new Map<string, BufferGeometry>()

function cached<T extends BufferGeometry>(key: string, make: () => T): T {
  let geometry = geometries.get(key)
  if (!geometry) {
    geometry = make()
    geometries.set(key, geometry)
  }
  return geometry as T
}

// One texture tile covers this many metres, whatever the size of the part, so
// the grain keeps the same scale on a skirting board and on a desk top.
const TILE = 0.9
const AXES = { x: 0, y: 1, z: 2 } as const
type Grain = keyof typeof AXES

function worldUV(geometry: BufferGeometry, grain: Grain, seed: number) {
  const position = geometry.getAttribute("position")
  const normal = geometry.getAttribute("normal")
  const uv = new Float32Array(position.count * 2)
  const along = AXES[grain]
  for (let i = 0; i < position.count; i += 1) {
    const nx = Math.abs(normal.getX(i))
    const ny = Math.abs(normal.getY(i))
    const nz = Math.abs(normal.getZ(i))
    const face = nx >= ny && nx >= nz ? 0 : ny >= nz ? 1 : 2
    const p = [position.getX(i), position.getY(i), position.getZ(i)]
    const rest = [0, 1, 2].filter((axis) => axis !== face)
    let u: number
    let v: number
    if (along !== face) {
      v = p[along]
      u = p[rest[0] === along ? rest[1] : rest[0]]
    } else {
      u = p[rest[0]]
      v = p[rest[1]]
    }
    uv[i * 2] = u / TILE + seed
    uv[i * 2 + 1] = v / TILE + seed * 0.37
  }
  geometry.setAttribute("uv", new BufferAttribute(uv, 2))
  return geometry
}

const f = (value: number) => value.toFixed(3)

export function woodBox(w: number, h: number, d: number, grain: Grain = "y") {
  const key = `box:${f(w)}:${f(h)}:${f(d)}:${grain}`
  return cached(key, () => worldUV(new BoxGeometry(w, h, d), grain, hash(key)))
}

// A wall piece built in place, so its pattern lines up with its neighbours.
export function wallSlab(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
  return cached(`slab:${[x0, x1, y0, y1, z0, z1].map(f).join(":")}`, () => {
    const geometry = new BoxGeometry(x1 - x0, y1 - y0, z1 - z0)
    geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    return worldUV(geometry, "y", 0)
  })
}

export function tiledPlane(w: number, h: number, tile: number) {
  return cached(`tiled:${f(w)}:${f(h)}:${f(tile)}`, () => {
    const geometry = new PlaneGeometry(w, h)
    const uv = geometry.getAttribute("uv")
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile)
    return geometry
  })
}

export function shared<T extends BufferGeometry>(key: string, make: () => T): T {
  return cached(`shared:${key}`, make)
}

export function plainBox(w: number, h: number, d: number) {
  return cached(`plain:${f(w)}:${f(h)}:${f(d)}`, () => new BoxGeometry(w, h, d))
}

export function torus(radius: number, tubeRadius: number, arc = Math.PI * 2) {
  return cached(`torus:${f(radius)}:${f(tubeRadius)}:${f(arc)}`, () => new TorusGeometry(radius, tubeRadius, 10, 40, arc))
}

export function plane(w: number, h: number, wide = 1, tall = 1) {
  return cached(`plane:${f(w)}:${f(h)}:${wide}:${tall}`, () => new PlaneGeometry(w, h, wide, tall))
}

export function roundBox(w: number, h: number, d: number, radius: number) {
  return cached(`round:${f(w)}:${f(h)}:${f(d)}:${f(radius)}`, () => new RoundedBoxGeometry(w, h, d, 3, radius))
}

export function cylinder(top: number, bottom: number, height: number, segments = 16) {
  return cached(`cyl:${f(top)}:${f(bottom)}:${f(height)}:${segments}`, () => new CylinderGeometry(top, bottom, height, segments))
}

export function sphere(radius: number, segments = 16) {
  return cached(`sphere:${f(radius)}:${segments}`, () => new SphereGeometry(radius, segments, Math.max(6, segments * 0.75)))
}

export function lathe(key: string, points: [number, number][], segments = 24) {
  return cached(`lathe:${key}`, () => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments))
}

export function tube(key: string, make: () => { curve: Curve<Vector3>; radius: number; taper?: number }) {
  return cached(`tube:${key}`, () => {
    const { curve, radius, taper = 1 } = make()
    const segments = 24
    const radial = 8
    const geometry = new TubeGeometry(curve, segments, radius, radial, false)
    if (taper !== 1) {
      const position = geometry.getAttribute("position")
      for (let i = 0; i <= segments; i += 1) {
        const center = curve.getPointAt(i / segments)
        const scale = 1 + (taper - 1) * (i / segments)
        for (let j = 0; j <= radial; j += 1) {
          const index = i * (radial + 1) + j
          position.setXYZ(
            index,
            center.x + (position.getX(index) - center.x) * scale,
            center.y + (position.getY(index) - center.y) * scale,
            center.z + (position.getZ(index) - center.z) * scale,
          )
        }
      }
      geometry.computeVertexNormals()
    }
    return geometry
  })
}

function rectPath<T extends Path>(path: T, w: number, h: number, clockwise = false) {
  if (clockwise) {
    path.moveTo(-w / 2, -h / 2)
    path.lineTo(-w / 2, h / 2)
    path.lineTo(w / 2, h / 2)
    path.lineTo(w / 2, -h / 2)
  } else {
    path.moveTo(-w / 2, -h / 2)
    path.lineTo(w / 2, -h / 2)
    path.lineTo(w / 2, h / 2)
    path.lineTo(-w / 2, h / 2)
  }
  path.closePath()
  return path
}

// A raised field with chamfered edges, back face on z = 0.
export function raisedField(w: number, h: number) {
  const key = `field:${f(w)}:${f(h)}`
  return cached(key, () => {
    const bevel = Math.min(0.032, w * 0.18, h * 0.18)
    const geometry = new ExtrudeGeometry(rectPath(new Shape(), w - bevel * 2, h - bevel * 2), {
      depth: 0.004,
      bevelEnabled: true,
      bevelThickness: 0.013,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 1,
    })
    geometry.translate(0, 0, 0.013)
    return worldUV(geometry, "y", hash(key))
  })
}

// A rounded moulding that surrounds a w x h opening, back face on z = 0.
export function mouldingRing(w: number, h: number, band = 0.024, depth = 0.006) {
  const key = `ring:${f(w)}:${f(h)}:${f(band)}:${f(depth)}`
  return cached(key, () => {
    const shape = rectPath(new Shape(), w + band * 2, h + band * 2)
    shape.holes.push(rectPath(new Path(), w, h, true))
    const geometry = new ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 2,
      curveSegments: 1,
    })
    geometry.translate(0, 0, 0.008)
    return worldUV(geometry, "y", hash(key))
  })
}

function canvasTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas unavailable")
  draw(ctx)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  if (repeat) {
    texture.wrapS = RepeatWrapping
    texture.wrapT = RepeatWrapping
    texture.repeat.set(repeat[0], repeat[1])
  }
  return texture
}

// Herringbone in dark oak. The lattice repeats every 8 plank widths both ways.
function parquetTexture() {
  const size = 512
  const u = size / 8
  const random = rng(11)
  const tones = Array.from({ length: 64 }, () => random())
  return canvasTexture(size, size, (ctx) => {
    ctx.fillStyle = "#24140b"
    ctx.fillRect(0, 0, size, size)
    const plank = (x: number, y: number, w: number, h: number, tone: number, vertical: boolean) => {
      for (const ox of [-size, 0, size]) {
        for (const oy of [-size, 0, size]) {
          const px = x + ox
          const py = y + oy
          if (px > size || py > size || px + w < 0 || py + h < 0) continue
          const r = 86 + tone * 34
          const g = 52 + tone * 22
          const b = 30 + tone * 12
          const fill = vertical ? ctx.createLinearGradient(px, py, px, py + h) : ctx.createLinearGradient(px, py, px + w, py)
          fill.addColorStop(0, `rgb(${r}, ${g}, ${b})`)
          fill.addColorStop(1, `rgb(${r * 0.86}, ${g * 0.84}, ${b * 0.82})`)
          ctx.fillStyle = fill
          ctx.fillRect(px + 1, py + 1, w - 2, h - 2)
          ctx.strokeStyle = "rgba(28, 14, 6, 0.22)"
          ctx.lineWidth = 0.8
          for (let k = 0; k < 7; k += 1) {
            const t = ((k + 0.5) / 7) * (vertical ? w : h)
            ctx.beginPath()
            if (vertical) {
              ctx.moveTo(px + t, py + 2)
              ctx.bezierCurveTo(px + t + 2, py + h * 0.3, px + t - 2, py + h * 0.7, px + t + 1, py + h - 2)
            } else {
              ctx.moveTo(px + 2, py + t)
              ctx.bezierCurveTo(px + w * 0.3, py + t + 2, px + w * 0.7, py + t - 2, px + w - 2, py + t + 1)
            }
            ctx.stroke()
          }
        }
      }
    }
    let index = 0
    for (let n = -12; n < 12; n += 1) {
      for (let k = -4; k <= 4; k += 1) {
        const ox = n + 4 * k
        const oy = n - 4 * k
        plank(ox * u, oy * u, 4 * u, u, tones[index++ % tones.length], false)
        plank(ox * u, (oy + 1) * u, u, 4 * u, tones[index++ % tones.length], true)
      }
    }
  })
}

// Regency stripe in deep green, three pairs per tile.
function wallTexture() {
  const size = 256
  return canvasTexture(size, size, (ctx) => {
    const band = size / 6
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? "#566650" : "#4b5a47"
      ctx.fillRect(i * band, 0, band, size)
    }
    ctx.fillStyle = "rgba(196, 164, 98, 0.22)"
    for (let i = 0; i < 6; i += 1) ctx.fillRect(i * band, 0, 1, size)
    const random = rng(5)
    for (let i = 0; i < 2600; i += 1) {
      ctx.fillStyle = random() > 0.5 ? "rgba(255,255,240,0.035)" : "rgba(10,20,10,0.05)"
      ctx.fillRect(random() * size, random() * size, 1, 2 + random() * 3)
    }
  })
}

// A worn Persian rug: madder field with a fine lattice, a soft central
// medallion and a navy border of small rosettes, in muted dyes.
function rugTexture() {
  const w = 1024
  const h = 720
  return canvasTexture(w, h, (ctx) => {
    const random = rng(23)
    const field = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.6)
    field.addColorStop(0, "#6a2024")
    field.addColorStop(1, "#4e171c")
    ctx.fillStyle = field
    ctx.fillRect(0, 0, w, h)
    const rosette = (x: number, y: number, r: number, petal: string, heart: string) => {
      ctx.fillStyle = petal
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2
        ctx.beginPath()
        ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.42, r * 0.22, a, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = heart
      ctx.beginPath()
      ctx.arc(x, y, r * 0.28, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.strokeStyle = "rgba(150, 92, 60, 0.28)"
    ctx.lineWidth = 1.5
    for (let x = -h; x < w + h; x += 40) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + h, h)
      ctx.moveTo(x + h, 0)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
    for (let x = 20; x < w; x += 40) {
      for (let y = 20; y < h; y += 40) rosette(x, y, 7, "rgba(170, 120, 70, 0.38)", "rgba(40, 44, 70, 0.5)")
    }
    const cx = w / 2
    const cy = h / 2
    const medallion = (rx: number, ry: number, color: string) => {
      ctx.fillStyle = color
      ctx.beginPath()
      for (let i = 0; i <= 64; i += 1) {
        const a = (i / 64) * Math.PI * 2
        const lobe = 1 + 0.06 * Math.cos(a * 12)
        const x = cx + Math.cos(a) * rx * lobe
        const y = cy + Math.sin(a) * ry * lobe
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.fill()
    }
    medallion(150, 112, "#26304a")
    medallion(132, 98, "#8f6a3e")
    medallion(124, 92, "#5e1c22")
    medallion(78, 58, "#26304a")
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2
      rosette(cx + Math.cos(a) * 102, cy + Math.sin(a) * 76, 9, "rgba(196, 170, 120, 0.7)", "#26304a")
    }
    rosette(cx, cy, 30, "#a78452", "#5e1c22")
    for (const [sx, sy] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      ctx.fillStyle = "rgba(38, 48, 74, 0.55)"
      ctx.beginPath()
      ctx.ellipse(cx + sx * (w / 2 - 96), cy + sy * (h / 2 - 96), 120, 86, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    const border = (inset: number, width: number, color: string) => {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.strokeRect(inset + width / 2, inset + width / 2, w - inset * 2 - width, h - inset * 2 - width)
    }
    border(0, 10, "#b9a784")
    border(10, 60, "#25304a")
    border(70, 5, "#9a7a48")
    border(75, 6, "#b9a784")
    for (let x = 44; x < w - 30; x += 44) {
      for (const y of [40, h - 40]) rosette(x, y, 15, "rgba(176, 140, 86, 0.85)", "#6a2024")
    }
    for (let y = 84; y < h - 60; y += 44) {
      for (const x of [40, w - 40]) rosette(x, y, 15, "rgba(176, 140, 86, 0.85)", "#6a2024")
    }
    for (let i = 0; i < 30000; i += 1) {
      ctx.fillStyle = random() > 0.5 ? "rgba(255,240,220,0.045)" : "rgba(0,0,0,0.09)"
      ctx.fillRect(random() * w, random() * h, 1.5, 1.5)
    }
    const wear = ctx.createRadialGradient(w / 2, h * 0.62, 20, w / 2, h * 0.62, 260)
    wear.addColorStop(0, "rgba(220, 190, 160, 0.08)")
    wear.addColorStop(1, "rgba(220, 190, 160, 0)")
    ctx.fillStyle = wear
    ctx.fillRect(0, 0, w, h)
  })
}

function inlayTexture() {
  const w = 512
  const h = 256
  return canvasTexture(w, h, (ctx) => {
    const random = rng(41)
    ctx.fillStyle = "#1f3b2d"
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 9000; i += 1) {
      ctx.fillStyle = random() > 0.5 ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.07)"
      ctx.fillRect(random() * w, random() * h, 2, 2)
    }
    ctx.strokeStyle = "#b8924c"
    ctx.lineWidth = 3
    ctx.strokeRect(10, 10, w - 20, h - 20)
    ctx.lineWidth = 1.2
    ctx.strokeRect(20, 20, w - 40, h - 40)
    ctx.fillStyle = "#b8924c"
    for (const [x, y] of [
      [20, 20],
      [w - 20, 20],
      [20, h - 20],
      [w - 20, h - 20],
    ]) {
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, Math.PI * 2)
      ctx.fill()
    }
  })
}

function skyTexture() {
  const w = 1024
  const h = 512
  return canvasTexture(w, h, (ctx) => {
    const random = rng(3)
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, "#6fa2d6")
    sky.addColorStop(0.45, "#a9cbe8")
    sky.addColorStop(0.68, "#dbe8ee")
    sky.addColorStop(0.75, "#efe9d8")
    sky.addColorStop(1, "#c9d4c2")
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    for (let c = 0; c < 9; c += 1) {
      const cx = random() * w
      const cy = 50 + random() * 190
      const span = 90 + random() * 160
      for (let i = 0; i < 16; i += 1) {
        const x = cx + (random() - 0.5) * span
        const y = cy + (random() - 0.5) * span * 0.18
        const r = 18 + random() * 36
        const puff = ctx.createRadialGradient(x, y - r * 0.3, 2, x, y, r)
        puff.addColorStop(0, "rgba(255,255,255,0.75)")
        puff.addColorStop(0.6, "rgba(250,250,252,0.35)")
        puff.addColorStop(1, "rgba(255,255,255,0)")
        ctx.fillStyle = puff
        ctx.beginPath()
        ctx.ellipse(x, y, r * 1.6, r, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    const hills = (base: number, amp: number, color: string, seed: number) => {
      const r = rng(seed)
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.moveTo(0, h)
      for (let x = 0; x <= w; x += 16) {
        const y = base - Math.sin(x * 0.004 + seed) * amp - Math.sin(x * 0.011 + seed * 2) * amp * 0.4 - r() * 3
        ctx.lineTo(x, y)
      }
      ctx.lineTo(w, h)
      ctx.fill()
    }
    hills(h * 0.7, 26, "#a7bcc4", 1)
    hills(h * 0.74, 18, "#8fa8a8", 4)
  })
}

// Tree lines are drawn as silhouettes with a sunlit side and a hazy base, then
// layered at increasing distances behind the window.
// Paints a canopy as several lobes of small leaf dabs, each lobe darker
// underneath and lit from the upper left, so it reads as foliage rather than discs.
function leafMass(
  ctx: CanvasRenderingContext2D,
  random: () => number,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  palette: string[],
  dab: number,
  lobes = 6,
) {
  const centers = Array.from({ length: lobes }, (_, i) => {
    const a = (i / lobes) * Math.PI * 2 + random() * 0.6
    const d = i === 0 ? 0 : 0.45 + random() * 0.3
    return {
      x: cx + Math.cos(a) * rx * d,
      y: cy + Math.sin(a) * ry * d * 0.8,
      r: Math.min(rx, ry) * (0.42 + random() * 0.2),
    }
  }).sort((a, b) => b.y - a.y)
  for (const lobe of centers) {
    ctx.fillStyle = palette[0]
    ctx.beginPath()
    ctx.ellipse(lobe.x, lobe.y + lobe.r * 0.08, lobe.r * 0.92, lobe.r * 0.82, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  for (const lobe of centers) {
    const count = Math.round((lobe.r * lobe.r) / (dab * dab) * 1.4)
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2
      const d = Math.sqrt(random())
      const dx = Math.cos(a) * d
      const dy = Math.sin(a) * d
      const light = 0.55 - dx * 0.32 - dy * 0.42 + (random() - 0.5) * 0.35
      const tone = Math.max(0, Math.min(palette.length - 1, Math.floor(light * palette.length)))
      ctx.fillStyle = palette[tone]
      ctx.beginPath()
      ctx.ellipse(lobe.x + dx * lobe.r, lobe.y + dy * lobe.r * 0.9, dab * (0.6 + random() * 0.6), dab * (0.45 + random() * 0.4), random() * Math.PI, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function treeLine(seed: number, palette: { shade: string; body: string; light: string }, density: number, conifers: number) {
  const w = 2048
  const h = 512
  const texture = canvasTexture(w, h, (ctx) => {
    const random = rng(seed)
    const conifer = (x: number, base: number, height: number, width: number) => {
      const tiers = 7
      for (let t = 0; t < tiers; t += 1) {
        const top = base - height + (t / tiers) * height * 0.9
        const bottom = top + height * 0.32
        const half = width * (0.25 + (t / tiers) * 0.75) * 0.5
        ctx.fillStyle = palette.body
        ctx.beginPath()
        ctx.moveTo(x, top)
        ctx.lineTo(x + half, bottom)
        for (let s = 1; s < 5; s += 1) ctx.lineTo(x + half - (s / 5) * half * 2, bottom - (s % 2) * height * 0.025)
        ctx.lineTo(x - half, bottom)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = palette.light
        ctx.beginPath()
        ctx.moveTo(x, top)
        ctx.lineTo(x - half, bottom)
        ctx.lineTo(x - half * 0.35, bottom - height * 0.02)
        ctx.closePath()
        ctx.fill()
      }
    }
    const broadleaf = (x: number, base: number, height: number, width: number) => {
      ctx.fillStyle = palette.shade
      ctx.fillRect(x - width * 0.04, base - height * 0.45, width * 0.08, height * 0.45)
      leafMass(ctx, random, x, base - height * 0.6, width * 0.48, height * 0.36, [palette.shade, palette.body, palette.body, palette.light], Math.max(3, width * 0.035), 5)
    }
    const count = Math.round(w / density)
    const order = Array.from({ length: count }, (_, i) => i).sort(() => random() - 0.5)
    for (const i of order) {
      const x = (i + random() * 0.8) * density
      const height = h * (0.45 + random() * 0.45)
      const base = h - random() * h * 0.06
      if (random() < conifers) conifer(x, base, height, height * (0.34 + random() * 0.12))
      else broadleaf(x, base, height, height * (0.6 + random() * 0.3))
    }
    ctx.fillStyle = palette.shade
    ctx.fillRect(0, h - h * 0.08, w, h * 0.08)
  })
  texture.wrapS = RepeatWrapping
  return texture
}

function treeTexture(kind: "oak" | "birch" | "pine", seed: number) {
  const w = 512
  const h = 768
  return canvasTexture(w, h, (ctx) => {
    const random = rng(seed)
    const cx = w / 2
    if (kind === "pine") {
      ctx.fillStyle = "#3b2a1e"
      ctx.fillRect(cx - 10, h * 0.2, 20, h * 0.8)
      for (let t = 0; t < 14; t += 1) {
        const top = h * 0.04 + t * h * 0.058
        const half = 30 + t * 15
        for (let s = 0; s < 3; s += 1) {
          ctx.fillStyle = s === 0 ? "#173323" : s === 1 ? "#21452f" : "#3d6b44"
          const shift = s === 2 ? -half * 0.35 : 0
          ctx.beginPath()
          ctx.moveTo(cx + shift * 0.2, top)
          ctx.lineTo(cx + half * (s === 2 ? 0.2 : 1), top + 90)
          ctx.lineTo(cx - half * (s === 1 ? 0.9 : 1), top + 90)
          ctx.closePath()
          ctx.fill()
        }
      }
      return
    }
    const bark = kind === "birch" ? "#e6e0d4" : "#4a3626"
    ctx.strokeStyle = bark
    ctx.lineCap = "round"
    const branch = (x: number, y: number, angle: number, length: number, width: number, depth: number) => {
      const x2 = x + Math.cos(angle) * length
      const y2 = y - Math.sin(angle) * length
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + Math.cos(angle + 0.3) * length * 0.5, y - Math.sin(angle + 0.3) * length * 0.5, x2, y2)
      ctx.stroke()
      if (depth > 0) {
        branch(x2, y2, angle + 0.35 + random() * 0.3, length * 0.72, width * 0.62, depth - 1)
        branch(x2, y2, angle - 0.35 - random() * 0.3, length * 0.7, width * 0.62, depth - 1)
      }
    }
    branch(cx, h, Math.PI / 2, h * 0.3, kind === "birch" ? 22 : 40, 4)
    if (kind === "birch") {
      ctx.fillStyle = "#2b2a26"
      for (let i = 0; i < 18; i += 1) ctx.fillRect(cx - 9 + random() * 8, h * 0.72 + random() * h * 0.26, 6 + random() * 8, 2.5)
    }
    if (kind === "oak") {
      leafMass(ctx, random, cx, h * 0.34, w * 0.42, h * 0.27, ["#18301f", "#21402a", "#2f5634", "#456f41", "#6a9152"], 7, 7)
    } else {
      for (let i = 0; i < 5; i += 1) {
        const x = cx + (random() - 0.5) * w * 0.5
        const y = h * (0.22 + random() * 0.3)
        leafMass(ctx, random, x, y, w * 0.16, h * 0.1, ["#2e4a26", "#456632", "#5f8440", "#86a85c", "#b0c879"], 5, 3)
      }
    }
  })
}

function lawnTexture() {
  const size = 512
  return canvasTexture(size, size, (ctx) => {
    const random = rng(9)
    const grass = ctx.createLinearGradient(0, 0, 0, size)
    grass.addColorStop(0, "#7c9a58")
    grass.addColorStop(1, "#4d7038")
    ctx.fillStyle = grass
    ctx.fillRect(0, 0, size, size)
    for (let x = 0; x < size; x += 64) {
      ctx.fillStyle = (x / 64) % 2 === 0 ? "rgba(255,255,220,0.06)" : "rgba(0,30,0,0.05)"
      ctx.fillRect(x, 0, 64, size)
    }
    for (let i = 0; i < 9000; i += 1) {
      ctx.fillStyle = random() > 0.5 ? "rgba(210,230,150,0.12)" : "rgba(20,50,20,0.14)"
      ctx.fillRect(random() * size, random() * size, 1, 3)
    }
    ctx.fillStyle = "#cdbd98"
    ctx.beginPath()
    ctx.moveTo(size * 0.42, size)
    ctx.bezierCurveTo(size * 0.5, size * 0.7, size * 0.7, size * 0.45, size * 0.62, 0)
    ctx.lineTo(size * 0.66, 0)
    ctx.bezierCurveTo(size * 0.76, size * 0.45, size * 0.58, size * 0.7, size * 0.56, size)
    ctx.fill()
  })
}

function hedgeTexture() {
  const w = 1024
  const h = 128
  return canvasTexture(w, h, (ctx) => {
    const random = rng(17)
    for (let i = 0; i < 900; i += 1) {
      const x = random() * w
      const y = 24 + random() * (h - 24)
      ctx.fillStyle = ["#1d3a22", "#27492a", "#3a6234", "#5a8445"][Math.floor(random() * (y < 50 ? 4 : 3))]
      ctx.beginPath()
      ctx.arc(x, y, 6 + random() * 9, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = "#1d3a22"
    ctx.fillRect(0, 70, w, h - 70)
  })
}

export type PaintingKind = "valley" | "dusk" | "still" | "harbour" | "cloister"

export function paintingTexture(kind: PaintingKind, width: number, height: number) {
  return canvasTexture(width, height, (ctx) => {
    const random = rng(kind.length * 13 + width)
    const w = width
    const h = height
    const gradient = (stops: [number, string][], x0 = 0, y0 = 0, x1 = 0, y1 = h) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1)
      for (const [at, color] of stops) g.addColorStop(at, color)
      return g
    }
    const blob = (x: number, y: number, rx: number, ry: number, color: string) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
      ctx.fill()
    }
    if (kind === "valley") {
      ctx.fillStyle = gradient([
        [0, "#c9b48c"],
        [0.45, "#ead9b4"],
        [0.62, "#a6a37a"],
        [1, "#4c5a3a"],
      ])
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = "#8f9a86"
      ctx.beginPath()
      ctx.moveTo(0, h * 0.56)
      ctx.quadraticCurveTo(w * 0.3, h * 0.36, w * 0.55, h * 0.52)
      ctx.quadraticCurveTo(w * 0.8, h * 0.4, w, h * 0.5)
      ctx.lineTo(w, h)
      ctx.lineTo(0, h)
      ctx.fill()
      ctx.fillStyle = "#5d6a42"
      ctx.beginPath()
      ctx.moveTo(0, h * 0.68)
      ctx.quadraticCurveTo(w * 0.4, h * 0.56, w, h * 0.7)
      ctx.lineTo(w, h)
      ctx.lineTo(0, h)
      ctx.fill()
      ctx.strokeStyle = "#d9c9a0"
      ctx.lineWidth = h * 0.025
      ctx.beginPath()
      ctx.moveTo(w * 0.2, h)
      ctx.quadraticCurveTo(w * 0.45, h * 0.78, w * 0.62, h * 0.66)
      ctx.stroke()
      for (const [x, y, s] of [
        [0.12, 0.62, 1],
        [0.82, 0.6, 1.2],
        [0.7, 0.64, 0.7],
      ]) {
        ctx.fillStyle = "#3a2c1e"
        ctx.fillRect(w * x - 2, h * y, 4, h * 0.1 * s)
        blob(w * x, h * y, w * 0.06 * s, h * 0.09 * s, "#34452c")
        blob(w * x - w * 0.02 * s, h * (y - 0.03), w * 0.035 * s, h * 0.05 * s, "#5c6e3e")
      }
    } else if (kind === "dusk") {
      ctx.fillStyle = gradient([
        [0, "#2f3d58"],
        [0.4, "#7d6f6a"],
        [0.66, "#d0a878"],
        [0.72, "#3a3a2e"],
        [1, "#1e2a22"],
      ])
      ctx.fillRect(0, 0, w, h)
      blob(w * 0.6, h * 0.36, w * 0.07, w * 0.07, "rgba(250,236,200,0.9)")
      ctx.fillStyle = "#1c241d"
      for (let i = 0; i < 9; i += 1) {
        const x = (i / 8) * w
        const top = h * (0.38 + random() * 0.2)
        ctx.beginPath()
        ctx.moveTo(x - w * 0.06, h * 0.76)
        ctx.lineTo(x, top)
        ctx.lineTo(x + w * 0.06, h * 0.76)
        ctx.fill()
      }
      ctx.fillStyle = "rgba(208,168,120,0.35)"
      ctx.fillRect(0, h * 0.8, w, h * 0.03)
    } else if (kind === "still") {
      ctx.fillStyle = gradient(
        [
          [0, "#3d2e26"],
          [1, "#1d1612"],
        ],
        0,
        0,
        w,
        h,
      )
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = "#6a5040"
      ctx.fillRect(0, h * 0.66, w, h * 0.34)
      ctx.fillStyle = "#e7dcc4"
      ctx.beginPath()
      ctx.moveTo(w * 0.1, h * 0.66)
      ctx.lineTo(w * 0.5, h * 0.62)
      ctx.lineTo(w * 0.62, h * 0.9)
      ctx.lineTo(w * 0.04, h * 0.92)
      ctx.fill()
      blob(w * 0.38, h * 0.5, w * 0.08, h * 0.17, "#36483c")
      ctx.fillStyle = "#36483c"
      ctx.fillRect(w * 0.35, h * 0.24, w * 0.06, h * 0.14)
      blob(w * 0.36, h * 0.44, w * 0.025, h * 0.08, "rgba(220,230,210,0.35)")
      blob(w * 0.6, h * 0.66, w * 0.07, h * 0.08, "#9a2f2a")
      blob(w * 0.58, h * 0.63, w * 0.02, h * 0.025, "rgba(255,220,190,0.6)")
      blob(w * 0.72, h * 0.69, w * 0.05, h * 0.06, "#c58a3a")
      blob(w * 0.5, h * 0.72, w * 0.04, h * 0.045, "#5c6a2e")
    } else if (kind === "harbour") {
      ctx.fillStyle = gradient([
        [0, "#b9c4c6"],
        [0.5, "#e6dfcc"],
        [0.56, "#7d8f94"],
        [1, "#3d4e56"],
      ])
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = "#6a6a5c"
      ctx.fillRect(0, h * 0.5, w * 0.3, h * 0.06)
      for (let i = 0; i < 4; i += 1) {
        const x = w * (0.35 + i * 0.15)
        const y = h * (0.6 + (i % 2) * 0.08)
        ctx.fillStyle = "#3a2c22"
        ctx.beginPath()
        ctx.moveTo(x - w * 0.05, y)
        ctx.lineTo(x + w * 0.05, y)
        ctx.lineTo(x + w * 0.035, y + h * 0.03)
        ctx.lineTo(x - w * 0.035, y + h * 0.03)
        ctx.fill()
        ctx.fillStyle = "#efe6d0"
        ctx.beginPath()
        ctx.moveTo(x, y - h * 0.22)
        ctx.lineTo(x + w * 0.04, y - 2)
        ctx.lineTo(x, y - 2)
        ctx.fill()
      }
      ctx.strokeStyle = "rgba(240,235,220,0.3)"
      for (let i = 0; i < 40; i += 1) {
        const y = h * (0.6 + random() * 0.38)
        const x = random() * w
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + 10 + random() * 20, y)
        ctx.stroke()
      }
    } else {
      ctx.fillStyle = gradient([
        [0, "#d8c8ae"],
        [1, "#8a7460"],
      ])
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 3; i += 1) {
        const x0 = w * (0.12 + i * 0.27)
        const aw = w * 0.22
        ctx.fillStyle = "#3a2e28"
        ctx.beginPath()
        ctx.moveTo(x0, h * 0.92)
        ctx.lineTo(x0, h * 0.45)
        ctx.quadraticCurveTo(x0 + aw / 2, h * 0.2, x0 + aw, h * 0.45)
        ctx.lineTo(x0 + aw, h * 0.92)
        ctx.fill()
        ctx.fillStyle = "rgba(232,210,160,0.35)"
        ctx.fillRect(x0 + aw * 0.1, h * 0.7, aw * 0.8, h * 0.22)
      }
      ctx.fillStyle = "#b09c84"
      ctx.fillRect(0, h * 0.92, w, h * 0.08)
    }
    for (let i = 0; i < (w * h) / 40; i += 1) {
      ctx.fillStyle = random() > 0.5 ? "rgba(255,248,230,0.05)" : "rgba(20,12,4,0.06)"
      const x = random() * w
      const y = random() * h
      ctx.fillRect(x, y, 2 + random() * 4, 1.5)
    }
    const varnish = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75)
    varnish.addColorStop(0, "rgba(255,220,160,0.05)")
    varnish.addColorStop(1, "rgba(40,22,6,0.4)")
    ctx.fillStyle = varnish
    ctx.fillRect(0, 0, w, h)
  })
}

function globeTexture() {
  const w = 512
  const h = 256
  return canvasTexture(w, h, (ctx) => {
    const random = rng(31)
    ctx.fillStyle = "#c9b98e"
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = "#b69f6c"
    for (let c = 0; c < 7; c += 1) {
      const cx = random() * w
      const cy = h * (0.2 + random() * 0.6)
      for (let i = 0; i < 14; i += 1) {
        ctx.beginPath()
        ctx.ellipse(cx + (random() - 0.5) * 80, cy + (random() - 0.5) * 50, 12 + random() * 26, 8 + random() * 18, random() * 3, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.strokeStyle = "rgba(90,60,30,0.35)"
    ctx.lineWidth = 1
    for (let x = 0; x <= w; x += w / 12) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, h)
      ctx.stroke()
    }
    for (let y = 0; y <= h; y += h / 6) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }
  })
}

export type Kit = ReturnType<typeof makeKit>

function makeKit(gl: WebGLRenderer) {
  const pmrem = new PMREMGenerator(gl)
  const envMap: Texture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  pmrem.dispose()
  const walnutMap = getTextures().walnut
  const parquet = parquetTexture()
  const wall = wallTexture()
  for (const texture of [parquet, wall]) {
    texture.wrapS = RepeatWrapping
    texture.wrapT = RepeatWrapping
  }
  const wood = (color: string, roughness: number, clearcoat: number) =>
    new MeshPhysicalMaterial({
      map: walnutMap,
      color,
      roughness,
      clearcoat,
      clearcoatRoughness: 0.32,
      envMap,
      envMapIntensity: 0.4,
    })
  const brass = (color: string, roughness: number) =>
    new MeshStandardMaterial({ color, metalness: 0.92, roughness, envMap, envMapIntensity: 1.15 })
  const leather = (color: string) =>
    new MeshPhysicalMaterial({
      color,
      roughness: 0.5,
      clearcoat: 0.4,
      clearcoatRoughness: 0.42,
      envMap,
      envMapIntensity: 0.45,
    })
  return {
    envMap,
    walnut: wood("#c9a283", 0.4, 0.5),
    walnutDark: wood("#8f6a52", 0.48, 0.35),
    walnutLight: wood("#e8c39c", 0.42, 0.4),
    desk: wood("#b88c6a", 0.32, 0.55),
    brass: brass("#d8b066", 0.24),
    brassAged: brass("#b48e50", 0.36),
    gilt: new MeshStandardMaterial({ color: "#c9a457", metalness: 0.78, roughness: 0.34, envMap, envMapIntensity: 1 }),
    iron: new MeshStandardMaterial({ color: "#1d1916", metalness: 0.6, roughness: 0.4, envMap, envMapIntensity: 0.7 }),
    leather: leather("#4c1418"),
    leatherActive: leather("#6c2026"),
    leatherDark: leather("#3a1a14"),
    button: new MeshStandardMaterial({ color: "#2c0c0e", roughness: 0.45 }),
    inlay: new MeshStandardMaterial({ map: inlayTexture(), roughness: 0.62, envMap, envMapIntensity: 0.25 }),
    wall: new MeshStandardMaterial({ map: wall, roughness: 0.9, envMap, envMapIntensity: 0.15 }),
    ceiling: new MeshStandardMaterial({ color: "#ece3d2", roughness: 0.95 }),
    floor: new MeshPhysicalMaterial({
      map: parquet,
      roughness: 0.42,
      clearcoat: 0.45,
      clearcoatRoughness: 0.3,
      envMap,
      envMapIntensity: 0.3,
    }),
    parquet,
    rug: new MeshStandardMaterial({ map: rugTexture(), roughness: 1 }),
    marble: new MeshStandardMaterial({ color: "#c9c0b1", roughness: 0.28, envMap, envMapIntensity: 0.55 }),
    glass: new MeshStandardMaterial({
      color: "#e8f1f6",
      transparent: true,
      opacity: 0.1,
      roughness: 0.04,
      envMap,
      envMapIntensity: 0.9,
      depthWrite: false,
    }),
    velvet: new MeshPhysicalMaterial({
      color: "#5c1a24",
      roughness: 0.86,
      sheen: 1,
      sheenColor: "#c46a76",
      sheenRoughness: 0.45,
      side: DoubleSide,
    }),
    voidDark: new MeshStandardMaterial({ color: "#120b07", roughness: 1 }),
    paper: new MeshStandardMaterial({ color: "#f1e9d8", roughness: 0.9 }),
    shade: new MeshStandardMaterial({
      color: "#fff3dc",
      emissive: "#ffc985",
      emissiveIntensity: 1.1,
      roughness: 0.6,
      transparent: true,
      opacity: 0.94,
      side: DoubleSide,
    }),
    greenGlass: new MeshPhysicalMaterial({
      color: "#1e5a3c",
      emissive: "#0d3a22",
      emissiveIntensity: 0.35,
      roughness: 0.12,
      clearcoat: 1,
      envMap,
      envMapIntensity: 1,
      side: DoubleSide,
    }),
    ceramic: new MeshPhysicalMaterial({ color: "#3e5866", roughness: 0.28, clearcoat: 0.8, envMap, envMapIntensity: 0.6 }),
    pot: new MeshStandardMaterial({ color: "#45281f", roughness: 0.72, envMap, envMapIntensity: 0.25 }),
    soil: new MeshStandardMaterial({ color: "#3a2c1f", roughness: 1 }),
    moss: new MeshStandardMaterial({ color: "#33492a", roughness: 1 }),
    bark: new MeshStandardMaterial({ color: "#5d4433", roughness: 0.92 }),
    foliage: new MeshStandardMaterial({ roughness: 0.85 }),
    book: new MeshStandardMaterial({ roughness: 0.62, envMap, envMapIntensity: 0.2 }),
    globe: new MeshStandardMaterial({ map: globeTexture(), roughness: 0.4, envMap, envMapIntensity: 0.5 }),
    hit: new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
    outside: {
      sky: new MeshBasicMaterial({ map: skyTexture() }),
      far: new MeshBasicMaterial({
        map: treeLine(7, { shade: "#5f7d7a", body: "#6d8b86", light: "#86a39a" }, 22, 0.75),
        alphaTest: 0.5,
      }),
      mid: new MeshBasicMaterial({
        map: treeLine(19, { shade: "#24412e", body: "#355c3c", light: "#6b9358" }, 34, 0.45),
        alphaTest: 0.5,
      }),
      lawn: new MeshBasicMaterial({ map: lawnTexture() }),
      hedge: new MeshBasicMaterial({ map: hedgeTexture(), alphaTest: 0.5 }),
      oak: new MeshBasicMaterial({ map: treeTexture("oak", 2), alphaTest: 0.5 }),
      birch: new MeshBasicMaterial({ map: treeTexture("birch", 8), alphaTest: 0.5 }),
      pine: new MeshBasicMaterial({ map: treeTexture("pine", 4), alphaTest: 0.5 }),
    },
  }
}

let kit: Kit | null = null

export function getKit(gl: WebGLRenderer) {
  if (!kit) kit = makeKit(gl)
  return kit
}
