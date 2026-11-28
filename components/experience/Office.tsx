"use client"

import { Suspense, useMemo, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { Text } from "@react-three/drei"
import {
  CanvasTexture,
  DoubleSide,
  Object3D,
  RepeatWrapping,
  SRGBColorSpace,
  type Group,
  type SpotLight,
} from "three"
import { setCursor } from "@/lib/cursor"
import {
  OFFICE,
  OFFICE_CHAIRS,
  OFFICE_DOOR,
  OFFICE_ORIGIN,
  SERIF_FONT,
  inOffice,
  type Phase,
} from "@/lib/scene"
import { getTextures } from "@/lib/textures"

const HX = OFFICE.width / 2
const HZ = OFFICE.depth / 2
const H = OFFICE.height
const WALL = 0.12

const WINDOW = { x0: -1.85, x1: 1.2, y0: 0.98, y1: 2.52 }
const ENTRY = { z: 1.15, width: 1.1, height: 2.3 }

function useWalnut(repeatX: number, repeatY: number) {
  return useMemo(() => {
    const map = getTextures().walnut.clone()
    map.wrapS = RepeatWrapping
    map.wrapT = RepeatWrapping
    map.repeat.set(repeatX, repeatY)
    map.anisotropy = 8
    return map
  }, [repeatX, repeatY])
}

function forestBeyond() {
  const canvas = document.createElement("canvas")
  canvas.width = 960
  canvas.height = 560
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas indisponible")
  const sky = ctx.createLinearGradient(0, 0, 0, 560)
  sky.addColorStop(0, "#7eb6e0")
  sky.addColorStop(0.28, "#c5dff3")
  sky.addColorStop(0.48, "#e7f2ea")
  sky.addColorStop(0.62, "#b7c9a4")
  sky.addColorStop(1, "#1c3324")
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 960, 560)
  ctx.fillStyle = "rgba(255,255,255,0.55)"
  for (const [x, y, rx, ry] of [
    [140, 70, 70, 22],
    [210, 84, 46, 16],
    [620, 58, 80, 24],
    [710, 78, 40, 14],
  ] as const) {
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  const layers: { y: number; h: number; color: string; count: number; sway: number }[] = [
    { y: 250, h: 70, color: "#8eab98", count: 18, sway: 0.4 },
    { y: 290, h: 110, color: "#5d8668", count: 16, sway: 0.7 },
    { y: 340, h: 150, color: "#3d684c", count: 14, sway: 1 },
    { y: 400, h: 190, color: "#234833", count: 11, sway: 1.3 },
  ]
  layers.forEach((layer, index) => {
    ctx.fillStyle = layer.color
    for (let i = 0; i < layer.count; i += 1) {
      const x = ((i + 0.35) / layer.count) * 1040 - 40 + (index % 2) * 18
      const crown = layer.h * (0.72 + ((i * 5 + index * 3) % 5) * 0.06)
      ctx.beginPath()
      ctx.moveTo(x, layer.y + 20)
      ctx.lineTo(x + 28 * layer.sway, layer.y - crown)
      ctx.lineTo(x + 56 * layer.sway, layer.y + 24)
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(x + 28 * layer.sway, layer.y - crown * 0.35, 26 * layer.sway, crown * 0.42, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  })
  ctx.fillStyle = "#1a2c20"
  ctx.fillRect(0, 470, 960, 90)
  ctx.fillStyle = "#2a4030"
  for (let i = 0; i < 9; i += 1) {
    const x = 40 + i * 104
    ctx.fillRect(x, 430, 10, 130)
    ctx.beginPath()
    ctx.arc(x + 5, 400, 34 + (i % 3) * 8, 0, Math.PI * 2)
    ctx.arc(x + 28, 424, 22, 0, Math.PI * 2)
    ctx.fill()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

function paintStudy(width: number, height: number, kind: "park" | "dusk" | "still" | "arch") {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas indisponible")
    ctx.fillStyle = "#c4b49a"
    ctx.fillRect(0, 0, width, height)
    if (kind === "park") {
      const sky = ctx.createLinearGradient(0, 0, 0, height)
      sky.addColorStop(0, "#d7c4a4")
      sky.addColorStop(0.42, "#efe2cc")
      sky.addColorStop(0.7, "#7f9468")
      sky.addColorStop(1, "#3e5344")
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, width, height)
      ctx.fillStyle = "#4d6248"
      ctx.beginPath()
      ctx.moveTo(0, height * 0.62)
      ctx.lineTo(width * 0.28, height * 0.38)
      ctx.lineTo(width * 0.46, height * 0.56)
      ctx.lineTo(0, height * 0.78)
      ctx.fill()
      ctx.fillStyle = "#2f4638"
      ctx.beginPath()
      ctx.moveTo(width * 0.4, height * 0.7)
      ctx.lineTo(width * 0.72, height * 0.32)
      ctx.lineTo(width, height * 0.62)
      ctx.lineTo(width, height)
      ctx.lineTo(width * 0.35, height)
      ctx.fill()
      ctx.fillStyle = "#cbb892"
      ctx.fillRect(0, height * 0.74, width, height * 0.26)
      ctx.fillStyle = "#2a3b30"
      ctx.beginPath()
      ctx.ellipse(width * 0.22, height * 0.68, width * 0.08, height * 0.16, 0, 0, Math.PI * 2)
      ctx.ellipse(width * 0.78, height * 0.64, width * 0.1, height * 0.18, 0, 0, Math.PI * 2)
      ctx.fill()
    } else if (kind === "dusk") {
      const sky = ctx.createLinearGradient(0, 0, 0, height)
      sky.addColorStop(0, "#3c4c66")
      sky.addColorStop(0.38, "#8a7d72")
      sky.addColorStop(0.7, "#c4a882")
      sky.addColorStop(1, "#2a3a32")
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, width, height)
      ctx.fillStyle = "#f3ead7"
      ctx.beginPath()
      ctx.arc(width * 0.62, height * 0.28, width * 0.08, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#1c2a22"
      ctx.fillRect(0, height * 0.74, width, height * 0.26)
      for (const x of [0.16, 0.32, 0.48, 0.66, 0.84]) {
        ctx.beginPath()
        ctx.moveTo(width * x, height * 0.8)
        ctx.lineTo(width * (x + 0.045), height * 0.4)
        ctx.lineTo(width * (x + 0.1), height * 0.8)
        ctx.fill()
      }
    } else if (kind === "still") {
      ctx.fillStyle = "#6a5344"
      ctx.fillRect(0, 0, width, height)
      ctx.fillStyle = "#8b6e56"
      ctx.fillRect(0, height * 0.6, width, height * 0.4)
      ctx.fillStyle = "#c4a07a"
      ctx.beginPath()
      ctx.ellipse(width * 0.42, height * 0.58, width * 0.16, height * 0.05, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#1e4a3c"
      ctx.fillRect(width * 0.36, height * 0.32, width * 0.12, height * 0.26)
      ctx.beginPath()
      ctx.ellipse(width * 0.42, height * 0.32, width * 0.09, height * 0.04, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#8d3040"
      ctx.beginPath()
      ctx.arc(width * 0.66, height * 0.54, width * 0.045, 0, Math.PI * 2)
      ctx.arc(width * 0.74, height * 0.56, width * 0.035, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#e0c27a"
      ctx.beginPath()
      ctx.arc(width * 0.7, height * 0.48, width * 0.03, 0, Math.PI * 2)
      ctx.fill()
    } else {
      const stone = ctx.createLinearGradient(0, 0, 0, height)
      stone.addColorStop(0, "#d2c3ae")
      stone.addColorStop(1, "#8a7562")
      ctx.fillStyle = stone
      ctx.fillRect(0, 0, width, height)
      ctx.fillStyle = "#3a2e28"
    ctx.beginPath()
    ctx.moveTo(width * 0.18, height)
    ctx.lineTo(width * 0.18, height * 0.42)
    ctx.quadraticCurveTo(width * 0.5, height * 0.08, width * 0.82, height * 0.42)
    ctx.lineTo(width * 0.82, height)
    ctx.fill()
    ctx.fillStyle = "#8d7b68"
    ctx.fillRect(width * 0.12, height * 0.4, width * 0.08, height * 0.6)
    ctx.fillRect(width * 0.8, height * 0.4, width * 0.08, height * 0.6)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

export function OfficeDoor({
  phase,
  amountRef,
  onOpen,
}: {
  phase: Phase
  amountRef: { current: number }
  onOpen: () => void
}) {
  const leaf = useRef<Group>(null)
  const walnut = useWalnut(1, 2)
  const { x, z, width, height } = OFFICE_DOOR
  const z1 = z + width / 2
  const enabled = phase === "inside"
  const open = (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
    if (enabled) onOpen()
  }
  const hover = (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
    if (enabled) setCursor("pointer")
  }

  useFrame(() => {
    if (leaf.current) leaf.current.rotation.y = -(0.36 + amountRef.current * 0.92)
  })

  return (
    <group>
      <Recess />
      <group ref={leaf} position={[x + 0.045, height / 2, z1 - 0.02]}>
        <group position={[0, 0, -width / 2 + 0.02]} onClick={open} onPointerOver={hover} onPointerOut={() => setCursor("auto")}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.07, height - 0.06, width - 0.08]} />
            <meshPhysicalMaterial map={walnut} color="#c4a07a" roughness={0.42} clearcoat={0.35} clearcoatRoughness={0.38} />
          </mesh>
          {[
            [0.42, 0.62],
            [-0.08, 0.72],
            [-0.72, 0.48],
          ].map(([py, ph]) => (
            <mesh key={py} position={[0.04, py, 0]}>
              <boxGeometry args={[0.012, ph, width - 0.28]} />
              <meshPhysicalMaterial map={walnut} color="#8d6244" roughness={0.5} clearcoat={0.2} clearcoatRoughness={0.45} />
            </mesh>
          ))}
          <mesh position={[0.05, -0.08, -width / 2 + 0.16]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.016, 0.016, 0.16, 12]} />
            <meshStandardMaterial color="#c6a15a" metalness={0.78} roughness={0.26} />
          </mesh>
          <mesh position={[0.05, -0.08, -width / 2 + 0.16]}>
            <cylinderGeometry args={[0.04, 0.04, 0.02, 16]} />
            <meshStandardMaterial color="#c6a15a" metalness={0.78} roughness={0.26} />
          </mesh>
          <mesh position={[0.042, 0.55, 0.02]}>
            <boxGeometry args={[0.01, 0.22, 0.46]} />
            <meshStandardMaterial color="#c6a15a" metalness={0.72} roughness={0.32} />
          </mesh>
          <Suspense fallback={null}>
            <Text
              font={SERIF_FONT}
              position={[0.05, 0.62, 0.02]}
              fontSize={0.055}
              letterSpacing={0.14}
              color="#3a2718"
              anchorX="center"
              anchorY="middle"
            >
              CAMILIA
            </Text>
            <Text
              font={SERIF_FONT}
              position={[0.05, 0.5, 0.02]}
              fontSize={0.032}
              letterSpacing={0.22}
              color="#3a2718"
              anchorX="center"
              anchorY="middle"
            >
              BUREAU
            </Text>
          </Suspense>
        </group>
      </group>

      {[z - width / 2 - 0.04, z1 + 0.04].map((jz) => (
        <mesh key={jz} position={[x + 0.1, (height + 0.08) / 2, jz]} castShadow>
          <boxGeometry args={[0.22, height + 0.08, 0.1]} />
          <meshPhysicalMaterial map={walnut} color="#7a5134" roughness={0.48} clearcoat={0.22} clearcoatRoughness={0.4} />
        </mesh>
      ))}
      <mesh position={[x + 0.1, height + 0.08, z]} castShadow>
        <boxGeometry args={[0.22, 0.12, width + 0.28]} />
        <meshPhysicalMaterial map={walnut} color="#7a5134" roughness={0.48} clearcoat={0.22} clearcoatRoughness={0.4} />
      </mesh>
      <mesh position={[x + 0.08, height + 0.28, z]}>
        <boxGeometry args={[0.06, 0.36, width - 0.08]} />
        <meshStandardMaterial color="#e7c48a" emissive="#d9a15a" emissiveIntensity={0.55} roughness={0.18} />
      </mesh>
      <mesh position={[x + 0.11, height + 0.28, z]}>
        <boxGeometry args={[0.03, 0.04, width + 0.04]} />
        <meshPhysicalMaterial map={walnut} color="#6b4428" roughness={0.5} />
      </mesh>
      <mesh position={[x + 0.16, 0.02, z]} receiveShadow>
        <boxGeometry args={[0.36, 0.04, width + 0.2]} />
        <meshPhysicalMaterial map={walnut} color="#8a5e3c" roughness={0.55} />
      </mesh>

      <mesh
        position={[x + 0.42, height / 2, z]}
        onClick={open}
        onPointerOver={hover}
        onPointerOut={() => setCursor("auto")}
      >
        <boxGeometry args={[0.85, height + 0.2, width + 0.45]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>

      <group position={[x + 0.16, 1.9, z1 + 0.38]}>
        <mesh>
          <boxGeometry args={[0.08, 0.16, 0.1]} />
          <meshStandardMaterial color="#c6a15a" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0.04, -0.02, 0]}>
          <sphereGeometry args={[0.06, 16, 12]} />
          <meshStandardMaterial color="#ffe1b0" emissive="#ffc98a" emissiveIntensity={0.8} />
        </mesh>
        <pointLight position={[0.12, -0.04, 0]} intensity={2.6} distance={4.2} decay={2} color="#ffc48a" />
      </group>
    </group>
  )
}

function Recess() {
  const walnut = useWalnut(1, 1)
  const { x, z, width, height } = OFFICE_DOOR
  const depth = 0.7
  const back = x - WALL - depth
  return (
    <group>
      <mesh position={[(x - WALL + back) / 2, height / 2, z]}>
        <boxGeometry args={[depth, height - 0.02, width - 0.04]} />
        <meshPhysicalMaterial map={walnut} color="#24160e" roughness={0.7} side={DoubleSide} />
      </mesh>
      <pointLight position={[back + 0.25, height - 0.35, z]} intensity={0.45} distance={1.8} decay={2} color="#ffd7aa" />
    </group>
  )
}

export function Office({
  phase,
  seatId,
  onLeave,
  onSit,
}: {
  phase: Phase
  seatId: string | null
  onLeave: () => void
  onSit: (id: string) => void
}) {
  const lit = inOffice(phase)
  const seated = phase === "office" || phase === "officeSit"
  return (
    <group position={OFFICE_ORIGIN} visible={lit}>
      <Shell />
      <Window />
      <Entry onLeave={onLeave} enabled={phase === "office"} />
      <Rug />
      <Desk />
      <Chair />
      {OFFICE_CHAIRS.map((chair) => (
        <VisitorChair
          key={chair.id}
          chair={chair}
          enabled={seated}
          active={seatId === chair.id}
          onSit={onSit}
        />
      ))}
      <Bookcase />
      <Paintings />
      <Clock />
      <OfficeLights lit={lit} />
    </group>
  )
}

function Shell() {
  const walnut = useWalnut(2.2, 2.2)
  const floor = useWalnut(3.2, 3.2)
  const winH = WINDOW.y1 - WINDOW.y0
  const doorZ0 = ENTRY.z - ENTRY.width / 2
  const doorZ1 = ENTRY.z + ENTRY.width / 2
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} receiveShadow>
        <planeGeometry args={[OFFICE.width, OFFICE.depth]} />
        <meshPhysicalMaterial map={floor} color="#a07850" roughness={0.62} clearcoat={0.18} clearcoatRoughness={0.45} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, H, 0]}>
        <planeGeometry args={[OFFICE.width, OFFICE.depth]} />
        <meshStandardMaterial color="#2a211c" roughness={0.92} />
      </mesh>

      <WoodBox position={[0, WINDOW.y0 / 2, -HZ - WALL / 2]} size={[OFFICE.width + WALL * 2, WINDOW.y0, WALL]} map={walnut} />
      <WoodBox position={[0, (WINDOW.y1 + H) / 2, -HZ - WALL / 2]} size={[OFFICE.width + WALL * 2, H - WINDOW.y1, WALL]} map={walnut} />
      <WoodBox
        position={[( -HX + WINDOW.x0) / 2, (WINDOW.y0 + WINDOW.y1) / 2, -HZ - WALL / 2]}
        size={[WINDOW.x0 + HX, winH, WALL]}
        map={walnut}
      />
      <WoodBox
        position={[(WINDOW.x1 + HX) / 2, (WINDOW.y0 + WINDOW.y1) / 2, -HZ - WALL / 2]}
        size={[HX - WINDOW.x1, winH, WALL]}
        map={walnut}
      />

      <WoodBox position={[HX + WALL / 2, H / 2, 0]} size={[WALL, H, OFFICE.depth]} map={walnut} />
      <WoodBox position={[0, H / 2, HZ + WALL / 2]} size={[OFFICE.width + WALL * 2, H, WALL]} map={walnut} />

      <WoodBox position={[-HX - WALL / 2, H / 2, (-HZ + doorZ0) / 2]} size={[WALL, H, doorZ0 + HZ]} map={walnut} />
      <WoodBox position={[-HX - WALL / 2, H / 2, (doorZ1 + HZ) / 2]} size={[WALL, H, HZ - doorZ1]} map={walnut} />
      <WoodBox
        position={[-HX - WALL / 2, (ENTRY.height + H) / 2, ENTRY.z]}
        size={[WALL, H - ENTRY.height, ENTRY.width]}
        map={walnut}
      />

      <PanelGrid width={OFFICE.depth} height={H} position={[HX - 0.02, H / 2, 0]} rotation={[0, -Math.PI / 2, 0]} />
      <PanelGrid width={OFFICE.width} height={H} position={[0, H / 2, HZ - 0.02]} rotation={[0, Math.PI, 0]} />
      <PanelGrid width={HZ + doorZ0} height={H} position={[-HX + 0.02, H / 2, (-HZ + doorZ0) / 2]} rotation={[0, Math.PI / 2, 0]} />
      <PanelGrid width={HZ - doorZ1} height={H} position={[-HX + 0.02, H / 2, (doorZ1 + HZ) / 2]} rotation={[0, Math.PI / 2, 0]} />
      <PanelGrid
        width={ENTRY.width + 0.08}
        height={H - ENTRY.height}
        position={[-HX + 0.02, (ENTRY.height + H) / 2, ENTRY.z]}
        rotation={[0, Math.PI / 2, 0]}
      />
      <PanelGrid width={OFFICE.width} height={WINDOW.y0} position={[0, WINDOW.y0 / 2, -HZ + 0.02]} />
      <PanelGrid width={HX + WINDOW.x0} height={winH} position={[(-HX + WINDOW.x0) / 2, (WINDOW.y0 + WINDOW.y1) / 2, -HZ + 0.02]} />
      <PanelGrid width={HX - WINDOW.x1} height={winH} position={[(WINDOW.x1 + HX) / 2, (WINDOW.y0 + WINDOW.y1) / 2, -HZ + 0.02]} />

      <Trim map={walnut} />
    </group>
  )
}

function WoodBox({
  position,
  size,
  map,
  color = "#b08968",
}: {
  position: [number, number, number]
  size: [number, number, number]
  map: ReturnType<typeof useWalnut>
  color?: string
}) {
  return (
    <mesh position={position} receiveShadow>
      <boxGeometry args={size} />
      <meshPhysicalMaterial map={map} color={color} roughness={0.58} clearcoat={0.12} clearcoatRoughness={0.5} />
    </mesh>
  )
}

function PanelGrid({
  width,
  height,
  position,
  rotation = [0, 0, 0],
}: {
  width: number
  height: number
  position: [number, number, number]
  rotation?: [number, number, number]
}) {
  const walnut = useWalnut(1, 1)
  if (width < 0.2 || height < 0.25) return null
  const cols = Math.max(1, Math.round(width / 0.86))
  const mid = height > 1.4 ? height * 0.08 : 0
  const rails = [height / 2 - 0.04, -height / 2 + 0.05]
  if (mid) rails.push(mid)
  return (
    <group position={position} rotation={rotation}>
      {rails.map((y) => (
        <mesh key={y} position={[0, y, 0.02]}>
          <boxGeometry args={[width - 0.04, 0.045, 0.03]} />
          <meshPhysicalMaterial map={walnut} color="#e4c7a4" roughness={0.42} clearcoat={0.28} clearcoatRoughness={0.35} />
        </mesh>
      ))}
      {Array.from({ length: cols + 1 }, (_, i) => {
        const x = -width / 2 + (i * width) / cols
        return (
          <mesh key={i} position={[x, 0, 0.02]}>
            <boxGeometry args={[0.04, height - 0.02, 0.03]} />
            <meshPhysicalMaterial map={walnut} color="#e4c7a4" roughness={0.42} clearcoat={0.28} clearcoatRoughness={0.35} />
          </mesh>
        )
      })}
    </group>
  )
}

function Trim({ map }: { map: ReturnType<typeof useWalnut> }) {
  const pieces: [number, number, number, number, number, number][] = [
    [0, 0.06, -HZ + 0.03, OFFICE.width, 0.12, 0.05],
    [0, 0.06, HZ - 0.03, OFFICE.width, 0.12, 0.05],
    [-HX + 0.03, 0.06, 0, 0.05, 0.12, OFFICE.depth],
    [HX - 0.03, 0.06, 0, 0.05, 0.12, OFFICE.depth],
    [0, H - 0.05, -HZ + 0.04, OFFICE.width, 0.08, 0.08],
    [0, H - 0.05, HZ - 0.04, OFFICE.width, 0.08, 0.08],
    [-HX + 0.04, H - 0.05, 0, 0.08, 0.08, OFFICE.depth],
    [HX - 0.04, H - 0.05, 0, 0.08, 0.08, OFFICE.depth],
  ]
  return (
    <group>
      {pieces.map((box, i) => (
        <mesh key={i} position={[box[0], box[1], box[2]]} castShadow>
          <boxGeometry args={[box[3], box[4], box[5]]} />
          <meshPhysicalMaterial map={map} color="#8a5a38" roughness={0.5} clearcoat={0.15} clearcoatRoughness={0.45} />
        </mesh>
      ))}
    </group>
  )
}

function Window() {
  const walnut = useWalnut(1, 1)
  const sky = useMemo(() => forestBeyond(), [])
  const cx = (WINDOW.x0 + WINDOW.x1) / 2
  const cy = (WINDOW.y0 + WINDOW.y1) / 2
  const w = WINDOW.x1 - WINDOW.x0
  const h = WINDOW.y1 - WINDOW.y0
  const z = -HZ
  const trees: { x: number; z: number; s: number; color: string }[] = [
    { x: cx - 1.15, z: 0.55, s: 1.15, color: "#1a3324" },
    { x: cx + 1.05, z: 0.7, s: 1.05, color: "#163026" },
    { x: cx - 0.35, z: 1.35, s: 0.92, color: "#234433" },
    { x: cx + 0.55, z: 1.55, s: 0.8, color: "#2a4a38" },
    { x: cx - 0.9, z: 2.15, s: 0.7, color: "#3d6450" },
    { x: cx + 0.15, z: 2.35, s: 0.62, color: "#4a7360" },
    { x: cx + 1.15, z: 2.05, s: 0.66, color: "#355846" },
    { x: cx - 0.1, z: 2.9, s: 0.5, color: "#6d8f7c" },
  ]
  return (
    <group>
      <mesh position={[cx, cy + 0.35, z - 3.35]}>
        <planeGeometry args={[w * 1.7, h * 2.6]} />
        <meshBasicMaterial map={sky} toneMapped={false} />
      </mesh>
      <mesh position={[cx, 0.02, z - 1.7]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w * 1.5, 5.2]} />
        <meshStandardMaterial color="#1c3326" roughness={1} />
      </mesh>
      {trees.map((tree) => (
        <group key={`${tree.x}-${tree.z}`} position={[tree.x, 0, z - tree.z]} scale={tree.s}>
          <mesh position={[0, 0.85, 0]}>
            <cylinderGeometry args={[0.07, 0.11, 1.7, 7]} />
            <meshStandardMaterial color="#3a2a1c" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.85, 0]}>
            <sphereGeometry args={[0.52, 10, 8]} />
            <meshStandardMaterial color={tree.color} roughness={0.92} />
          </mesh>
          <mesh position={[0.28, 1.62, 0.08]}>
            <sphereGeometry args={[0.34, 8, 7]} />
            <meshStandardMaterial color={tree.color} roughness={0.92} />
          </mesh>
          <mesh position={[-0.22, 1.55, -0.06]}>
            <sphereGeometry args={[0.3, 8, 7]} />
            <meshStandardMaterial color={tree.color} roughness={0.92} />
          </mesh>
        </group>
      ))}
      <mesh position={[cx, cy, z - 0.02]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#e7f2fb" transparent opacity={0.16} roughness={0.04} side={DoubleSide} />
      </mesh>
      <mesh position={[cx, cy, z + 0.02]}>
        <boxGeometry args={[0.045, h, 0.05]} />
          <meshPhysicalMaterial map={walnut} color="#6b4428" roughness={0.48} />
      </mesh>
      <mesh position={[cx, cy + 0.08, z + 0.02]}>
        <boxGeometry args={[w, 0.045, 0.05]} />
          <meshPhysicalMaterial map={walnut} color="#6b4428" roughness={0.48} />
      </mesh>
      {[
        [cx, WINDOW.y0 - 0.04, z + 0.08, w + 0.28, 0.1, 0.22],
        [cx, WINDOW.y1 + 0.05, z + 0.05, w + 0.22, 0.1, 0.12],
        [WINDOW.x0 - 0.05, cy, z + 0.05, 0.1, h + 0.16, 0.12],
        [WINDOW.x1 + 0.05, cy, z + 0.05, 0.1, h + 0.16, 0.12],
      ].map((box, i) => (
        <mesh key={i} position={[box[0], box[1], box[2]]} castShadow>
          <boxGeometry args={[box[3], box[4], box[5]]} />
          <meshPhysicalMaterial map={walnut} color="#7a5134" roughness={0.46} clearcoat={0.2} clearcoatRoughness={0.4} />
        </mesh>
      ))}
      <mesh position={[cx, 0.04, z + 1.15]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.4, 2.6]} />
        <meshStandardMaterial color="#ffe0b8" emissive="#ffd2a2" emissiveIntensity={0.4} transparent opacity={0.22} />
      </mesh>
    </group>
  )
}

