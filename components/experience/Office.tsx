"use client"

import { Suspense, useMemo, useRef, type ReactNode } from "react"
import { useFrame } from "@react-three/fiber"
import { Text } from "@react-three/drei"
import {
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  IcosahedronGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Group,
  type Material,
  type SpotLight,
} from "three"
import { setCursor } from "@/lib/cursor"
import {
  OFFICE,
  OFFICE_CHAIRS,
  OFFICE_DESK,
  OFFICE_DOOR,
  OFFICE_ORIGIN,
  SERIF_FONT,
  inOffice,
  type Phase,
  type Vec3,
} from "@/lib/scene"
import {
  cylinder,
  lathe,
  mouldingRing,
  paintingTexture,
  plainBox,
  plane,
  rng,
  roundBox,
  shared,
  sphere,
  tiledPlane,
  torus,
  tube,
  wallSlab,
  woodBox,
  type Kit,
  type PaintingKind,
} from "@/components/experience/office-kit"
import { DoorFrame, DoorLeaf, Passage, RaisedPanel, Sconce, leafSize, useKit } from "@/components/experience/office-door"

export { OfficeDoor } from "@/components/experience/office-door"

const HX = OFFICE.width / 2
const HZ = OFFICE.depth / 2
const H = OFFICE.height
const WALL = 0.2
const WINDOW = { x0: -1.25, x1: 1.25, y0: 1.05, y1: 2.65 }
const ENTRY = { z: 1.7, width: OFFICE_DOOR.width, height: OFFICE_DOOR.height }
const BOOKCASE = { z: -1.0, width: 2.9, depth: 0.42 }
const RAIL = 0.065

type Side = "north" | "south" | "east" | "west"

// Each wall gets a frame whose x runs along the wall and whose +z points into
// the room, with the wall face on z = 0.
const WALLS: Record<Side, { position: Vec3; rotation: number; length: number }> = {
  north: { position: [0, 0, -HZ], rotation: 0, length: OFFICE.width },
  south: { position: [0, 0, HZ], rotation: Math.PI, length: OFFICE.width },
  east: { position: [HX, 0, 0], rotation: -Math.PI / 2, length: OFFICE.depth },
  west: { position: [-HX, 0, 0], rotation: Math.PI / 2, length: OFFICE.depth },
}

function OnWall({ side, children }: { side: Side; children: ReactNode }) {
  const wall = WALLS[side]
  return (
    <group position={wall.position} rotation={[0, wall.rotation, 0]}>
      {children}
    </group>
  )
}

type Instance = { position: Vec3; rotation?: Vec3; scale?: Vec3; color?: string }

function Instances({
  geometry,
  material,
  items,
  shadows = false,
}: {
  geometry: BufferGeometry
  material: Material
  items: Instance[]
  shadows?: boolean
}) {
  const mesh = useMemo(() => {
    const instanced = new InstancedMesh(geometry, material, items.length)
    const dummy = new Object3D()
    const color = new Color()
    items.forEach((item, i) => {
      dummy.position.set(...item.position)
      dummy.rotation.set(...(item.rotation ?? [0, 0, 0]))
      dummy.scale.set(...(item.scale ?? [1, 1, 1]))
      dummy.updateMatrix()
      instanced.setMatrixAt(i, dummy.matrix)
      if (item.color) instanced.setColorAt(i, color.set(item.color))
    })
    instanced.instanceMatrix.needsUpdate = true
    if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true
    instanced.castShadow = shadows
    instanced.receiveShadow = true
    instanced.computeBoundingSphere()
    return instanced
  }, [geometry, material, items, shadows])
  return <primitive object={mesh} />
}

function buttonGrid(cols: number, rows: number, width: number, height: number, z: number): Instance[] {
  const items: Instance[] = []
  for (let r = 0; r < rows; r += 1) {
    const offset = r % 2 === 0 ? 0 : 0.5
    for (let c = 0; c < cols - (offset ? 1 : 0); c += 1) {
      items.push({
        position: [-width / 2 + ((c + 0.5 + offset) / cols) * width, -height / 2 + ((r + 0.5) / rows) * height, z],
      })
    }
  }
  return items
}

export function Office({
  phase,
  seatId,
  reduced,
  onLeave,
  onSit,
}: {
  phase: Phase
  seatId: string | null
  reduced: boolean
  onLeave: () => void
  onSit: (id: string) => void
}) {
  const kit = useKit()
  const lit = inOffice(phase)
  const seated = phase === "office" || phase === "officeSit"
  return (
    <group position={OFFICE_ORIGIN} visible={lit}>
      <Shell kit={kit} />
      <Trims kit={kit} />
      <Ceiling kit={kit} />
      <Window kit={kit} />
      <Outside kit={kit} />
      <Entry kit={kit} phase={phase} reduced={reduced} onLeave={onLeave} />
      <mesh geometry={plainBox(4.3, 0.012, 3.15)} material={kit.rug} position={[OFFICE_DESK.x, 0.006, OFFICE_DESK.z + 0.48]} receiveShadow />
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          geometry={plainBox(0.05, 0.004, 3.05)}
          material={kit.paper}
          position={[OFFICE_DESK.x + side * 2.175, 0.003, OFFICE_DESK.z + 0.48]}
        />
      ))}
      <Desk kit={kit} />
      <PrincipalChair kit={kit} />
      {OFFICE_CHAIRS.map((chair) => (
        <Armchair key={chair.id} chair={chair} kit={kit} enabled={seated} active={seatId === chair.id} onSit={onSit} />
      ))}
      <Credenza kit={kit} />
      <Bookcase kit={kit} />
      <Sofa kit={kit} />
      <Globe kit={kit} />
      <Paintings kit={kit} />
      <Clock kit={kit} />
      <Pendant kit={kit} />
      <OfficeLights lit={lit} />
    </group>
  )
}

function Shell({ kit }: { kit: Kit }) {
  const T = WALL
  const d0 = ENTRY.z - ENTRY.width / 2
  const d1 = ENTRY.z + ENTRY.width / 2
  const pieces: [number, number, number, number, number, number][] = [
    [-HX - T, HX + T, 0, WINDOW.y0, -HZ - T, -HZ],
    [-HX - T, HX + T, WINDOW.y1, H, -HZ - T, -HZ],
    [-HX - T, WINDOW.x0, WINDOW.y0, WINDOW.y1, -HZ - T, -HZ],
    [WINDOW.x1, HX + T, WINDOW.y0, WINDOW.y1, -HZ - T, -HZ],
    [HX, HX + T, 0, H, -HZ, HZ],
    [-HX - T, HX + T, 0, H, HZ, HZ + T],
    [-HX - T, -HX, 0, H, -HZ, d0],
    [-HX - T, -HX, 0, H, d1, HZ],
    [-HX - T, -HX, ENTRY.height, H, d0, d1],
  ]
  return (
    <group>
      <mesh geometry={tiledPlane(OFFICE.width, OFFICE.depth, 0.6)} material={kit.floor} rotation={[-Math.PI / 2, 0, 0]} receiveShadow />
      {pieces.map((p) => (
        <mesh key={p.join(":")} geometry={wallSlab(...p)} material={kit.wall} castShadow receiveShadow />
      ))}
    </group>
  )
}

function Wainscot({ from, to, kit }: { from: number; to: number; kit: Kit }) {
  const length = to - from
  const cx = (from + to) / 2
  const count = Math.max(1, Math.round(length / 0.7))
  const pitch = length / count
  return (
    <group>
      <mesh geometry={woodBox(length, 1.0, 0.02, "x")} material={kit.walnutDark} position={[cx, 0.5, 0.01]} receiveShadow />
      {Array.from({ length: count }, (_, i) => (
        <RaisedPanel key={i} w={pitch - 0.14} h={0.56} position={[from + pitch * (i + 0.5), 0.6, 0.02]} material={kit.walnut} />
      ))}
      <mesh geometry={woodBox(length, 0.17, 0.03, "x")} material={kit.walnutDark} position={[cx, 0.085, 0.035]} receiveShadow />
      <mesh geometry={woodBox(length, 0.018, 0.042, "x")} material={kit.walnut} position={[cx, 0.179, 0.041]} />
      <mesh geometry={woodBox(length, 0.06, 0.045, "x")} material={kit.walnut} position={[cx, 1.02, 0.0425]} castShadow receiveShadow />
      <mesh geometry={cylinder(0.012, 0.012, length, 10)} material={kit.walnut} rotation={[0, 0, Math.PI / 2]} position={[cx, 1.05, RAIL - 0.012]} />
    </group>
  )
}

