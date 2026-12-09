"use client"

import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import { Text } from "@react-three/drei"
import { QuadraticBezierCurve3, Vector3, type Group, type MeshStandardMaterial, type PointLight } from "three"
import { setCursor } from "@/lib/cursor"
import { OFFICE_DOOR, SERIF_FONT, type Phase } from "@/lib/scene"
import {
  cylinder,
  getKit,
  lathe,
  mouldingRing,
  plainBox,
  plane,
  raisedField,
  roundBox,
  sphere,
  tiledPlane,
  tube,
  woodBox,
  type Kit,
} from "@/components/experience/office-kit"

export function useKit() {
  const gl = useThree((state) => state.gl)
  return getKit(gl)
}

type Material = Kit["walnut"] | MeshStandardMaterial

export function RaisedPanel({
  w,
  h,
  position,
  material,
}: {
  w: number
  h: number
  position: [number, number, number]
  material: Material
}) {
  return (
    <group position={position}>
      <mesh geometry={raisedField(w, h)} material={material} receiveShadow />
      <mesh geometry={mouldingRing(w, h)} material={material} receiveShadow />
    </group>
  )
}

const LEAF_T = 0.052
const STILE = 0.13
const MUNTIN = 0.11

function leafRows(height: number) {
  return [
    [0.27, 0.86],
    [1.06, 1.66],
    [1.8, height - 0.14],
  ] as const
}

function Handle({ x, toward, kit }: { x: number; toward: number; kit: Kit }) {
  return (
    <group position={[x, 1.0, 0]}>
      <mesh geometry={cylinder(0.03, 0.033, 0.012, 24)} material={kit.brass} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.006]} />
      <mesh geometry={cylinder(0.009, 0.012, 0.05, 12)} material={kit.brass} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.034]} />
      <mesh geometry={cylinder(0.0095, 0.0095, 0.12, 12)} material={kit.brass} rotation={[0, 0, Math.PI / 2]} position={[toward * 0.058, 0, 0.058]} castShadow />
      <mesh geometry={sphere(0.014, 12)} material={kit.brass} position={[toward * 0.118, 0, 0.058]} />
      <group position={[0, -0.12, 0]}>
        <mesh geometry={cylinder(0.019, 0.021, 0.008, 20)} material={kit.brass} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.004]} />
        <mesh geometry={plainBox(0.006, 0.02, 0.004)} material={kit.voidDark} position={[0, -0.003, 0.0085]} />
        <mesh geometry={cylinder(0.005, 0.005, 0.004, 10)} material={kit.voidDark} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.006, 0.0085]} />
      </group>
    </group>
  )
}

function LeafFace({
  width,
  height,
  kit,
  latch,
  toward,
  children,
}: {
  width: number
  height: number
  kit: Kit
  latch: number
  toward: number
  children?: ReactNode
}) {
  const pw = (width - STILE * 2 - MUNTIN) / 2
  const px = MUNTIN / 2 + pw / 2
  return (
    <group>
      {leafRows(height).map(([y0, y1]) =>
        [-px, px].map((x) => <RaisedPanel key={`${y0}-${x}`} w={pw} h={y1 - y0} position={[x, (y0 + y1) / 2, 0]} material={kit.walnut} />),
      )}
      <Handle x={latch} toward={toward} kit={kit} />
      {children}
    </group>
  )
}