function Entry({ onLeave, enabled }: { onLeave: () => void; enabled: boolean }) {
  const walnut = useWalnut(1, 1.4)
  const z0 = ENTRY.z - ENTRY.width / 2
  const open = (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
    if (enabled) onLeave()
  }
  return (
    <group position={[-HX + 0.04, ENTRY.height / 2, ENTRY.z]}>
      <mesh
        castShadow
        onClick={open}
        onPointerOver={(event) => {
          event.stopPropagation()
          if (enabled) setCursor("pointer")
        }}
        onPointerOut={() => setCursor("auto")}
      >
        <boxGeometry args={[0.06, ENTRY.height - 0.04, ENTRY.width - 0.06]} />
        <meshPhysicalMaterial map={walnut} color="#c4a07a" roughness={0.44} clearcoat={0.3} clearcoatRoughness={0.4} />
      </mesh>
      <mesh
        position={[0.08, 0, 0]}
        onClick={open}
        onPointerOver={(event) => {
          event.stopPropagation()
          if (enabled) setCursor("pointer")
        }}
        onPointerOut={() => setCursor("auto")}
      >
        <boxGeometry args={[0.28, ENTRY.height + 0.2, ENTRY.width + 0.24]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
      <Suspense fallback={null}>
        <Text
          font={SERIF_FONT}
          position={[0.045, 0.42, 0]}
          rotation={[0, Math.PI / 2, 0]}
          fontSize={0.045}
          letterSpacing={0.18}
          color="#3a2718"
          anchorX="center"
          anchorY="middle"
        >
          HALL
        </Text>
      </Suspense>
      <mesh position={[0.04, -0.05, ENTRY.width / 2 - 0.12]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 0.14, 10]} />
        <meshStandardMaterial color="#c6a15a" metalness={0.78} roughness={0.26} />
      </mesh>
      {[z0 - ENTRY.z, ENTRY.z + ENTRY.width / 2 - ENTRY.z].map((jz) => (
        <mesh key={jz} position={[-0.02, 0.02, jz]}>
          <boxGeometry args={[0.08, ENTRY.height + 0.06, 0.07]} />
          <meshPhysicalMaterial map={walnut} color="#7a5134" roughness={0.5} />
        </mesh>
      ))}
    </group>
  )
}