function UpperTrim({ length, kit }: { length: number; kit: Kit }) {
  return (
    <group>
      <mesh geometry={woodBox(length, 0.035, 0.03, "x")} material={kit.walnut} position={[0, 2.88, 0.015]} />
      <mesh geometry={woodBox(length, 0.15, 0.03, "x")} material={kit.walnutDark} position={[0, H - 0.075, 0.015]} receiveShadow />
      <mesh geometry={cylinder(0.018, 0.018, length, 10)} material={kit.walnut} rotation={[0, 0, Math.PI / 2]} position={[0, H - 0.15, 0.03]} />
      <mesh geometry={woodBox(length, 0.06, 0.075, "x")} material={kit.walnut} position={[0, H - 0.03, 0.0375]} />
    </group>
  )
}

function Trims({ kit }: { kit: Kit }) {
  const door0 = -ENTRY.z - ENTRY.width / 2 - 0.15
  const door1 = -ENTRY.z + ENTRY.width / 2 + 0.15
  const shelf0 = BOOKCASE.z - BOOKCASE.width / 2
  const shelf1 = BOOKCASE.z + BOOKCASE.width / 2
  return (
    <group>
      <OnWall side="north">
        <Wainscot from={-HX} to={HX} kit={kit} />
        <UpperTrim length={OFFICE.width} kit={kit} />
      </OnWall>
      <OnWall side="south">
        <Wainscot from={-HX} to={HX} kit={kit} />
        <UpperTrim length={OFFICE.width} kit={kit} />
      </OnWall>
      <OnWall side="east">
        <Wainscot from={-HZ} to={shelf0} kit={kit} />
        <Wainscot from={shelf1} to={HZ} kit={kit} />
        <UpperTrim length={OFFICE.depth} kit={kit} />
      </OnWall>
      <OnWall side="west">
        <Wainscot from={-HZ} to={door0} kit={kit} />
        <Wainscot from={door1} to={HZ} kit={kit} />
        <UpperTrim length={OFFICE.depth} kit={kit} />
      </OnWall>
    </group>
  )
}

const BEAMS_X = [-1.3, 1.3]
const BEAMS_Z = [-2.5, -0.1, 2.3]

function Ceiling({ kit }: { kit: Kit }) {
  return (
    <group>
      <mesh geometry={plane(OFFICE.width, OFFICE.depth)} material={kit.ceiling} rotation={[Math.PI / 2, 0, 0]} position={[0, H, 0]} />
      {BEAMS_Z.map((z) => (
        <group key={z}>
          <mesh geometry={woodBox(OFFICE.width, 0.16, 0.16, "x")} material={kit.walnutDark} position={[0, H - 0.08, z]} />
          <mesh geometry={woodBox(OFFICE.width, 0.025, 0.2, "x")} material={kit.walnut} position={[0, H - 0.17, z]} />
        </group>
      ))}
      {BEAMS_X.map((x) => (
        <group key={x}>
          <mesh geometry={woodBox(0.16, 0.16, OFFICE.depth, "z")} material={kit.walnutDark} position={[x, H - 0.08, 0]} />
          <mesh geometry={woodBox(0.2, 0.025, OFFICE.depth, "z")} material={kit.walnut} position={[x, H - 0.17, 0]} />
        </group>
      ))}
    </group>
  )
}

function Pendant({ kit }: { kit: Kit }) {
  const x = OFFICE_DESK.x
  const z = OFFICE_DESK.z + 0.05
  const rim = H - 0.62
  const chains = useMemo(() => {
    const top = new Vector3(0, H - 0.39, 0)
    return [0, 1, 2].map((i) => {
      const a = (i / 3) * Math.PI * 2
      const end = new Vector3(Math.cos(a) * 0.33, rim, Math.sin(a) * 0.33)
      const span = top.clone().sub(end)
      return {
        length: span.length(),
        middle: end.clone().add(top).multiplyScalar(0.5).toArray() as Vec3,
        turn: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), span.normalize()),
      }
    })
  }, [rim])
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={cylinder(0.11, 0.13, 0.035, 28)} material={kit.brassAged} position={[0, H - 0.0175, 0]} />
      <mesh geometry={cylinder(0.007, 0.007, 0.36, 8)} material={kit.brass} position={[0, H - 0.2, 0]} />
      <mesh geometry={sphere(0.03, 14)} material={kit.brass} position={[0, H - 0.39, 0]} />
      {chains.map((chain, i) => (
        <mesh key={i} geometry={cylinder(0.004, 0.004, chain.length, 6)} material={kit.brass} position={chain.middle} quaternion={chain.turn} />
      ))}
      <mesh geometry={torus(0.34, 0.012)} material={kit.brass} rotation={[Math.PI / 2, 0, 0]} position={[0, rim, 0]} />
      <mesh
        geometry={lathe("bowl", [
          [0.0, -0.16],
          [0.1, -0.15],
          [0.2, -0.12],
          [0.28, -0.07],
          [0.33, -0.01],
          [0.34, 0],
        ])}
        material={kit.shade}
        position={[0, rim, 0]}
      />
      <mesh geometry={sphere(0.035, 12)} material={kit.brass} position={[0, rim - 0.17, 0]} />
    </group>
  )
}

function Window({ kit }: { kit: Kit }) {
  const w = WINDOW.x1 - WINDOW.x0
  const h = WINDOW.y1 - WINDOW.y0
  const cy = (WINDOW.y0 + WINDOW.y1) / 2
  const sill = 0.045
  const bottom = WINDOW.y0 + sill
  const transom = 2.2
  const fz = -0.1
  const frame = 0.07
  const bars: [number, number, number, number][] = [
    [0, bottom + frame / 2, w, frame],
    [0, WINDOW.y1 - frame / 2, w, frame],
    [WINDOW.x0 + frame / 2, cy, frame, h],
    [WINDOW.x1 - frame / 2, cy, frame, h],
    [0, cy, frame, h],
    [0, transom, w, 0.06],
  ]
  const muntins: [number, number, number, number][] = [
    [-w / 4, (bottom + transom) / 2, 0.026, transom - bottom],
    [w / 4, (bottom + transom) / 2, 0.026, transom - bottom],
    [-w / 4, (transom + WINDOW.y1) / 2, 0.026, WINDOW.y1 - transom],
    [w / 4, (transom + WINDOW.y1) / 2, 0.026, WINDOW.y1 - transom],
    [-w / 4, bottom + (transom - bottom) / 2, w / 2 - frame, 0.026],
    [w / 4, bottom + (transom - bottom) / 2, w / 2 - frame, 0.026],
  ]
  return (
    <OnWall side="north">
      {[-1, 1].map((side) => (
        <mesh key={side} geometry={woodBox(0.02, h, WALL)} material={kit.walnut} position={[side * (w / 2 - 0.01), cy, -WALL / 2]} receiveShadow />
      ))}
      <mesh geometry={woodBox(w, 0.02, WALL, "x")} material={kit.walnut} position={[0, WINDOW.y1 - 0.01, -WALL / 2]} />
      <mesh geometry={woodBox(w + 0.22, sill, WALL + 0.14, "x")} material={kit.walnut} position={[0, WINDOW.y0 + sill / 2, (0.14 - WALL) / 2]} castShadow receiveShadow />
      {bars.map(([x, y, bw, bh]) => (
        <mesh key={`${x}-${y}`} geometry={woodBox(bw, bh, 0.07, bw > bh ? "x" : "y")} material={kit.walnutDark} position={[x, y, fz]} castShadow />
      ))}
      {muntins.map(([x, y, bw, bh], i) => (
        <mesh key={i} geometry={woodBox(bw, bh, 0.035, bw > bh ? "x" : "y")} material={kit.walnutDark} position={[x, y, fz]} castShadow />
      ))}
      <mesh geometry={plane(w, h)} material={kit.glass} position={[0, cy, fz - 0.005]} />
      {[-1, 1].map((side) => (
        <mesh key={side} geometry={woodBox(0.11, h + 0.11, 0.025)} material={kit.walnut} position={[side * (w / 2 + 0.055), cy + 0.055, 0.0125]} castShadow receiveShadow />
      ))}
      <mesh geometry={woodBox(w + 0.26, 0.11, 0.03, "x")} material={kit.walnut} position={[0, WINDOW.y1 + 0.055, 0.015]} castShadow />
      <mesh geometry={woodBox(w + 0.34, 0.035, 0.06, "x")} material={kit.walnutDark} position={[0, WINDOW.y1 + 0.128, 0.03]} castShadow />
      <Drapes kit={kit} />
    </OnWall>
  )
}