// Door leaf with its hinge line at the origin, front face on z = 0, running
// along +x. Raised panels on both faces, lever handles, butt hinges in front.
export function DoorLeaf({
  width,
  height,
  kit,
  plate,
  plateMaterial,
}: {
  width: number
  height: number
  kit: Kit
  plate?: { title: string; subtitle: string }
  plateMaterial?: MeshStandardMaterial
}) {
  const half = width / 2
  return (
    <group>
      <mesh geometry={woodBox(width, height, LEAF_T)} material={kit.walnut} position={[half, height / 2, -LEAF_T / 2]} castShadow receiveShadow />
      <group position={[half, 0, 0]}>
        <LeafFace width={width} height={height} kit={kit} latch={half - 0.075} toward={-1}>
          <mesh geometry={plainBox(width - 0.07, 0.2, 0.003)} material={kit.brassAged} position={[0, 0.125, 0.0015]} />
          {plate && (
            <group position={[0, 1.5, 0.036]}>
              <mesh geometry={roundBox(0.36, 0.13, 0.008, 0.003)} material={plateMaterial ?? kit.brass} castShadow />
              <mesh geometry={plainBox(0.16, 0.0025, 0.001)} material={kit.voidDark} position={[0, -0.012, 0.0045]} />
              <Suspense fallback={null}>
                <Text
                  font={SERIF_FONT}
                  position={[0, 0.02, 0.0046]}
                  fontSize={0.05}
                  letterSpacing={0.2}
                  color="#2c1a0c"
                  anchorX="center"
                  anchorY="middle"
                >
                  {plate.title}
                </Text>
                <Text
                  font={SERIF_FONT}
                  position={[0, -0.036, 0.0046]}
                  fontSize={0.021}
                  letterSpacing={0.34}
                  color="#3a2410"
                  anchorX="center"
                  anchorY="middle"
                >
                  {plate.subtitle}
                </Text>
              </Suspense>
            </group>
          )}
        </LeafFace>
      </group>
      <group position={[half, 0, -LEAF_T]} rotation={[0, Math.PI, 0]}>
        <LeafFace width={width} height={height} kit={kit} latch={-(half - 0.075)} toward={1} />
      </group>
      {[0.26, height / 2 + 0.05, height - 0.26].map((y) => (
        <group key={y} position={[-0.004, y, 0.006]}>
          <mesh geometry={cylinder(0.011, 0.011, 0.1, 14)} material={kit.brass} castShadow />
          <mesh geometry={cylinder(0.006, 0.009, 0.014, 10)} material={kit.brass} position={[0, 0.057, 0]} />
          <mesh geometry={sphere(0.007, 10)} material={kit.brass} position={[0, 0.068, 0]} />
          <mesh geometry={cylinder(0.009, 0.006, 0.014, 10)} material={kit.brass} position={[0, -0.057, 0]} />
          <mesh geometry={sphere(0.007, 10)} material={kit.brass} position={[0, -0.068, 0]} />
        </group>
      ))}
    </group>
  )
}

// Lining, threshold and moulded architrave for an opening centred on x = 0 in
// a wall whose room face is z = 0 (the wall runs back into -z).
export function DoorFrame({ width, height, depth, kit }: { width: number; height: number; depth: number; kit: Kit }) {
  const half = width / 2
  const casingTop = height + 0.13
  const plinth = 0.26
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh geometry={woodBox(0.022, height, depth)} material={kit.walnut} position={[side * (half - 0.011), height / 2, -depth / 2]} receiveShadow />
          <mesh
            geometry={woodBox(0.13, casingTop - plinth, 0.026)}
            material={kit.walnut}
            position={[side * (half + 0.065), (casingTop + plinth) / 2, 0.013]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={woodBox(0.05, height + 0.05 - plinth, 0.044)}
            material={kit.walnut}
            position={[side * (half + 0.025), (height + 0.05 + plinth) / 2, 0.022]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={cylinder(0.012, 0.012, height + 0.004 - plinth, 10)}
            material={kit.walnut}
            position={[side * (half + 0.006), (height + 0.004 + plinth) / 2, 0.044]}
          />
          <mesh geometry={woodBox(0.152, plinth, 0.054)} material={kit.walnutDark} position={[side * (half + 0.076), plinth / 2, 0.027]} castShadow receiveShadow />
        </group>
      ))}
      <mesh geometry={woodBox(width, 0.022, depth, "x")} material={kit.walnut} position={[0, height - 0.011, -depth / 2]} />
      <mesh geometry={woodBox(width - 0.044, 0.026, depth + 0.06, "x")} material={kit.marble} position={[0, 0.013, -depth / 2 + 0.03]} receiveShadow />
      <mesh geometry={woodBox(width + 0.26, 0.13, 0.026, "x")} material={kit.walnut} position={[0, height + 0.065, 0.013]} castShadow receiveShadow />
      <mesh geometry={woodBox(width + 0.1, 0.05, 0.044, "x")} material={kit.walnut} position={[0, height + 0.025, 0.022]} castShadow />
      <mesh geometry={cylinder(0.012, 0.012, width + 0.012, 10)} material={kit.walnut} rotation={[0, 0, Math.PI / 2]} position={[0, height + 0.006, 0.044]} />
      <mesh geometry={woodBox(width + 0.3, 0.17, 0.03, "x")} material={kit.walnutDark} position={[0, casingTop + 0.085, 0.015]} castShadow receiveShadow />
      <mesh geometry={cylinder(0.016, 0.016, width + 0.34, 10)} material={kit.walnut} rotation={[0, 0, Math.PI / 2]} position={[0, casingTop + 0.172, 0.03]} />
      <mesh geometry={woodBox(width + 0.38, 0.045, 0.075, "x")} material={kit.walnut} position={[0, casingTop + 0.2125, 0.0375]} castShadow receiveShadow />
      <mesh geometry={woodBox(width + 0.44, 0.03, 0.095, "x")} material={kit.walnutDark} position={[0, casingTop + 0.25, 0.0475]} castShadow receiveShadow />
    </group>
  )
}

