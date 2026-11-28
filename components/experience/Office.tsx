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

const WINDOW = { x0: -1.62, x1: 0.78, y0: 0.98, y1: 2.5 }
const ENTRY = { z: 0.92, width: 0.96, height: 2.2 }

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

function campusBeyond() {
  const canvas = document.createElement("canvas")
  canvas.width = 640
  canvas.height = 400
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Canvas indisponible")
  const sky = ctx.createLinearGradient(0, 0, 0, 400)
  sky.addColorStop(0, "#7eaddb")
  sky.addColorStop(0.42, "#d7e7f6")
  sky.addColorStop(0.68, "#f6e4c6")
  sky.addColorStop(1, "#c9b48e")
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 640, 400)
  ctx.fillStyle = "rgba(255,255,255,0.88)"
  for (const [x, y, rx, ry] of [
    [90, 78, 36, 22],
    [130, 88, 28, 18],
    [360, 64, 40, 22],
    [410, 74, 26, 16],
    [240, 96, 30, 16],
  ] as const) {
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = "#7ea56c"
  ctx.fillRect(0, 248, 640, 40)
  ctx.fillStyle = "#6b9460"
  ctx.fillRect(0, 278, 640, 122)
  ctx.fillStyle = "#c6b59a"
  ctx.beginPath()
  ctx.moveTo(300, 400)
  ctx.lineTo(352, 400)
  ctx.lineTo(390, 260)
  ctx.lineTo(328, 260)
  ctx.fill()
  ctx.fillStyle = "#efe4d0"
  ctx.fillRect(48, 188, 168, 92)
  ctx.fillStyle = "#8d3a3a"
  ctx.beginPath()
  ctx.moveTo(36, 190)
  ctx.lineTo(132, 142)
  ctx.lineTo(228, 190)
  ctx.fill()
  ctx.fillStyle = "#9dbed4"
  for (let i = 0; i < 4; i += 1) ctx.fillRect(64 + i * 36, 210, 18, 26)
  ctx.fillStyle = "#3f6b46"
  ctx.beginPath()
  ctx.arc(500, 214, 42, 0, Math.PI * 2)
  ctx.arc(548, 226, 30, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = "#5a3a22"
  ctx.fillRect(514, 230, 12, 40)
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

export function Office({ phase, onLeave }: { phase: Phase; onLeave: () => void }) {
  const lit = inOffice(phase)
  return (
    <group position={OFFICE_ORIGIN} visible={lit}>
      <Shell />
      <Window />
      <Entry onLeave={onLeave} enabled={phase === "office"} />
      <Rug />
      <Desk />
      <Chair />
      <GuestChair />
      <Bookcase />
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
  const sky = useMemo(() => campusBeyond(), [])
  const cx = (WINDOW.x0 + WINDOW.x1) / 2
  const cy = (WINDOW.y0 + WINDOW.y1) / 2
  const w = WINDOW.x1 - WINDOW.x0
  const h = WINDOW.y1 - WINDOW.y0
  const z = -HZ
  return (
    <group>
      <mesh position={[cx, cy + 0.15, z - 1.55]}>
        <planeGeometry args={[w * 2.4, h * 2.3]} />
        <meshBasicMaterial map={sky} toneMapped={false} />
      </mesh>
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
      <mesh position={[cx, 0.04, z + 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.7, 2.15]} />
        <meshStandardMaterial color="#ffe0b8" emissive="#ffd2a2" emissiveIntensity={0.45} transparent opacity={0.28} />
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
    <group position={[0.15, 0.012, -0.15]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.7, 2.05]} />
        <meshStandardMaterial color="#5c2430" roughness={0.95} />
      </mesh>
      {[
        [0, 0.98, 2.7, 0.045],
        [0, -0.98, 2.7, 0.045],
        [-1.3, 0, 0.045, 1.96],
        [1.3, 0, 0.045, 1.96],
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
    <group position={[0.22, 0, -0.22]}>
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
    <group position={[0.95, 0, -0.78]} rotation={[0, 0.08, 0]}>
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

function GuestChair() {
  const walnut = useWalnut(1, 1)
  return (
    <group position={[1.42, 0, 1.28]} rotation={[0, 2.6, 0]}>
      {[[-0.16, -0.16], [0.16, -0.16], [-0.16, 0.16], [0.16, 0.16]].map(([x, z]) => (
        <mesh key={`${x}-${z}`} position={[x, 0.22, z]}>
          <boxGeometry args={[0.045, 0.44, 0.045]} />
          <meshPhysicalMaterial map={walnut} color="#3a2416" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 0.46, 0]} castShadow>
        <boxGeometry args={[0.42, 0.06, 0.4]} />
        <meshPhysicalMaterial color="#3a1818" roughness={0.6} clearcoat={0.12} clearcoatRoughness={0.5} />
      </mesh>
      <mesh position={[0, 0.78, -0.17]} castShadow>
        <boxGeometry args={[0.42, 0.48, 0.05]} />
        <meshPhysicalMaterial color="#3a1818" roughness={0.6} />
      </mesh>
    </group>
  )
}

const SPINES: [number, string][] = [
  [0.3, "#6e2433"],
  [0.34, "#1d3d34"],
  [0.28, "#24345a"],
  [0.32, "#c6a15a"],
  [0.29, "#4a301c"],
  [0.33, "#7a2433"],
  [0.27, "#2a2420"],
  [0.31, "#6a3a28"],
  [0.3, "#1a3330"],
  [0.26, "#5c2430"],
]

function Bookcase() {
  const walnut = useWalnut(1, 1.6)
  const shelves = [0.28, 0.78, 1.28, 1.78]
  return (
    <group position={[HX - 0.22, 0, -0.15]}>
      <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.36, 2.1, 1.7]} />
        <meshPhysicalMaterial map={walnut} color="#a07855" roughness={0.5} clearcoat={0.15} clearcoatRoughness={0.45} />
      </mesh>
      <mesh position={[-0.04, 1.05, 0]}>
        <boxGeometry args={[0.28, 1.9, 1.52]} />
        <meshStandardMaterial color="#1a100c" roughness={0.9} />
      </mesh>
      {shelves.map((y) => (
        <mesh key={y} position={[-0.02, y, 0]} castShadow>
          <boxGeometry args={[0.32, 0.035, 1.56]} />
          <meshPhysicalMaterial map={walnut} color="#c4a07a" roughness={0.48} />
        </mesh>
      ))}
      {shelves.slice(0, 3).map((y, row) =>
        SPINES.map(([spineH, color], i) => (
          <mesh key={`${row}-${i}`} position={[-0.04, y + 0.02 + spineH / 2, -0.68 + i * 0.15 + (row % 2) * 0.04]} castShadow>
            <boxGeometry args={[0.2, spineH, 0.07]} />
            <meshStandardMaterial color={color} roughness={0.72} />
          </mesh>
        )),
      )}
    </group>
  )
}

function Clock() {
  return (
    <group position={[HX - 0.08, 2.2, 1.15]} rotation={[0, -Math.PI / 2, 0]}>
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
    object.position.set(0.1, 0.7, -0.15)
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
        distance={10}
        decay={2}
        color="#fff4e2"
        intensity={0}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.00045}
        shadow-normalBias={0.03}
        target={target}
      />
      <pointLight position={[0, 1.85, 0.15]} intensity={lit ? 7 : 0} distance={8.5} decay={2} color="#ffe2c2" />
      <pointLight position={[-1.35, 1.7, -0.55]} intensity={lit ? 3.2 : 0} distance={5.5} decay={2} color="#fff0d4" />
      <pointLight position={[0.1, H - 0.35, 0.3]} intensity={lit ? 1.4 : 0} distance={7} decay={2} color="#ffe6c8" />
    </group>
  )
}