function drapeGeometry(width: number, height: number, side: number) {
  return shared(`drape:${side}`, () => {
    const geometry = new PlaneGeometry(width, height, 36, 20)
    const position = geometry.getAttribute("position")
    const outer = side * (width / 2)
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i)
      const y = position.getY(i) + height / 2
      const pinch = 1 - 0.52 * Math.exp(-(((y - 1.12) / 0.5) ** 2)) - (y < 1.12 ? 0.12 * (1 - y / 1.12) : 0)
      const nx = outer + (x - outer) * pinch
      const t = (x + width / 2) / width
      const fold = Math.sin(t * Math.PI * 9) * 0.03 * (1.5 - pinch * 0.7) + Math.sin(t * Math.PI * 3.3) * 0.012
      position.setXYZ(i, nx, position.getY(i), fold)
    }
    geometry.computeVertexNormals()
    return geometry
  })
}

function Drapes({ kit }: { kit: Kit }) {
  const width = 0.66
  const height = 2.9
  const reach = WINDOW.x1 + 0.52
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh
            geometry={drapeGeometry(width, height, side)}
            material={kit.velvet}
            position={[side * (reach - width / 2), 0.02 + height / 2, 0.19]}
            castShadow
            receiveShadow
          />
          <mesh geometry={torus(0.045, 0.011)} material={kit.gilt} position={[side * (reach - 0.1), 1.12, 0.2]} rotation={[Math.PI / 2, 0, 0]} scale={[1.6, 1, 1]} />
          <mesh geometry={sphere(0.022, 12)} material={kit.brass} position={[side * (reach + 0.04), 1.12, 0.05]} />
          <mesh geometry={cylinder(0.01, 0.01, 0.19, 8)} material={kit.brass} rotation={[Math.PI / 2, 0, 0]} position={[side * (reach - 0.22), 2.96, 0.095]} />
          <mesh geometry={sphere(0.038, 14)} material={kit.brass} position={[side * (reach + 0.12), 2.96, 0.19]} />
        </group>
      ))}
      <mesh geometry={cylinder(0.016, 0.016, reach * 2 + 0.2, 12)} material={kit.brass} rotation={[0, 0, Math.PI / 2]} position={[0, 2.96, 0.19]} />
    </group>
  )
}

const TREES: { x: number; z: number; height: number; kind: "oak" | "birch" | "pine" }[] = [
  { x: -6.5, z: -16.5, height: 9, kind: "pine" },
  { x: 7.5, z: -15, height: 8.5, kind: "oak" },
  { x: -0.6, z: -12.5, height: 9.5, kind: "pine" },
  { x: 3.6, z: -9.5, height: 7.2, kind: "oak" },
  { x: -3.4, z: -8, height: 7.8, kind: "pine" },
  { x: 2, z: -6, height: 5.4, kind: "birch" },
  { x: -1.9, z: -4.6, height: 6.4, kind: "oak" },
  { x: 4.6, z: -4.2, height: 6.2, kind: "birch" },
  { x: -5.2, z: -3.8, height: 6.8, kind: "oak" },
]

// The view beyond the window, painted on layered planes from far to near.
function Outside({ kit }: { kit: Kit }) {
  const ground = -0.25
  return (
    <OnWall side="north">
      <mesh geometry={plane(120, 48)} material={kit.outside.sky} position={[0, 12, -44]} />
      <mesh geometry={plane(80, 13)} material={kit.outside.far} position={[0, ground + 6.2, -30]} />
      <mesh geometry={plane(52, 12)} material={kit.outside.mid} position={[0, ground + 5.7, -20]} />
      <mesh geometry={plane(80, 46)} material={kit.outside.lawn} rotation={[-Math.PI / 2, 0, 0]} position={[0, ground, -23]} />
      {TREES.map((tree) => {
        const width = tree.height * (512 / 768)
        return (
          <mesh
            key={`${tree.x}-${tree.z}`}
            geometry={plane(width, tree.height)}
            material={kit.outside[tree.kind]}
            position={[tree.x, ground + tree.height / 2, tree.z]}
          />
        )
      })}
      <mesh geometry={plane(18, 1.2)} material={kit.outside.hedge} position={[0, ground + 0.6, -2.6]} />
    </OnWall>
  )
}

function Entry({
  kit,
  phase,
  reduced,
  onLeave,
}: {
  kit: Kit
  phase: Phase
  reduced: boolean
  onLeave: () => void
}) {
  const swing = useRef<Group>(null)
  const amount = useRef(0)
  const enabled = phase === "office"
  const leaving = phase === "fromOffice"
  const leaf = leafSize(ENTRY.width, ENTRY.height)
  useFrame((_, delta) => {
    const goal = leaving && !reduced ? 1 : 0
    amount.current = goal ? Math.min(1, amount.current + delta / 0.55) : 0
    if (swing.current) swing.current.rotation.y = amount.current * amount.current * (3 - 2 * amount.current) * 1.2
  })
  const leave = (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
    if (enabled) onLeave()
  }
  return (
    <OnWall side="west">
      <group position={[-ENTRY.z, 0, 0]}>
        <DoorFrame width={ENTRY.width} height={ENTRY.height} depth={WALL} kit={kit} />
        <group ref={swing} position={[-ENTRY.width / 2 + 0.026, 0.03, -0.03]}>
          <DoorLeaf width={leaf.width} height={leaf.height} kit={kit} plate={{ title: "HALL", subtitle: "AMPHITHEATER" }} />
        </group>
        <Passage width={ENTRY.width} depth={1.3} wall={WALL} kit={kit} />
        <group position={[ENTRY.width / 2 + 0.42, 1.9, 0]}>
          <Sconce kit={kit} intensity={2.2} />
        </group>
        <mesh
          geometry={plainBox(ENTRY.width + 0.3, ENTRY.height + 0.4, 0.34)}
          material={kit.hit}
          position={[0, (ENTRY.height + 0.4) / 2, 0.15]}
          onClick={leave}
          onPointerOver={(event) => {
            event.stopPropagation()
            if (enabled) setCursor("pointer")
          }}
          onPointerOut={() => setCursor("auto")}
        />
      </group>
    </OnWall>
  )
}

function Drawer({ w, h, position, kit }: { w: number; h: number; position: Vec3; kit: Kit }) {
  return (
    <group position={position}>
      <mesh geometry={woodBox(w, h, 0.018, "x")} material={kit.desk} position={[0, 0, 0.009]} castShadow />
      <mesh geometry={mouldingRing(w - 0.05, h - 0.05, 0.008, 0.002)} material={kit.walnut} position={[0, 0, 0.018]} />
      <mesh geometry={roundBox(0.12, 0.028, 0.006, 0.003)} material={kit.brassAged} position={[0, 0, 0.021]} />
      <mesh geometry={cylinder(0.006, 0.006, 0.1, 10)} material={kit.brass} rotation={[0, 0, Math.PI / 2]} position={[0, -0.006, 0.04]} />
      {[-0.045, 0.045].map((x) => (
        <mesh key={x} geometry={cylinder(0.005, 0.005, 0.02, 8)} material={kit.brass} rotation={[Math.PI / 2, 0, 0]} position={[x, -0.006, 0.03]} />
      ))}
    </group>
  )
}

const TOP = 0.78