function Rug() {
  return (
    <group position={[0.04, 0.012, -0.18]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3.7, 3.55]} />
        <meshStandardMaterial color="#5c2430" roughness={0.95} />
      </mesh>
      {[
        [0, 1.72, 3.7, 0.05],
        [0, -1.72, 3.7, 0.05],
        [-1.8, 0, 0.05, 3.44],
        [1.8, 0, 0.05, 3.44],
      ].map(([x, z, w, d]) => (
        <mesh key={`${x}-${z}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.003, z]}>
          <planeGeometry args={[w, d]} />
          <meshStandardMaterial color="#c6a15a" roughness={0.55} />
        </mesh>
      ))}
    </group>
  )
}

function Desk() {
  const walnut = useWalnut(1.5, 1.5)
  return (
    <group position={[0.02, 0, -1.02]}>
      <mesh position={[0, 0.78, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.9, 0.07, 0.92]} />
        <meshPhysicalMaterial map={walnut} color="#a07855" roughness={0.36} clearcoat={0.5} clearcoatRoughness={0.26} />
      </mesh>
      {[-0.72, 0.72].map((x) => (
        <mesh key={x} position={[x, 0.38, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.42, 0.72, 0.78]} />
          <meshPhysicalMaterial map={walnut} color="#8a5e3c" roughness={0.48} clearcoat={0.22} clearcoatRoughness={0.4} />
        </mesh>
      ))}
      {[-0.72, 0.72].map((x) =>
        [0.16, -0.08, -0.3].map((y) => (
          <mesh key={`${x}-${y}`} position={[x, y + 0.38, 0.4]}>
            <boxGeometry args={[0.34, 0.015, 0.012]} />
            <meshStandardMaterial color="#c6a15a" metalness={0.65} roughness={0.35} />
          </mesh>
        )),
      )}
      <mesh position={[0.05, 0.825, 0.02]} receiveShadow>
        <boxGeometry args={[1.05, 0.012, 0.62]} />
        <meshStandardMaterial color="#1a3330" roughness={0.88} />
      </mesh>
      <mesh position={[-0.12, 0.9, 0.4]} castShadow>
        <boxGeometry args={[0.46, 0.13, 0.016]} />
        <meshStandardMaterial color="#c6a15a" metalness={0.75} roughness={0.28} />
      </mesh>
      <Suspense fallback={null}>
        <Text
          font={SERIF_FONT}
          position={[-0.12, 0.925, 0.414]}
          fontSize={0.052}
          color="#3a2718"
          anchorX="center"
          anchorY="middle"
        >
          Camilia
        </Text>
        <Text
          font={SERIF_FONT}
          position={[-0.12, 0.872, 0.414]}
          fontSize={0.024}
          letterSpacing={0.16}
          color="#5a3d22"
          anchorX="center"
          anchorY="middle"
        >
          PROVISEUR
        </Text>
      </Suspense>
      <mesh position={[0.42, 0.85, -0.08]} castShadow>
        <boxGeometry args={[0.22, 0.035, 0.16]} />
        <meshStandardMaterial color="#6e2433" roughness={0.7} />
      </mesh>
      <mesh position={[0.42, 0.875, -0.08]} castShadow>
        <boxGeometry args={[0.2, 0.02, 0.14]} />
        <meshStandardMaterial color="#1d3d34" roughness={0.75} />
      </mesh>
      <Lamp />
      <Bonsai />
    </group>
  )
}

function Bonsai() {
  return (
    <group position={[0.72, 0.815, 0.06]} scale={1.25}>
      <mesh position={[0, 0.04, 0]} castShadow>
        <cylinderGeometry args={[0.085, 0.068, 0.07, 16]} />
        <meshStandardMaterial color="#1c3a34" roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.078, 0]}>
        <cylinderGeometry args={[0.072, 0.072, 0.012, 16]} />
        <meshStandardMaterial color="#3a2a1c" roughness={0.95} />
      </mesh>
      <mesh position={[0.008, 0.15, 0]} rotation={[0.15, 0.2, 0.35]} castShadow>
        <cylinderGeometry args={[0.007, 0.016, 0.14, 8]} />
        <meshStandardMaterial color="#5a3a28" roughness={0.78} />
      </mesh>
      <mesh position={[0.04, 0.2, 0.01]} rotation={[0.4, 0, -0.8]}>
        <cylinderGeometry args={[0.004, 0.008, 0.08, 6]} />
        <meshStandardMaterial color="#5a3a28" roughness={0.78} />
      </mesh>
      <mesh position={[0.02, 0.24, 0.01]} castShadow>
        <sphereGeometry args={[0.055, 12, 10]} />
        <meshStandardMaterial color="#1d4a32" roughness={0.88} />
      </mesh>
      <mesh position={[0.055, 0.22, 0.02]}>
        <sphereGeometry args={[0.038, 10, 8]} />
        <meshStandardMaterial color="#245c3c" roughness={0.88} />
      </mesh>
      <mesh position={[-0.01, 0.255, -0.01]}>
        <sphereGeometry args={[0.032, 10, 8]} />
        <meshStandardMaterial color="#163828" roughness={0.9} />
      </mesh>
      <mesh position={[0.07, 0.2, 0.015]}>
        <sphereGeometry args={[0.026, 8, 7]} />
        <meshStandardMaterial color="#2f6a44" roughness={0.88} />
      </mesh>
    </group>
  )
}

function Lamp() {
  return (
    <group position={[-0.62, 0.82, 0.12]}>
      <mesh position={[0, 0.16, 0]}>
        <cylinderGeometry args={[0.012, 0.018, 0.32, 10]} />
        <meshStandardMaterial color="#c6a15a" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.07, 0.08, 0.02, 16]} />
        <meshStandardMaterial color="#c6a15a" metalness={0.75} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.36, 0]}>
        <cylinderGeometry args={[0.11, 0.15, 0.12, 16, 1, true]} />
        <meshStandardMaterial color="#f3e6cf" emissive="#ffd7a4" emissiveIntensity={0.55} roughness={0.6} side={DoubleSide} />
      </mesh>
      <pointLight position={[0, 0.34, 0]} intensity={2.8} distance={3.4} decay={2} color="#ffc98a" />
    </group>
  )
}

function Chair() {
  const walnut = useWalnut(1, 1)
  return (
    <group position={[0.06, 0, -1.86]} rotation={[0, 0.04, 0]}>
      {[[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, 0.24, z]} castShadow>
          <boxGeometry args={[0.055, 0.48, 0.055]} />
          <meshPhysicalMaterial map={walnut} color="#8a5e3c" roughness={0.48} />
        </mesh>
      ))}
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.48, 0.08, 0.46]} />
        <meshPhysicalMaterial color="#4a2420" roughness={0.52} clearcoat={0.28} clearcoatRoughness={0.38} />
      </mesh>
      <mesh position={[0, 0.92, -0.2]} castShadow>
        <boxGeometry args={[0.48, 0.62, 0.06]} />
        <meshPhysicalMaterial color="#3d1c1a" roughness={0.55} clearcoat={0.22} clearcoatRoughness={0.4} />
      </mesh>
      {[-0.22, 0.22].map((x) => (
        <mesh key={x} position={[x, 0.64, -0.02]} castShadow>
          <boxGeometry args={[0.045, 0.04, 0.4]} />
          <meshPhysicalMaterial map={walnut} color="#8a5e3c" roughness={0.48} />
        </mesh>
      ))}
    </group>
  )
}

function VisitorChair({
  chair,
  enabled,
  active,
  onSit,
}: {
  chair: (typeof OFFICE_CHAIRS)[number]
  enabled: boolean
  active: boolean
  onSit: (id: string) => void
}) {
  const walnut = useWalnut(1, 1)
  const leather = active ? "#6a3038" : "#3a1818"
  const choose = (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
    if (enabled) onSit(chair.id)
  }
  const hover = (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
    if (enabled) setCursor("pointer")
  }
  return (
    <group position={[chair.x, 0, chair.z]}>
      {[[-0.18, -0.16], [0.18, -0.16], [-0.18, 0.16], [0.18, 0.16]].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, 0.24, z]} castShadow>
          <boxGeometry args={[0.05, 0.48, 0.05]} />
          <meshPhysicalMaterial map={walnut} color="#6b4428" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.46, 0.07, 0.44]} />
        <meshPhysicalMaterial color={leather} roughness={0.55} clearcoat={0.18} clearcoatRoughness={0.42} />
      </mesh>
      <mesh position={[0, 0.86, 0.18]} castShadow>
        <boxGeometry args={[0.46, 0.58, 0.055]} />
        <meshPhysicalMaterial color={leather} roughness={0.58} clearcoat={0.14} clearcoatRoughness={0.45} />
      </mesh>
      {[-0.2, 0.2].map((x) => (
        <mesh key={x} position={[x, 0.62, 0.02]} castShadow>
          <boxGeometry args={[0.04, 0.035, 0.36]} />
          <meshPhysicalMaterial map={walnut} color="#6b4428" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 0.64, 0.02]} onClick={choose} onPointerOver={hover} onPointerOut={() => setCursor("auto")}>
        <boxGeometry args={[0.62, 1.15, 0.72]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  )
}

const BOOK_COLORS = [
  "#6e2433",
  "#1d3d34",
  "#24345a",
  "#c6a15a",
  "#4a301c",
  "#7a3a28",
  "#2c4a6e",
  "#6a3a28",
  "#1a3330",
  "#5c2430",
  "#8a6a3a",
  "#3d2a4a",
  "#2f4a38",
  "#a6854a",
  "#4a2428",
  "#1e3a4a",
  "#6e4a32",
  "#243828",
]

function Bookcase() {
  const walnut = useWalnut(1, 1.6)
  const width = 2.35
  const depth = 0.42
  const height = 2.42
  const innerW = width - 0.12
  const shelves = [0.28, 0.78, 1.28, 1.78]
  const books = shelves.slice(0, 3).flatMap((y, row) => {
    const items: { z: number; h: number; t: number; color: string; lean: number }[] = []
    let z = -innerW / 2 + 0.04
    let i = 0
    while (z < innerW / 2 - 0.08) {
      const t = 0.045 + ((i * 3 + row) % 5) * 0.012
      const h = 0.25 + ((row * 4 + i * 2) % 7) * 0.016
      const color = BOOK_COLORS[(row * 5 + i * 3) % BOOK_COLORS.length]
      const lean = i % 11 === 6 ? 0.14 : 0
      if (i % 13 === 8) {
        z += 0.07
        i += 1
        continue
      }
      items.push({ z: z + t / 2, h, t, color, lean })
      z += t + 0.006
      i += 1
    }
    return items.map((book, i) => ({ ...book, y, row, i }))
  })
  return (
    <group position={[HX - depth / 2 - 0.04, 0, -1.05]}>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[0, height / 2, (side * width) / 2 - side * 0.025]} castShadow>
          <boxGeometry args={[depth, height, 0.045]} />
          <meshPhysicalMaterial map={walnut} color="#8a5e3c" roughness={0.48} clearcoat={0.16} clearcoatRoughness={0.42} />
        </mesh>
      ))}
      <mesh position={[depth / 2 - 0.02, height / 2, 0]} receiveShadow>
        <boxGeometry args={[0.03, height - 0.08, width - 0.08]} />
        <meshStandardMaterial color="#140e0b" roughness={0.94} />
      </mesh>
      <mesh position={[0, 0.06, 0]} castShadow>
        <boxGeometry args={[depth + 0.02, 0.12, width]} />
        <meshPhysicalMaterial map={walnut} color="#6b4428" roughness={0.52} />
      </mesh>
      <mesh position={[0, height - 0.04, 0]} castShadow>
        <boxGeometry args={[depth + 0.04, 0.08, width + 0.02]} />
        <meshPhysicalMaterial map={walnut} color="#7a5134" roughness={0.46} clearcoat={0.18} clearcoatRoughness={0.4} />
      </mesh>
      <mesh position={[0, height + 0.04, 0]}>
        <boxGeometry args={[depth + 0.06, 0.045, width + 0.06]} />
        <meshPhysicalMaterial map={walnut} color="#5c3a24" roughness={0.5} />
      </mesh>
      {shelves.map((y) => (
        <mesh key={y} position={[-0.01, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[depth - 0.04, 0.03, innerW]} />
          <meshPhysicalMaterial map={walnut} color="#c4a07a" roughness={0.46} />
        </mesh>
      ))}
      {books.map((book) => (
        <mesh
          key={`${book.row}-${book.i}`}
          position={[-0.02, book.y + 0.02 + book.h / 2, book.z]}
          rotation={[0, 0, book.lean]}
          castShadow
        >
          <boxGeometry args={[0.24, book.h, book.t]} />
          <meshStandardMaterial color={book.color} roughness={0.7} />
        </mesh>
      ))}
      {[
        ["#1d3d34", 0],
        ["#6e2433", 1],
        ["#24345a", 2],
        ["#c6a15a", 3],
      ].map(([color, i]) => (
        <mesh key={color} position={[-0.03, shelves[3] + 0.04 + Number(i) * 0.038, -0.55 + Number(i) * 0.02]} castShadow>
          <boxGeometry args={[0.22, 0.032, 0.16]} />
          <meshStandardMaterial color={color} roughness={0.72} />
        </mesh>
      ))}
    </group>
  )
}

function Paintings() {
  const park = useMemo(() => paintStudy(480, 300, "park"), [])
  const dusk = useMemo(() => paintStudy(280, 420, "dusk"), [])
  const still = useMemo(() => paintStudy(420, 280, "still"), [])
  const arch = useMemo(() => paintStudy(360, 280, "arch"), [])
  const cy = (WINDOW.y0 + WINDOW.y1) / 2
  return (
    <group>
      <Frame position={[(WINDOW.x0 - HX) / 2, cy + 0.02, -HZ + 0.09]} size={[0.72, 1.08]} texture={dusk} />
      <Frame position={[(WINDOW.x1 + HX) / 2, cy - 0.04, -HZ + 0.09]} size={[1.15, 0.78]} texture={park} />
      <Frame position={[-HX + 0.09, 1.72, -1.35]} rotation={[0, Math.PI / 2, 0]} size={[0.92, 0.68]} texture={still} />
      <Frame position={[-0.15, 1.85, HZ - 0.09]} rotation={[0, Math.PI, 0]} size={[1.45, 0.92]} texture={arch} />
    </group>
  )
}

function Frame({
  position,
  rotation = [0, 0, 0],
  size,
  texture,
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  size: [number, number]
  texture: CanvasTexture
}) {
  const [w, h] = size
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow>
        <boxGeometry args={[w + 0.12, h + 0.12, 0.045]} />
        <meshPhysicalMaterial color="#3a2416" roughness={0.48} clearcoat={0.22} clearcoatRoughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.012]}>
        <boxGeometry args={[w + 0.03, h + 0.03, 0.012]} />
        <meshStandardMaterial color="#c6a15a" metalness={0.62} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0, 0.028]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Clock() {
  return (
    <group position={[HX - 0.08, 2.35, 1.55]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.04, 24]} />
        <meshPhysicalMaterial color="#2a1a10" roughness={0.45} clearcoat={0.3} clearcoatRoughness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.025]}>
        <circleGeometry args={[0.12, 24]} />
        <meshStandardMaterial color="#f3ead7" roughness={0.6} />
      </mesh>
      <mesh position={[0.02, 0.015, 0.032]} rotation={[0, 0, -0.6]}>
        <boxGeometry args={[0.07, 0.01, 0.006]} />
        <meshStandardMaterial color="#2a1c14" />
      </mesh>
      <mesh position={[0, 0.03, 0.034]}>
        <boxGeometry args={[0.008, 0.08, 0.006]} />
        <meshStandardMaterial color="#2a1c14" />
      </mesh>
    </group>
  )
}

function OfficeLights({ lit }: { lit: boolean }) {
  const sun = useRef<SpotLight>(null)
  const target = useMemo(() => {
    const object = new Object3D()
    object.position.set(0.15, 0.85, -0.4)
    return object
  }, [])
  useFrame((_, delta) => {
    if (!sun.current) return
    const goal = lit ? 28 : 0
    sun.current.intensity += (goal - sun.current.intensity) * (1 - Math.exp(-delta * 2.4))
  })
  return (
    <group>
      <primitive object={target} />
      <spotLight
        ref={sun}
        position={[(WINDOW.x0 + WINDOW.x1) / 2, 2.55, -HZ - 1.4]}
        angle={0.62}
        penumbra={0.5}
        distance={16}
        decay={2}
        color="#fff4e2"
        intensity={0}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.00045}
        shadow-normalBias={0.03}
        target={target}
      />
      <pointLight position={[0.1, 2.15, 0.35]} intensity={lit ? 16 : 0} distance={16} decay={2} color="#ffe2c2" />
      <pointLight position={[-2.1, 1.9, -0.2]} intensity={lit ? 6 : 0} distance={11} decay={2} color="#fff0d4" />
      <pointLight position={[2.7, 1.85, -0.6]} intensity={lit ? 7 : 0} distance={11} decay={2} color="#ffe6c8" />
      <pointLight position={[0.2, H - 0.35, 0.5]} intensity={lit ? 4 : 0} distance={14} decay={2} color="#ffe6c8" />
      <pointLight position={[-HX + 1.1, 1.75, ENTRY.z]} intensity={lit ? 4.5 : 0} distance={6} decay={2} color="#ffe8c4" />
    </group>
  )
}