export function frameTop(height: number) {
  return height + 0.13 + 0.265
}

const ARM = new QuadraticBezierCurve3(new Vector3(0, -0.03, 0.012), new Vector3(0, -0.07, 0.15), new Vector3(0, 0.05, 0.16))

// Wall sconce: oval brass back plate, swan-neck arm, frosted tulip shade.
export function Sconce({
  kit,
  lightRef,
  intensity = 0,
}: {
  kit: Kit
  lightRef?: React.RefObject<PointLight | null>
  intensity?: number
}) {
  return (
    <group>
      <mesh geometry={cylinder(0.05, 0.055, 0.016, 28)} material={kit.brass} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 1.6]} position={[0, 0, 0.008]} castShadow />
      <mesh geometry={sphere(0.014, 12)} material={kit.brass} position={[0, -0.03, 0.018]} />
      <mesh geometry={tube("sconce-arm", () => ({ curve: ARM, radius: 0.0075 }))} material={kit.brass} castShadow />
      <mesh geometry={cylinder(0.026, 0.014, 0.03, 18)} material={kit.brass} position={[0, 0.062, 0.16]} />
      <mesh
        geometry={lathe("tulip", [
          [0.014, 0],
          [0.032, 0.018],
          [0.052, 0.06],
          [0.064, 0.105],
          [0.068, 0.128],
          [0.062, 0.132],
        ])}
        material={kit.shade}
        position={[0, 0.07, 0.16]}
      />
      <mesh geometry={sphere(0.022, 12)} material={kit.shade} position={[0, 0.1, 0.16]} />
      {(intensity > 0 || lightRef) && (
        <pointLight ref={lightRef} position={[0, 0.12, 0.24]} intensity={intensity} distance={5} decay={2} color="#ffc68e" />
      )}
    </group>
  )
}