function Desk({ kit }: { kit: Kit }) {
  const width = 2.1
  const depth = 0.96
  const pedestal = { x: 0.71, w: 0.52, d: 0.86 }
  const back = -pedestal.d / 2
  const front = pedestal.d / 2
  return (
    <group position={[OFFICE_DESK.x, 0, OFFICE_DESK.z]}>
      <mesh geometry={woodBox(width, 0.045, depth, "x")} material={kit.desk} position={[0, TOP - 0.0225, 0]} castShadow receiveShadow />
      <mesh geometry={woodBox(width - 0.05, 0.025, depth - 0.05, "x")} material={kit.walnutDark} position={[0, TOP - 0.0575, 0]} castShadow />
      <mesh geometry={plainBox(1.5, 0.002, 0.56)} material={kit.inlay} position={[0, TOP + 0.001, -0.08]} receiveShadow />
      {[-1, 1].map((side) => (
        <group key={side} position={[side * pedestal.x, 0, 0]}>
          <mesh geometry={woodBox(pedestal.w + 0.04, 0.07, pedestal.d + 0.04, "x")} material={kit.walnutDark} position={[0, 0.035, 0]} castShadow receiveShadow />
          <mesh geometry={woodBox(pedestal.w, 0.64, pedestal.d)} material={kit.walnut} position={[0, 0.39, 0]} castShadow receiveShadow />
          <RaisedPanel w={pedestal.w - 0.12} h={0.5} position={[0, 0.39, front]} material={kit.desk} />
          <group position={[0, 0, back]} rotation={[0, Math.PI, 0]}>
            <Drawer w={pedestal.w - 0.05} h={0.19} position={[0, 0.195, 0]} kit={kit} />
            <Drawer w={pedestal.w - 0.05} h={0.18} position={[0, 0.395, 0]} kit={kit} />
            <Drawer w={pedestal.w - 0.05} h={0.17} position={[0, 0.585, 0]} kit={kit} />
          </group>
          {[-1, 1].map((end) => (
            <group key={end} position={[end * (pedestal.w / 2), 0, 0]} rotation={[0, (end * Math.PI) / 2, 0]}>
              <RaisedPanel w={pedestal.d - 0.16} h={0.48} position={[0, 0.39, 0]} material={kit.walnut} />
            </group>
          ))}
        </group>
      ))}
      <mesh geometry={woodBox(0.9, 0.5, 0.025, "x")} material={kit.walnut} position={[0, 0.46, 0.3]} castShadow receiveShadow />
      {[-0.215, 0.215].map((x) => (
        <RaisedPanel key={x} w={0.34} h={0.34} position={[x, 0.46, 0.3125]} material={kit.desk} />
      ))}
      <mesh geometry={woodBox(0.9, 0.09, 0.02, "x")} material={kit.walnut} position={[0, 0.665, front - 0.01]} castShadow />
      <group position={[0, 0, back]} rotation={[0, Math.PI, 0]}>
        <Drawer w={0.86} h={0.08} position={[0, 0.665, 0]} kit={kit} />
      </group>
      <DeskItems kit={kit} />
    </group>
  )
}

function DeskItems({ kit }: { kit: Kit }) {
  const books = useMemo(
    () => [
      new MeshStandardMaterial({ color: "#26344f", roughness: 0.6 }),
      new MeshStandardMaterial({ color: "#5d1f24", roughness: 0.6 }),
      new MeshStandardMaterial({ color: "#2f4632", roughness: 0.6 }),
    ],
    [],
  )
  const y = TOP + 0.002
  return (
    <group>
      <BankerLamp kit={kit} position={[-0.74, y, -0.22]} />
      <group position={[0, y, 0.36]}>
        <mesh geometry={woodBox(0.46, 0.03, 0.085, "x")} material={kit.walnutDark} position={[0, 0.015, 0]} castShadow />
        <group position={[0, 0.07, 0]} rotation={[-0.3, 0, 0]}>
          <mesh geometry={roundBox(0.42, 0.085, 0.012, 0.003)} material={kit.brass} castShadow />
          <Suspense fallback={null}>
            <Text font={SERIF_FONT} position={[0, 0.012, 0.0065]} fontSize={0.042} color="#2c1a0c" anchorX="center" anchorY="middle">
              Camilia
            </Text>
            <Text
              font={SERIF_FONT}
              position={[0, -0.026, 0.0065]}
              fontSize={0.0165}
              letterSpacing={0.32}
              color="#3a2410"
              anchorX="center"
              anchorY="middle"
            >
              PROVISEUR
            </Text>
          </Suspense>
        </group>
      </group>
      <mesh geometry={roundBox(0.44, 0.014, 0.31, 0.005)} material={kit.leatherDark} position={[-0.02, y + 0.007, -0.1]} rotation={[0, 0.04, 0]} castShadow receiveShadow />
      <mesh geometry={plainBox(0.21, 0.002, 0.29)} material={kit.paper} position={[0.02, y + 0.015, -0.1]} rotation={[0, 0.1, 0]} receiveShadow />
      <group position={[0.16, y + 0.022, -0.06]} rotation={[0, -0.5, Math.PI / 2]}>
        <mesh geometry={cylinder(0.0055, 0.0045, 0.13, 10)} material={kit.iron} />
        <mesh geometry={cylinder(0.006, 0.006, 0.02, 10)} material={kit.brass} position={[0, 0.03, 0]} />
      </group>
      <group position={[0.36, y, -0.3]}>
        <mesh geometry={woodBox(0.24, 0.024, 0.12, "x")} material={kit.marble} position={[0, 0.012, 0]} castShadow receiveShadow />
        {[-0.06, 0.06].map((x) => (
          <group key={x} position={[x, 0.024, 0]}>
            <mesh geometry={cylinder(0.022, 0.027, 0.045, 16)} material={kit.glass} position={[0, 0.0225, 0]} />
            <mesh geometry={cylinder(0.018, 0.022, 0.03, 16)} material={kit.voidDark} position={[0, 0.016, 0]} />
            <mesh geometry={cylinder(0.016, 0.018, 0.012, 16)} material={kit.brass} position={[0, 0.051, 0]} />
          </group>
        ))}
        <group position={[0, 0.06, -0.02]} rotation={[0.6, 0, 0.25]}>
          <mesh geometry={cylinder(0.005, 0.004, 0.15, 10)} material={kit.iron} />
          <mesh geometry={cylinder(0.0055, 0.0055, 0.03, 10)} material={kit.brass} position={[0, 0.06, 0]} />
        </group>
      </group>
      <group position={[-0.4, y, -0.3]} rotation={[0, 0.18, 0]}>
        <mesh geometry={roundBox(0.24, 0.04, 0.17, 0.004)} material={books[0]} position={[0, 0.02, 0]} castShadow />
        <mesh geometry={roundBox(0.22, 0.035, 0.16, 0.004)} material={books[1]} position={[0.01, 0.0575, 0.005]} rotation={[0, -0.12, 0]} castShadow />
        <mesh geometry={roundBox(0.2, 0.03, 0.145, 0.004)} material={books[2]} position={[-0.005, 0.09, 0]} rotation={[0, 0.08, 0]} castShadow />
        <mesh geometry={plainBox(0.002, 0.03, 0.14)} material={kit.paper} position={[0.101, 0.09, 0]} rotation={[0, 0.08, 0]} />
      </group>
      <Bonsai kit={kit} position={[0.7, y, -0.14]} />
    </group>
  )
}

function BankerLamp({ kit, position }: { kit: Kit; position: Vec3 }) {
  const half = useMemo(() => {
    const shell = shared("banker-shade", () => new CylinderGeometry(0.075, 0.075, 0.34, 24, 1, true, 0, Math.PI))
    const cap = shared("banker-cap", () => new CircleGeometry(0.075, 20, 0, Math.PI))
    return { shell, cap }
  }, [])
  return (
    <group position={position} rotation={[0, 0.35, 0]}>
      <mesh geometry={cylinder(0.07, 0.085, 0.024, 28)} material={kit.brass} position={[0, 0.012, 0]} castShadow />
      <mesh geometry={cylinder(0.012, 0.014, 0.3, 12)} material={kit.brass} position={[0, 0.17, 0]} castShadow />
      <mesh geometry={cylinder(0.008, 0.008, 0.07, 10)} material={kit.brass} position={[0, 0.34, 0.03]} rotation={[Math.PI / 2, 0, 0]} />
      <group position={[0, 0.355, 0.06]}>
        <mesh geometry={half.shell} material={kit.greenGlass} rotation={[0, 0, Math.PI / 2]} castShadow />
        {[-1, 1].map((side) => (
          <mesh key={side} geometry={half.cap} material={kit.greenGlass} position={[side * 0.17, 0, 0]} rotation={[0, side * (Math.PI / 2), 0]} />
        ))}
        <mesh geometry={sphere(0.022, 12)} material={kit.shade} position={[0, -0.01, 0]} />
        <mesh geometry={cylinder(0.0015, 0.0015, 0.1, 4)} material={kit.brass} position={[0.08, -0.07, 0.03]} />
        <pointLight position={[0, -0.06, 0]} intensity={2.4} distance={2.6} decay={2} color="#ffd6a0" />
      </group>
    </group>
  )
}

const BONSAI_TRUNK = new CatmullRomCurve3([
  new Vector3(-0.03, 0.06, 0),
  new Vector3(-0.036, 0.105, 0.006),
  new Vector3(0.0, 0.155, 0.0),
  new Vector3(0.032, 0.2, -0.01),
  new Vector3(0.012, 0.25, 0.0),
  new Vector3(-0.02, 0.29, 0.006),
])

const BONSAI_BRANCHES: [Vector3, Vector3, Vector3][] = [
  [new Vector3(0, 0.155, 0), new Vector3(0.06, 0.175, 0.012), new Vector3(0.115, 0.19, 0.02)],
  [new Vector3(0.03, 0.2, -0.01), new Vector3(-0.035, 0.22, -0.02), new Vector3(-0.1, 0.228, -0.012)],
  [new Vector3(0.012, 0.25, 0), new Vector3(0.06, 0.268, -0.028), new Vector3(0.085, 0.276, -0.05)],
  [new Vector3(0.02, 0.21, 0), new Vector3(0.035, 0.225, 0.04), new Vector3(0.03, 0.236, 0.065)],
]

const BONSAI_PADS: { c: Vec3; r: number }[] = [
  { c: [0.12, 0.205, 0.02], r: 0.07 },
  { c: [-0.105, 0.243, -0.012], r: 0.062 },
  { c: [0.09, 0.29, -0.05], r: 0.05 },
  { c: [-0.02, 0.312, 0.006], r: 0.058 },
  { c: [0.03, 0.25, 0.068], r: 0.04 },
]

function Bonsai({ kit, position }: { kit: Kit; position: Vec3 }) {
  const foliage = useMemo(() => {
    const random = rng(77)
    const greens = ["#16301b", "#1f3d22", "#2a4f2b", "#386434", "#4a7a3e"]
    const items: Instance[] = []
    for (const pad of BONSAI_PADS) {
      const count = Math.round(pad.r * 700)
      for (let i = 0; i < count; i += 1) {
        const a = random() * Math.PI * 2
        const d = Math.sqrt(random())
        const s = 0.0065 + random() * 0.0055
        const dome = Math.sqrt(1 - d * d)
        const top = Math.min(1, Math.max(0, dome * 0.8 + (random() - 0.5) * 0.5))
        items.push({
          position: [
            pad.c[0] + Math.cos(a) * d * pad.r,
            pad.c[1] + (top - 0.35) * 0.03,
            pad.c[2] + Math.sin(a) * d * pad.r * 0.8,
          ],
          scale: [s * 1.4, s * 0.6, s * 1.1],
          rotation: [random() * 0.6, random() * 3, random() * 0.6],
          color: greens[Math.min(greens.length - 1, Math.floor(top * greens.length))],
        })
      }
    }
    return items
  }, [])
  const blob = useMemo(() => shared("bonsai-blob", () => new IcosahedronGeometry(1, 1)), [])
  return (
    <group position={position} rotation={[0, -0.4, 0]}>
      {[
        [-0.11, -0.065],
        [0.11, -0.065],
        [-0.11, 0.065],
        [0.11, 0.065],
      ].map(([x, z]) => (
        <mesh key={`${x}-${z}`} geometry={plainBox(0.03, 0.012, 0.02)} material={kit.pot} position={[x, 0.006, z]} />
      ))}
      <mesh geometry={roundBox(0.27, 0.05, 0.18, 0.008)} material={kit.pot} position={[0, 0.037, 0]} castShadow receiveShadow />
      <mesh geometry={roundBox(0.28, 0.01, 0.19, 0.004)} material={kit.pot} position={[0, 0.062, 0]} />
      <mesh geometry={plainBox(0.25, 0.006, 0.16)} material={kit.soil} position={[0, 0.064, 0]} />
      {[
        [-0.07, 0.03, 0.035],
        [0.06, -0.04, 0.03],
        [0.09, 0.04, 0.022],
      ].map(([x, z, r]) => (
        <mesh key={`${x}-${z}`} geometry={sphere(1, 10)} material={kit.moss} position={[x, 0.066, z]} scale={[r, 0.008, r * 0.8]} />
      ))}
      <mesh geometry={cylinder(0.016, 0.03, 0.03, 10)} material={kit.bark} position={[-0.03, 0.078, 0]} />
      <mesh geometry={tube("bonsai-trunk", () => ({ curve: BONSAI_TRUNK, radius: 0.021, taper: 0.38 }))} material={kit.bark} castShadow />
      {BONSAI_BRANCHES.map((points, i) => (
        <mesh
          key={i}
          geometry={tube(`bonsai-branch-${i}`, () => ({ curve: new CatmullRomCurve3(points), radius: 0.0065, taper: 0.45 }))}
          material={kit.bark}
          castShadow
        />
      ))}
      <Instances geometry={blob} material={kit.foliage} items={foliage} shadows />
    </group>
  )
}

function PrincipalChair({ kit }: { kit: Kit }) {
  const buttons = useMemo(() => buttonGrid(4, 5, 0.42, 0.62, 0.071), [])
  const tuft = useMemo(() => shared("tuft", () => new IcosahedronGeometry(0.009, 1)), [])
  return (
    <group position={[OFFICE_DESK.x, 0, OFFICE_DESK.z - 0.86]} rotation={[0, 0.06, 0]}>
      <mesh geometry={cylinder(0.04, 0.055, 0.05, 16)} material={kit.iron} position={[0, 0.085, 0]} />
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2
        return (
          <group key={i} rotation={[0, a, 0]}>
            <mesh geometry={roundBox(0.3, 0.035, 0.05, 0.012)} material={kit.iron} position={[0.16, 0.075, 0]} rotation={[0, 0, -0.12]} castShadow />
            <mesh geometry={sphere(0.026, 12)} material={kit.iron} position={[0.3, 0.026, 0]} />
          </group>
        )
      })}
      <mesh geometry={cylinder(0.026, 0.026, 0.24, 12)} material={kit.brassAged} position={[0, 0.22, 0]} />
      <mesh geometry={woodBox(0.4, 0.03, 0.38)} material={kit.iron} position={[0, 0.355, 0]} />
      <mesh geometry={roundBox(0.62, 0.14, 0.56, 0.05)} material={kit.leather} position={[0, 0.44, 0.02]} castShadow receiveShadow />
      <group position={[0, 0.98, -0.25]} rotation={[-0.1, 0, 0]}>
        <mesh geometry={roundBox(0.62, 0.9, 0.14, 0.06)} material={kit.leather} castShadow receiveShadow />
        <Instances geometry={tuft} material={kit.button} items={buttons} />
        {[-1, 1].map((side) => (
          <mesh key={side} geometry={roundBox(0.1, 0.5, 0.22, 0.045)} material={kit.leather} position={[side * 0.31, 0.12, 0.06]} castShadow />
        ))}
        <mesh geometry={cylinder(0.065, 0.065, 0.62, 18)} material={kit.leather} rotation={[0, 0, Math.PI / 2]} position={[0, 0.44, 0.01]} />
      </group>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.34, 0, 0]}>
          <mesh geometry={roundBox(0.1, 0.09, 0.5, 0.04)} material={kit.leather} position={[0, 0.67, 0.0]} castShadow />
          <mesh geometry={roundBox(0.06, 0.16, 0.08, 0.02)} material={kit.leatherDark} position={[0, 0.56, 0.12]} />
        </group>
      ))}
    </group>
  )
}