// A short panelled passage seen through the open door.
export function Passage({
  width,
  depth,
  wall,
  kit,
  lightRef,
}: {
  width: number
  depth: number
  wall: number
  kit: Kit
  lightRef?: React.RefObject<PointLight | null>
}) {
  const w = width + 0.9
  const h = 2.7
  const z0 = -wall
  const z1 = -wall - depth
  const cz = (z0 + z1) / 2
  return (
    <group>
      <mesh geometry={tiledPlane(w, depth, 0.6)} material={kit.floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, cz]} />
      <mesh geometry={plainBox(0.7, 0.006, depth - 0.2)} material={kit.rug} position={[0, 0.004, cz]} />
      <mesh geometry={plane(w, depth)} material={kit.ceiling} rotation={[Math.PI / 2, 0, 0]} position={[0, h, cz]} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh geometry={woodBox(0.05, h, depth, "z")} material={kit.wall} position={[side * (w / 2 + 0.025), h / 2, cz]} />
          <mesh geometry={woodBox(0.03, 1.02, depth, "z")} material={kit.walnutDark} position={[side * (w / 2 - 0.015), 0.51, cz]} />
        </group>
      ))}
      <mesh geometry={woodBox(w, h, 0.05, "x")} material={kit.wall} position={[0, h / 2, z1 - 0.025]} />
      <mesh geometry={woodBox(w, 1.02, 0.03, "x")} material={kit.walnutDark} position={[0, 0.51, z1 + 0.015]} />
      <group position={[0, 1.7, z1 + 0.03]}>
        <mesh geometry={mouldingRing(0.42, 0.56, 0.05, 0.016)} material={kit.gilt} />
        <mesh geometry={plainBox(0.42, 0.56, 0.01)} material={kit.walnutDark} position={[0, 0, 0.006]} />
      </group>
      <pointLight ref={lightRef} position={[0, 2.2, cz + 0.2]} intensity={0} distance={4} decay={2} color="#ffd2a0" />
    </group>
  )
}

export function leafSize(width: number, height: number) {
  return { width: width - 0.044 - 0.008, height: height - 0.022 - 0.026 - 0.008 }
}

const WALL_DEPTH = 0.24
const SWING = 1.32

// The principal's door on the audience's left wall of the amphitheater.
export function OfficeDoor({
  phase,
  amountRef,
  onOpen,
}: {
  phase: Phase
  amountRef: { current: number }
  onOpen: () => void
}) {
  const kit = useKit()
  const swing = useRef<Group>(null)
  const sconce = useRef<PointLight>(null)
  const passage = useRef<PointLight>(null)
  const [hovered, setHovered] = useState(false)
  const plateMaterial = useMemo(() => {
    const material = kit.brass.clone()
    material.emissive.set("#ffcf7a")
    material.emissiveIntensity = 0
    return material
  }, [kit])
  const plate = useRef(plateMaterial)
  useEffect(() => {
    plate.current = plateMaterial
  }, [plateMaterial])
  const { x, z, width, height } = OFFICE_DOOR
  const leaf = leafSize(width, height)
  const enabled = phase === "inside"
  const glow = hovered && enabled

  useFrame((_, delta) => {
    const amount = amountRef.current
    if (swing.current) swing.current.rotation.y = -amount * SWING
    const ease = 1 - Math.exp(-delta * 8)
    if (sconce.current) sconce.current.intensity += ((glow ? 4.2 : 2.4) - sconce.current.intensity) * ease
    const material = plate.current
    material.emissiveIntensity += ((glow ? 0.22 : 0) - material.emissiveIntensity) * ease
    if (passage.current) passage.current.intensity = amount * 3.2
  })

  const open = (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
    if (enabled) onOpen()
  }

  return (
    <group position={[x, 0, z]} rotation={[0, Math.PI / 2, 0]}>
      <DoorFrame width={width} height={height} depth={WALL_DEPTH} kit={kit} />
      <group ref={swing} position={[-width / 2 + 0.026, 0.03, -0.03]}>
        <DoorLeaf
          width={leaf.width}
          height={leaf.height}
          kit={kit}
          plate={{ title: "CAMILIA", subtitle: "PRINCIPAL" }}
          plateMaterial={plateMaterial}
        />
      </group>
      <Passage width={width} depth={1.7} wall={WALL_DEPTH} kit={kit} lightRef={passage} />
      <group position={[width / 2 + 0.4, 1.9, 0]}>
        <Sconce kit={kit} lightRef={sconce} intensity={2.4} />
      </group>
      <mesh
        geometry={plainBox(width + 0.34, height + 0.45, 0.5)}
        material={kit.hit}
        position={[0, (height + 0.45) / 2, 0.22]}
        onClick={open}
        onPointerOver={(event) => {
          event.stopPropagation()
          if (!enabled) return
          setHovered(true)
          setCursor("pointer")
        }}
        onPointerOut={() => {
          setHovered(false)
          setCursor("auto")
        }}
      />
    </group>
  )
}