function Armchair({
  chair,
  kit,
  enabled,
  active,
  onSit,
}: {
  chair: (typeof OFFICE_CHAIRS)[number]
  kit: Kit
  enabled: boolean
  active: boolean
  onSit: (id: string) => void
}) {
  const leather = active ? kit.leatherActive : kit.leather
  const buttons = useMemo(() => buttonGrid(4, 2, 0.5, 0.3, 0.078), [])
  const tuft = useMemo(() => shared("tuft", () => new IcosahedronGeometry(0.009, 1)), [])
  const choose = (event: { stopPropagation: () => void }) => {
    event.stopPropagation()
    if (enabled) onSit(chair.id)
  }
  return (
    <group position={[chair.x, 0, chair.z]} rotation={[0, chair.turn, 0]}>
      {[
        [-0.27, -0.25],
        [0.27, -0.25],
        [-0.27, 0.25],
        [0.27, 0.25],
      ].map(([x, z]) => (
        <group key={`${x}-${z}`} position={[x, 0, z]}>
          <mesh geometry={cylinder(0.024, 0.016, 0.16, 14)} material={kit.walnutDark} position={[0, 0.09, 0]} castShadow />
          <mesh geometry={cylinder(0.017, 0.017, 0.02, 14)} material={kit.brass} position={[0, 0.01, 0]} />
        </group>
      ))}
      <mesh geometry={roundBox(0.68, 0.2, 0.66, 0.04)} material={leather} position={[0, 0.27, 0]} castShadow receiveShadow />
      <mesh geometry={roundBox(0.48, 0.1, 0.52, 0.045)} material={leather} position={[0, 0.41, -0.05]} castShadow receiveShadow />
      <group position={[0, 0.64, 0.26]} rotation={[0.14, 0, 0]}>
        <mesh geometry={roundBox(0.68, 0.52, 0.15, 0.05)} material={leather} castShadow receiveShadow />
        <group rotation={[0, Math.PI, 0]}>
          <Instances geometry={tuft} material={kit.button} items={buttons} />
        </group>
      </group>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 0.285, 0, 0]}>
          <mesh geometry={roundBox(0.11, 0.26, 0.62, 0.04)} material={leather} position={[0, 0.45, 0]} castShadow />
          <mesh geometry={cylinder(0.062, 0.062, 0.64, 18)} material={leather} rotation={[Math.PI / 2, 0, 0]} position={[side * 0.012, 0.585, 0]} castShadow />
        </group>
      ))}
      <mesh geometry={plainBox(0.78, 1.0, 0.78)} material={kit.hit} position={[0, 0.5, 0]} onClick={choose} onPointerOver={(event) => {
        event.stopPropagation()
        if (enabled) setCursor("pointer")
      }} onPointerOut={() => setCursor("auto")} />
    </group>
  )
}

function Credenza({ kit }: { kit: Kit }) {
  const depth = 0.46
  const z = RAIL + depth / 2
  return (
    <OnWall side="north">
      <group position={[0, 0, z]}>
        <mesh geometry={woodBox(2.24, 0.08, depth + 0.02, "x")} material={kit.walnutDark} position={[0, 0.04, 0]} castShadow receiveShadow />
        <mesh geometry={woodBox(2.2, 0.6, depth, "x")} material={kit.walnut} position={[0, 0.38, 0]} castShadow receiveShadow />
        <mesh geometry={woodBox(2.28, 0.035, depth + 0.04, "x")} material={kit.desk} position={[0, 0.6975, 0.01]} castShadow receiveShadow />
        {[
          [-0.825, 0.19],
          [-0.275, -0.19],
          [0.275, 0.19],
          [0.825, -0.19],
        ].map(([x, knob]) => (
          <group key={x}>
            <RaisedPanel w={0.44} h={0.44} position={[x, 0.38, depth / 2]} material={kit.walnut} />
            <mesh geometry={sphere(0.014, 12)} material={kit.brass} position={[x + knob, 0.4, depth / 2 + 0.04]} />
          </group>
        ))}
        <group position={[-0.62, 0.715, 0.02]} rotation={[-0.12, 0.2, 0]}>
          <mesh geometry={mouldingRing(0.13, 0.17, 0.018, 0.004)} material={kit.gilt} position={[0, 0.11, 0]} castShadow />
          <mesh geometry={plainBox(0.13, 0.17, 0.004)} material={kit.paper} position={[0, 0.11, 0.004]} />
        </group>
        <group position={[0.52, 0.715, 0.04]} rotation={[-0.12, -0.25, 0]}>
          <mesh geometry={mouldingRing(0.17, 0.12, 0.016, 0.004)} material={kit.walnutDark} position={[0, 0.085, 0]} castShadow />
          <mesh geometry={plainBox(0.17, 0.12, 0.004)} material={kit.paper} position={[0, 0.085, 0.004]} />
        </group>
        <mesh geometry={lathe("vase", [
          [0, 0],
          [0.05, 0.004],
          [0.07, 0.06],
          [0.055, 0.16],
          [0.03, 0.2],
          [0.038, 0.23],
        ])} material={kit.ceramic} position={[0.05, 0.715, 0.02]} castShadow />
      </group>
    </OnWall>
  )
}

const BOOK_PALETTE = [
  "#5c1a22",
  "#6e2433",
  "#1d2f4f",
  "#24345a",
  "#1e3a2c",
  "#2f4a38",
  "#7a5a2a",
  "#a07a3c",
  "#3a2418",
  "#14110f",
  "#5a3a28",
  "#c4b08a",
  "#3d2a4a",
  "#8a3a28",
  "#1a3a42",
]

type Book = Instance & { bands: boolean; label: string | null }

function buildBooks(levels: number[], bays: [number, number][], depth: number) {
  const random = rng(101)
  const books: Book[] = []
  const extras: { kind: "stack" | "vase" | "frame" | "cup"; x: number; y: number }[] = []
  const pushBook = (x: number, y: number, t: number, h: number, d: number, lean = 0, lying = false) => {
    const color = BOOK_PALETTE[Math.floor(random() * BOOK_PALETTE.length)]
    const z = depth - 0.03 - d / 2
    books.push({
      position: [x, y, z],
      rotation: [0, 0, lying ? Math.PI / 2 : lean],
      scale: lying ? [t, h, d] : [t, h, d],
      color,
      bands: random() < 0.5,
      label: random() < 0.3 ? (random() < 0.5 ? "#e8dcc0" : "#141210") : null,
    })
  }
  levels.forEach((shelf, level) => {
    bays.forEach(([x0, x1], bay) => {
      const slot = (level * 3 + bay) % 5
      let start = x0 + 0.012
      let end = x1 - 0.012
      if (slot === 1) {
        let sy = shelf
        for (let i = 0; i < 3; i += 1) {
          const t = 0.03 + random() * 0.02
          const h = 0.22 + random() * 0.05
          pushBook(end - 0.14, sy + t / 2, h, t, 0.17 + random() * 0.04, 0, true)
          sy += t
        }
        extras.push({ kind: level % 2 === 0 ? "cup" : "vase", x: end - 0.14, y: sy })
        end -= 0.3
      } else if (slot === 3) {
        extras.push({ kind: "frame", x: start + 0.1, y: shelf })
        start += 0.24
      }
      let x = start
      let previous = 0
      while (x < end - 0.025) {
        const t = 0.022 + random() * 0.04
        const h = 0.2 + random() * 0.13
        const d = 0.17 + random() * 0.07
        if (x + t > end) break
        if (previous > 6 && random() < 0.12 && x + 0.12 < end) {
          const a = 0.22 + random() * 0.14
          const lean = Math.min(h, 0.27)
          const bx = x + t * Math.cos(a) + lean * Math.sin(a)
          pushBook(
            bx - ((t / 2) * Math.cos(a) + (lean / 2) * Math.sin(a)),
            shelf - ((t / 2) * Math.sin(a) - (lean / 2) * Math.cos(a)),
            t,
            lean,
            d,
            a,
          )
          x = bx + 0.05 + random() * 0.05
          previous = 0
          continue
        }
        pushBook(x + t / 2, shelf + h / 2, t, h, d)
        x += t + 0.0015
        previous += 1
      }
    })
  })
  return { books, extras }
}

const SHELF = (() => {
  const side = 0.045
  const inner = BOOKCASE.width - side * 2
  const bayWidth = (inner - 0.06) / 3
  const bays: [number, number][] = [0, 1, 2].map((i) => {
    const x0 = -inner / 2 + i * (bayWidth + 0.03)
    return [x0, x0 + bayWidth]
  })
  return { side, inner, bayWidth, bays, height: 2.72, levels: [0.88, 1.314, 1.724, 2.134] }
})()

function Bookcase({ kit }: { kit: Kit }) {
  const { width, depth } = BOOKCASE
  const { side, inner, bayWidth, bays, height, levels } = SHELF
  const { books, spines, extras } = useMemo(() => {
    const built = buildBooks(levels, bays, depth)
    const spines: Instance[] = []
    for (const book of built.books) {
      const [t, h, d] = book.scale ?? [1, 1, 1]
      const a = book.rotation?.[2] ?? 0
      if (Math.abs(a - Math.PI / 2) < 0.01) continue
      const local = (oy: number): Vec3 => [book.position[0] - oy * Math.sin(a), book.position[1] + oy * Math.cos(a), book.position[2] + d / 2 + 0.0008]
      if (book.bands) {
        for (const oy of [h * 0.38, -h * 0.38]) {
          spines.push({ position: local(oy), rotation: [0, 0, a], scale: [t * 0.9, 0.007, 0.002], color: "#c9a457" })
        }
      }
      if (book.label) spines.push({ position: local(h * 0.16), rotation: [0, 0, a], scale: [t * 0.72, 0.045, 0.002], color: book.label })
    }
    return { books: built.books, spines, extras: built.extras }
  }, [levels, bays, depth])
  const unit = plainBox(1, 1, 1)
  return (
    <OnWall side="east">
      <group position={[BOOKCASE.z, 0, 0]}>
        <mesh geometry={woodBox(width, height - 0.1, 0.02, "x")} material={kit.walnutDark} position={[0, height / 2, 0.01]} receiveShadow />
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh geometry={woodBox(side, height, depth)} material={kit.walnut} position={[s * (width / 2 - side / 2), height / 2, depth / 2]} castShadow receiveShadow />
            <mesh geometry={woodBox(0.07, height - 0.32, 0.018)} material={kit.walnut} position={[s * (width / 2 - 0.035), height / 2 - 0.02, depth + 0.009]} castShadow />
          </group>
        ))}
        {[1, 2].map((i) => (
          <mesh
            key={i}
            geometry={woodBox(0.03, 2.55 - 0.9, depth - 0.03)}
            material={kit.walnut}
            position={[-inner / 2 + i * (bayWidth + 0.03) - 0.015, (2.55 + 0.9) / 2, (depth - 0.03) / 2 + 0.02]}
            castShadow
            receiveShadow
          />
        ))}
        <mesh geometry={woodBox(width + 0.02, 0.1, depth + 0.02, "x")} material={kit.walnutDark} position={[0, 0.05, (depth + 0.02) / 2]} castShadow receiveShadow />
        <mesh geometry={woodBox(inner, 0.76, 0.02, "x")} material={kit.walnut} position={[0, 0.48, depth - 0.03]} receiveShadow />
        {bays.flatMap(([x0, x1]) =>
          [0, 1].map((half) => {
            const w = (x1 - x0) / 2
            const cx = x0 + w * (half + 0.5)
            return (
              <group key={`${x0}-${half}`} position={[cx, 0.48, depth - 0.02]}>
                <mesh geometry={woodBox(w - 0.008, 0.7, 0.02)} material={kit.walnut} position={[0, 0, 0.01]} castShadow receiveShadow />
                <RaisedPanel w={w - 0.12} h={0.54} position={[0, 0, 0.02]} material={kit.walnut} />
                <mesh geometry={sphere(0.013, 12)} material={kit.brass} position={[half === 0 ? w / 2 - 0.04 : -w / 2 + 0.04, 0.05, 0.06]} />
              </group>
            )
          }),
        )}
        <mesh geometry={woodBox(width + 0.02, 0.04, depth + 0.04, "x")} material={kit.desk} position={[0, 0.86, (depth + 0.04) / 2]} castShadow receiveShadow />
        {levels.slice(1).map((y) => (
          <mesh key={y} geometry={woodBox(inner, 0.028, depth - 0.03, "x")} material={kit.walnut} position={[0, y - 0.014, (depth - 0.03) / 2 + 0.02]} castShadow receiveShadow />
        ))}
        <mesh geometry={woodBox(width, 0.03, depth, "x")} material={kit.walnut} position={[0, 2.565, depth / 2]} castShadow />
        <mesh geometry={woodBox(width + 0.06, 0.12, depth + 0.04, "x")} material={kit.walnutDark} position={[0, 2.64, (depth + 0.04) / 2]} castShadow />
        <mesh geometry={woodBox(width + 0.1, 0.04, depth + 0.07, "x")} material={kit.walnut} position={[0, 2.72, (depth + 0.07) / 2]} castShadow />
        <Instances geometry={unit} material={kit.book} items={books} shadows />
        <Instances geometry={unit} material={kit.book} items={spines} />
        {extras.map((item) => (
          <ShelfObject key={`${item.kind}-${item.x}-${item.y}`} kit={kit} kind={item.kind} position={[item.x, item.y, depth * 0.52]} />
        ))}
      </group>
    </OnWall>
  )
}

function ShelfObject({ kit, kind, position }: { kit: Kit; kind: "stack" | "vase" | "frame" | "cup"; position: Vec3 }) {
  if (kind === "cup") {
    return (
      <group position={position}>
        <mesh geometry={cylinder(0.03, 0.035, 0.02, 16)} material={kit.walnutDark} position={[0, 0.01, 0]} />
        <mesh geometry={lathe("cup", [
          [0, 0],
          [0.012, 0.0],
          [0.01, 0.05],
          [0.03, 0.07],
          [0.045, 0.12],
          [0.042, 0.125],
        ])} material={kit.brass} position={[0, 0.02, 0]} castShadow />
      </group>
    )
  }
  if (kind === "vase") {
    return (
      <mesh geometry={lathe("small-vase", [
        [0, 0],
        [0.035, 0.002],
        [0.05, 0.05],
        [0.03, 0.13],
        [0.022, 0.15],
        [0.028, 0.16],
      ])} material={kit.ceramic} position={position} castShadow />
    )
  }
  return (
    <group position={position} rotation={[-0.14, 0, 0]}>
      <mesh geometry={mouldingRing(0.12, 0.16, 0.016, 0.004)} material={kit.gilt} position={[0, 0.1, 0]} castShadow />
      <mesh geometry={plainBox(0.12, 0.16, 0.004)} material={kit.marble} position={[0, 0.1, 0.004]} />
    </group>
  )
}

function Sofa({ kit }: { kit: Kit }) {
  const length = 2.0
  const depth = 0.86
  const back = useMemo(() => buttonGrid(10, 2, 1.62, 0.26, 0.101), [])
  const tuft = useMemo(() => shared("tuft", () => new IcosahedronGeometry(0.009, 1)), [])
  return (
    <OnWall side="west">
      <group position={[0.9, 0, RAIL + depth / 2 + 0.02]}>
        {[
          [-0.92, -0.36],
          [0.92, -0.36],
          [-0.92, 0.36],
          [0.92, 0.36],
        ].map(([x, z]) => (
          <mesh key={`${x}-${z}`} geometry={cylinder(0.034, 0.026, 0.1, 14)} material={kit.walnutDark} position={[x, 0.05, z]} castShadow />
        ))}
        <mesh geometry={roundBox(length, 0.28, depth, 0.05)} material={kit.leather} position={[0, 0.24, 0]} castShadow receiveShadow />
        {[-0.44, 0.44].map((x) => (
          <mesh key={x} geometry={roundBox(0.86, 0.12, 0.6, 0.05)} material={kit.leather} position={[x, 0.43, 0.09]} castShadow receiveShadow />
        ))}
        <group position={[0, 0.62, -0.33]}>
          <mesh geometry={roundBox(length, 0.44, 0.2, 0.07)} material={kit.leather} castShadow receiveShadow />
          <Instances geometry={tuft} material={kit.button} items={back} />
          <mesh geometry={cylinder(0.1, 0.1, length, 20)} material={kit.leather} rotation={[0, 0, Math.PI / 2]} position={[0, 0.2, -0.01]} castShadow />
        </group>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * (length / 2 - 0.1), 0, 0]}>
            <mesh geometry={roundBox(0.2, 0.42, depth, 0.07)} material={kit.leather} position={[0, 0.55, 0]} castShadow />
            <mesh geometry={cylinder(0.1, 0.1, depth, 20)} material={kit.leather} rotation={[Math.PI / 2, 0, 0]} position={[s * 0.03, 0.76, 0]} castShadow />
          </group>
        ))}
      </group>
    </OnWall>
  )
}

function Globe({ kit }: { kit: Kit }) {
  return (
    <group position={[-HX + 0.75, 0, -HZ + 0.8]} rotation={[0, 0.6, 0]}>
      {[0, 1, 2].map((i) => (
        <group key={i} rotation={[0, (i / 3) * Math.PI * 2, 0]}>
          <mesh geometry={woodBox(0.3, 0.035, 0.05, "x")} material={kit.walnut} position={[0.13, 0.04, 0]} rotation={[0, 0, 0.18]} castShadow />
          <mesh geometry={sphere(0.02, 10)} material={kit.brass} position={[0.275, 0.015, 0]} />
        </group>
      ))}
      <mesh geometry={lathe("globe-column", [
        [0.0, 0.0],
        [0.05, 0.0],
        [0.035, 0.08],
        [0.025, 0.2],
        [0.04, 0.3],
        [0.025, 0.42],
        [0.06, 0.5],
        [0.07, 0.52],
      ])} material={kit.walnut} position={[0, 0.06, 0]} castShadow />
      <group position={[0, 0.9, 0]}>
        <mesh geometry={torus(0.31, 0.014)} material={kit.walnut} rotation={[Math.PI / 2, 0, 0]} castShadow />
        <group rotation={[0, 0, 0.41]}>
          <mesh geometry={sphere(0.27, 32)} material={kit.globe} castShadow receiveShadow />
          <mesh geometry={torus(0.285, 0.008)} material={kit.brass} />
          <mesh geometry={cylinder(0.005, 0.005, 0.62, 8)} material={kit.brass} />
        </group>
        {[0, 1, 2].map((i) => (
          <group key={i} rotation={[0, (i / 3) * Math.PI * 2 + 0.5, 0]}>
            <mesh geometry={cylinder(0.008, 0.008, 0.3, 8)} material={kit.walnut} position={[0.31, -0.15, 0]} />
          </group>
        ))}
        <mesh geometry={cylinder(0.05, 0.07, 0.04, 14)} material={kit.walnut} position={[0, -0.32, 0]} />
      </group>
    </group>
  )
}

function Painting({
  kit,
  kind,
  w,
  h,
  gilt = true,
  light = false,
}: {
  kit: Kit
  kind: PaintingKind
  w: number
  h: number
  gilt?: boolean
  light?: boolean
}) {
  const material = useMemo(
    () =>
      new MeshStandardMaterial({
        map: paintingTexture(kind, Math.round(w * 420), Math.round(h * 420)),
        roughness: 0.72,
        envMap: kit.envMap,
        envMapIntensity: 0.12,
      }),
    [kind, w, h, kit],
  )
  const hood = useMemo(() => shared("picture-hood", () => new CylinderGeometry(0.035, 0.035, 1, 18, 1, true, Math.PI, Math.PI)), [])
  return (
    <group position={[0, 0, 0.002]}>
      <mesh geometry={plainBox(w + 0.04, h + 0.04, 0.006)} material={kit.walnutDark} position={[0, 0, 0.003]} />
      <mesh geometry={plane(w, h)} material={material} position={[0, 0, 0.0065]} receiveShadow />
      <mesh geometry={mouldingRing(w, h, 0.02, 0.003)} material={kit.gilt} position={[0, 0, 0.002]} />
      <mesh geometry={mouldingRing(w + 0.04, h + 0.04, 0.07, 0.016)} material={gilt ? kit.gilt : kit.walnutDark} castShadow receiveShadow />
      {light && (
        <group position={[0, h / 2 + 0.16, 0]}>
          <mesh geometry={roundBox(0.06, 0.08, 0.02, 0.006)} material={kit.brass} position={[0, 0, 0.01]} />
          <mesh geometry={cylinder(0.007, 0.007, 0.14, 8)} material={kit.brass} rotation={[Math.PI / 2 - 0.5, 0, 0]} position={[0, -0.03, 0.07]} />
          <group position={[0, -0.06, 0.13]}>
            <mesh geometry={hood} material={kit.brass} rotation={[0, 0, Math.PI / 2]} scale={[1, w * 0.55, 1]} />
            <mesh geometry={plainBox(w * 0.5, 0.006, 0.03)} material={kit.shade} position={[0, -0.012, 0]} />
          </group>
        </group>
      )}
    </group>
  )
}

function Paintings({ kit }: { kit: Kit }) {
  return (
    <group>
      <OnWall side="north">
        <group position={[-2.62, 1.98, 0]}>
          <Painting kit={kit} kind="dusk" w={0.62} h={0.82} />
        </group>
        <group position={[2.5, 1.98, 0]}>
          <Painting kit={kit} kind="harbour" w={0.8} h={0.6} />
        </group>
      </OnWall>
      <OnWall side="west">
        <group position={[0.9, 1.98, 0]}>
          <Painting kit={kit} kind="valley" w={1.5} h={0.92} light />
        </group>
      </OnWall>
      <OnWall side="east">
        <group position={[2.15, 1.92, 0]}>
          <Painting kit={kit} kind="cloister" w={0.62} h={0.8} />
        </group>
      </OnWall>
      <OnWall side="south">
        <group position={[-1.3, 1.9, 0]}>
          <Painting kit={kit} kind="still" w={0.95} h={0.72} gilt={false} />
        </group>
      </OnWall>
    </group>
  )
}

function Clock({ kit }: { kit: Kit }) {
  const face = useMemo(() => shared("clock-face", () => new CircleGeometry(0.15, 40)), [])
  return (
    <OnWall side="south">
      <group position={[1.4, 2.1, 0.03]}>
        <mesh geometry={cylinder(0.175, 0.175, 0.05, 40)} material={kit.walnutDark} rotation={[Math.PI / 2, 0, 0]} castShadow />
        <mesh geometry={torus(0.16, 0.014)} material={kit.brass} position={[0, 0, 0.026]} />
        <mesh geometry={face} material={kit.paper} position={[0, 0, 0.027]} />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2
          return (
            <mesh
              key={i}
              geometry={plainBox(0.006, i % 3 === 0 ? 0.026 : 0.014, 0.002)}
              material={kit.iron}
              position={[Math.sin(a) * 0.125, Math.cos(a) * 0.125, 0.029]}
              rotation={[0, 0, -a]}
            />
          )
        })}
        <mesh geometry={plainBox(0.008, 0.08, 0.002)} material={kit.iron} position={[0.02, 0.028, 0.031]} rotation={[0, 0, -0.7]} />
        <mesh geometry={plainBox(0.005, 0.11, 0.002)} material={kit.iron} position={[-0.04, -0.03, 0.033]} rotation={[0, 0, 2.3]} />
        <mesh geometry={sphere(0.008, 10)} material={kit.brass} position={[0, 0, 0.034]} />
      </group>
    </OnWall>
  )
}

function OfficeLights({ lit }: { lit: boolean }) {
  const sun = useRef<SpotLight>(null)
  const target = useMemo(() => {
    const object = new Object3D()
    object.position.set(0.3, 0, -0.6)
    return object
  }, [])
  useFrame((_, delta) => {
    if (!sun.current) return
    const goal = lit ? 115 : 0
    sun.current.intensity += (goal - sun.current.intensity) * (1 - Math.exp(-delta * 2.4))
  })
  return (
    <group>
      <primitive object={target} />
      <spotLight
        ref={sun}
        position={[0.8, 4.6, -HZ - 3.2]}
        angle={0.56}
        penumbra={0.45}
        decay={2}
        color="#fff1dc"
        intensity={0}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-camera-near={1}
        shadow-camera-far={16}
        target={target}
      />
      <pointLight position={[OFFICE_DESK.x, 2.45, OFFICE_DESK.z + 0.05]} intensity={lit ? 12 : 0} distance={12} decay={2} color="#ffdcb4" />
      <pointLight position={[0.6, 2.7, 2.1]} intensity={lit ? 8 : 0} distance={12} decay={2} color="#ffe2c2" />
      <pointLight position={[0, 1.9, -HZ + 0.7]} intensity={lit ? 4 : 0} distance={7} decay={2} color="#dfe8ff" />
    </group>
  )
}
