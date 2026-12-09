"use client"

import { useEffect, useRef } from "react"
import { useFrame } from "@react-three/fiber"
import { PerspectiveCamera, Vector3 } from "three"
import { setFade } from "@/lib/fade"
import { setScreenRect } from "@/lib/screen-rect"
import { cupboardDuration, cupboardMarks } from "@/lib/nightstand"
import {
  COMPUTER_FOV,
  CUPBOARD_ABOVE,
  CUPBOARD_WATCH,
  CUPBOARD_ZOOM,
  INSIDE,
  OFFICE_APPROACH,
  OUTSIDE,
  ROOM_APPROACH,
  PANEL_BREAKPOINT,
  PANEL_WIDTH,
  ROOM_VIEW,
  SCREEN,
  SHEET_HEIGHT,
  SIT_FOV,
  WARDROBE_VIEW,
  computerDuration,
  doorAmount,
  enterDuration,
  fromRoomDuration,
  inRoom,
  insideView,
  leaveDuration,
  officeDoorSwing,
  officeView,
  riseDuration,
  roomDoorDuration,
  sampleEnter,
  sitDuration,
  smootherstep,
  toRoomDuration,
  wardrobeDuration,
  type Phase,
  type Seat,
} from "@/lib/scene"

export type LookOffset = { yaw: number; pitch: number }

type Mode = "hold" | "enter" | "lerp" | "leaving" | "toRoom" | "room" | "cupboard" | "wardrobe" | "computer" | "fromRoom" | "toOffice" | "office" | "fromOffice"

const corner = new Vector3()
const watchP = new Vector3(...CUPBOARD_WATCH.position)
const watchL = new Vector3(...CUPBOARD_WATCH.look)
const zoomP = new Vector3(...CUPBOARD_ZOOM.position)
const zoomL = new Vector3(...CUPBOARD_ZOOM.look)
const aboveP = new Vector3(...CUPBOARD_ABOVE.position)
const aboveL = new Vector3(...CUPBOARD_ABOVE.look)

export function Director({
  phase,
  phaseAt,
  reduced,
  seat,
  openRef,
  roomDoorRef,
  officeDoorRef,
  lookRef,
  onEntered,
  onSat,
  onRoomReached,
  onLeftRoom,
  onLeftHall,
  onOfficeReached,
  onLeftOffice,
}: {
  phase: Phase
  phaseAt: number
  reduced: boolean
  seat: Seat | null
  openRef: { current: number }
  roomDoorRef: { current: number }
  officeDoorRef: { current: number }
  lookRef: { current: LookOffset }
  onEntered: () => void
  onSat: () => void
  onRoomReached: () => void
  onLeftRoom: () => void
  onLeftHall: () => void
  onOfficeReached: () => void
  onLeftOffice: () => void
}) {
  const look = useRef(new Vector3(...OUTSIDE.look))
  const fromP = useRef(new Vector3())
  const toP = useRef(new Vector3())
  const fromL = useRef(new Vector3())
  const toL = useRef(new Vector3())
  const roomBase = useRef(new Vector3())
  const roomTurn = useRef({ yaw: 0, pitch: 0 })
  const shift = useRef({ x: 0, y: 0 })
  const cupFromP = useRef(new Vector3())
  const cupFromL = useRef(new Vector3())
  const cupOpenP = useRef(new Vector3())
  const cupOpenL = useRef(new Vector3())
  const cupFov = useRef({ from: OUTSIDE.fov, open: CUPBOARD_WATCH.fov })
  const anim = useRef({
    phase: "",
    seatId: "",
    elapsed: 0,
    duration: 1,
    mode: "hold" as Mode,
    toFov: OUTSIDE.fov,
    fromFov: OUTSIDE.fov,
    notified: false,
    fade: 0,
    blend: 1,
  })
  const callbacks = useRef({ onEntered, onSat, onRoomReached, onLeftRoom, onLeftHall, onOfficeReached, onLeftOffice })

  useEffect(() => {
    callbacks.current = { onEntered, onSat, onRoomReached, onLeftRoom, onLeftHall, onOfficeReached, onLeftOffice }
  }, [onEntered, onSat, onRoomReached, onLeftRoom, onLeftHall, onOfficeReached, onLeftOffice])

  useFrame((state, delta) => {
    const camera = state.camera as PerspectiveCamera
    const motion = anim.current
    const seatId = seat?.id ?? ""
    const narrow = window.innerWidth < 760

    if (motion.phase !== phase || motion.seatId !== seatId) {
      const previous = motion.phase
      fromP.current.copy(camera.position)
      fromL.current.copy(look.current)
      motion.phase = phase
      motion.seatId = seatId
      motion.elapsed = 0
      motion.notified = false
      if (phase === "opening") {
        motion.mode = "enter"
        motion.toFov = INSIDE.fov
      } else if ((phase === "sitting" || phase === "officeSit") && seat) {
        motion.mode = "lerp"
        motion.duration = sitDuration(reduced)
        toP.current.set(...seat.sit)
        toL.current.set(...seat.look)
        motion.toFov = narrow ? 64 : SIT_FOV
      } else if (phase === "inside") {
        const view = insideView(narrow)
        motion.mode = "lerp"
        motion.duration = previous === "fromOffice" ? 0.01 : riseDuration(reduced)
        toP.current.set(...view.position)
        toL.current.set(...view.look)
        motion.toFov = view.fov
        if (previous === "fromOffice") {
          motion.fade = 1
          camera.position.copy(toP.current)
          look.current.copy(toL.current)
          fromP.current.copy(toP.current)
          fromL.current.copy(toL.current)
          camera.fov = view.fov
          camera.updateProjectionMatrix()
        }
      } else if (phase === "leaving") {
        motion.mode = "leaving"
        motion.duration = leaveDuration(reduced)
      } else if (phase === "toRoom") {
        motion.mode = "toRoom"
        motion.duration = toRoomDuration(reduced)
        toP.current.set(...ROOM_APPROACH.position)
        toL.current.set(...ROOM_APPROACH.look)
        motion.toFov = OUTSIDE.fov + 6
      } else if (phase === "room") {
        motion.mode = "room"
        roomBase.current.set(...ROOM_VIEW.look)
        roomTurn.current = { yaw: 0, pitch: 0 }
        motion.toFov = narrow ? 74 : ROOM_VIEW.fov
        motion.duration = wardrobeDuration(reduced)
        if (previous === "wardrobe" || previous === "computer" || previous === "cupboard") {
          motion.blend = 0
        } else {
          motion.blend = 1
          motion.fade = 1
          camera.position.set(...ROOM_VIEW.position)
          look.current.copy(roomBase.current)
          camera.fov = motion.toFov
          camera.updateProjectionMatrix()
        }
      } else if (phase === "cupboard") {
        motion.mode = "cupboard"
        motion.duration = cupboardDuration(reduced)
        motion.fromFov = camera.fov
        cupFromP.current.copy(camera.position)
        cupFromL.current.copy(look.current)
        cupOpenP.current.copy(watchP)
        cupOpenL.current.copy(watchL)
        cupFov.current = { from: camera.fov, open: CUPBOARD_WATCH.fov }
      } else if (phase === "wardrobe") {
        motion.mode = "wardrobe"
        motion.duration = wardrobeDuration(reduced)
      } else if (phase === "computer") {
        motion.mode = "computer"
        motion.duration = computerDuration(reduced)
        motion.fromFov = camera.fov
        motion.toFov = COMPUTER_FOV
      } else if (phase === "fromRoom") {
        motion.mode = "fromRoom"
        motion.duration = fromRoomDuration(reduced)
      } else if (phase === "toOffice") {
        motion.mode = "toOffice"
        motion.duration = toRoomDuration(reduced)
        toP.current.set(...OFFICE_APPROACH.position)
        toL.current.set(...OFFICE_APPROACH.look)
        motion.toFov = narrow ? 62 : 42
      } else if (phase === "office") {
        const view = officeView(narrow)
        roomBase.current.set(...view.look)
        roomTurn.current = { yaw: 0, pitch: 0 }
        motion.toFov = view.fov
        motion.duration = previous === "officeSit" ? riseDuration(reduced) : wardrobeDuration(reduced)
        if (previous === "officeSit") {
          motion.mode = "lerp"
          motion.fade = 0
          toP.current.set(...view.position)
          toL.current.set(...view.look)
        } else {
          motion.mode = "office"
          motion.blend = 1
          motion.fade = 1
          camera.position.set(...view.position)
          look.current.copy(roomBase.current)
          camera.fov = view.fov
          camera.updateProjectionMatrix()
        }
      } else if (phase === "fromOffice") {
        motion.mode = "fromOffice"
        motion.duration = fromRoomDuration(reduced)
      } else {
        motion.mode = "hold"
        motion.toFov = OUTSIDE.fov
        if (previous === "fromRoom" || previous === "leaving") {
          motion.fade = 1
          camera.fov = OUTSIDE.fov
          camera.updateProjectionMatrix()
        }
        camera.position.set(...OUTSIDE.position)
        look.current.set(...OUTSIDE.look)
      }
    }

    const elapsed = (performance.now() - phaseAt) / 1000
    const openingElapsed = phase === "opening" ? elapsed : 0
    openRef.current = phase === "leaving" ? 1 : doorAmount(phase, openingElapsed, reduced)

    if (phase === "toRoom") {
      roomDoorRef.current = smootherstep(Math.min(1, elapsed / roomDoorDuration(reduced)))
    } else if (inRoom(phase)) {
      roomDoorRef.current = 1
    } else {
      roomDoorRef.current = Math.max(0, roomDoorRef.current - delta * 1.4)
    }

    if (phase === "toOffice") {
      const swing = officeDoorSwing(reduced)
      officeDoorRef.current = smootherstep(Math.min(1, Math.max(0, (elapsed - swing.lead) / swing.duration)))
    } else if (phase === "office" || phase === "officeSit" || phase === "fromOffice") {
      officeDoorRef.current = 1
    } else {
      officeDoorRef.current = Math.max(0, officeDoorRef.current - delta * 1.4)
    }

    if (motion.mode === "enter") {
      const duration = enterDuration(reduced)
      const lead = reduced ? 0.08 : 0.36
      const moveT = Math.min(1, Math.max(0, (openingElapsed - lead) / Math.max(0.2, duration - lead)))
      sampleEnter(moveT, camera.position, look.current)
      if (openingElapsed >= duration && !motion.notified) {
        motion.notified = true
        callbacks.current.onEntered()
      }
    } else if (motion.mode === "lerp") {
      if (phase === "inside") {
        const view = insideView(narrow)
        toP.current.set(...view.position)
        toL.current.set(...view.look)
        motion.toFov = view.fov
      }
      if (phase === "office") {
        const view = officeView(narrow)
        toP.current.set(...view.position)
        toL.current.set(...view.look)
        motion.toFov = view.fov
      }
      motion.elapsed += delta
      const t = Math.min(1, motion.elapsed / motion.duration)
      if (motion.fade > 0) motion.fade = Math.max(0, motion.fade - delta / (reduced ? 0.25 : 0.7))
      const eased = t * t * (3 - 2 * t)
      camera.position.lerpVectors(fromP.current, toP.current, eased)
      look.current.lerpVectors(fromL.current, toL.current, eased)
      if (phase === "inside" && t >= 1) {
        const time = performance.now() / 1000
        camera.position.x += Math.sin(time * 0.32) * 0.02
        camera.position.y += Math.sin(time * 0.46) * 0.01
      }
      if (t >= 1 && (phase === "sitting" || phase === "officeSit") && !motion.notified) {
        motion.notified = true
        callbacks.current.onSat()
      }
      if (t >= 1 && phase === "office") {
        motion.mode = "office"
        roomTurn.current = { yaw: 0, pitch: 0 }
      }
    } else if (motion.mode === "leaving") {
      motion.elapsed += delta
      motion.fade = Math.min(1, motion.elapsed / motion.duration)
      if (motion.elapsed >= motion.duration && !motion.notified) {
        motion.notified = true
        callbacks.current.onLeftHall()
      }
    } else if (motion.mode === "toRoom") {
      const lead = reduced ? 0.05 : 0.35
      const t = Math.min(1, Math.max(0, (elapsed - lead) / Math.max(0.2, motion.duration - lead)))
      const eased = smootherstep(t)
      camera.position.lerpVectors(fromP.current, toP.current, eased)
      camera.position.y += Math.sin(eased * Math.PI * 4) * 0.012
      look.current.lerpVectors(fromL.current, toL.current, eased)
      motion.fade = Math.min(1, Math.max(0, (elapsed - motion.duration * 0.62) / (motion.duration * 0.33)))
      if (elapsed >= motion.duration && !motion.notified) {
        motion.notified = true
        callbacks.current.onRoomReached()
      }
    } else if (motion.mode === "room") {
      motion.fade = Math.max(0, motion.fade - delta / (reduced ? 0.25 : 0.7))
      const goal = lookRef.current
      const ease = 1 - Math.exp(-delta * 4)
      roomTurn.current.yaw += (goal.yaw - roomTurn.current.yaw) * ease
      roomTurn.current.pitch += (goal.pitch - roomTurn.current.pitch) * ease
      const time = performance.now() / 1000
      toP.current.set(
        ROOM_VIEW.position[0] + Math.sin(time * 0.3) * 0.012,
        ROOM_VIEW.position[1] + Math.sin(time * 0.45) * 0.008,
        ROOM_VIEW.position[2],
      )
      const dx = roomBase.current.x - toP.current.x
      const dz = roomBase.current.z - toP.current.z
      const cos = Math.cos(roomTurn.current.yaw)
      const sin = Math.sin(roomTurn.current.yaw)
      toL.current.set(
        toP.current.x + dx * cos - dz * sin,
        roomBase.current.y + roomTurn.current.pitch * 2.4,
        toP.current.z + dx * sin + dz * cos,
      )
      if (motion.blend < 1) {
        motion.blend = Math.min(1, motion.blend + delta / motion.duration)
        const eased = smootherstep(motion.blend)
        camera.position.lerpVectors(fromP.current, toP.current, eased)
        look.current.lerpVectors(fromL.current, toL.current, eased)
      } else {
        camera.position.copy(toP.current)
        look.current.copy(toL.current)
      }
    } else if (motion.mode === "cupboard") {
      motion.fade = Math.max(0, motion.fade - delta / (reduced ? 0.25 : 0.7))
      // Wall clock, shared with the drawer. A late frame catches up to the
      // beat it belongs in instead of stalling the open, the zoom, and the
      // overhead view.
      const marks = cupboardMarks(reduced)
      const t = Math.min(cupboardDuration(reduced), Math.max(0, elapsed))
      let fov = cupFov.current.from
      if (t < marks.open) {
        const u = smootherstep(t / Math.max(0.05, marks.open))
        camera.position.lerpVectors(cupFromP.current, cupOpenP.current, u)
        look.current.lerpVectors(cupFromL.current, cupOpenL.current, u)
        fov = cupFov.current.from + (cupFov.current.open - cupFov.current.from) * u
      } else if (t < marks.open + marks.zoom) {
        const u = smootherstep((t - marks.open) / marks.zoom)
        camera.position.lerpVectors(cupOpenP.current, zoomP, u)
        look.current.lerpVectors(cupOpenL.current, zoomL, u)
        fov = cupFov.current.open + (CUPBOARD_ZOOM.fov - cupFov.current.open) * u
      } else {
        const u = smootherstep(Math.min(1, (t - marks.open - marks.zoom) / marks.over))
        camera.position.lerpVectors(zoomP, aboveP, u)
        look.current.lerpVectors(zoomL, aboveL, u)
        fov = CUPBOARD_ZOOM.fov + (CUPBOARD_ABOVE.fov - CUPBOARD_ZOOM.fov) * u
      }
      camera.fov = fov
      motion.toFov = fov
      camera.updateProjectionMatrix()
    } else if (motion.mode === "wardrobe") {
      motion.fade = Math.max(0, motion.fade - delta / (reduced ? 0.25 : 0.7))
      motion.elapsed += delta
      const pose = state.size.width < PANEL_BREAKPOINT ? WARDROBE_VIEW.narrow : WARDROBE_VIEW.wide
      motion.toFov = pose.fov
      const eased = smootherstep(Math.min(1, motion.elapsed / motion.duration))
      const time = performance.now() / 1000
      toP.current.set(
        pose.position[0],
        pose.position[1] + (reduced ? 0 : Math.sin(time * 0.45) * 0.006),
        pose.position[2] + (reduced ? 0 : Math.sin(time * 0.3) * 0.008),
      )
      toL.current.set(...pose.look)
      camera.position.lerpVectors(fromP.current, toP.current, eased)
      look.current.lerpVectors(fromL.current, toL.current, eased)
    } else if (motion.mode === "computer") {
      motion.fade = Math.max(0, motion.fade - delta / (reduced ? 0.25 : 0.7))
      motion.elapsed += delta
      const eased = smootherstep(Math.min(1, motion.elapsed / motion.duration))
      const tan = Math.tan((COMPUTER_FOV * Math.PI) / 360)
      const { width, height } = state.size
      // On phones the desktop fills the page, so the camera just zooms into the
      // screen; elsewhere the whole screen stays in view.
      const dist =
        width < PANEL_BREAKPOINT
          ? SCREEN.height / 2 / tan / 0.5
          : Math.max(SCREEN.height / 2 / tan / 0.8, SCREEN.width / 2 / (tan * (width / height)) / 0.86)
      toP.current.set(SCREEN.center[0], SCREEN.center[1], SCREEN.center[2] + dist)
      toL.current.set(...SCREEN.center)
      camera.position.lerpVectors(fromP.current, toP.current, eased)
      look.current.lerpVectors(fromL.current, toL.current, eased)
      camera.fov = motion.fromFov + (COMPUTER_FOV - motion.fromFov) * eased
      camera.updateProjectionMatrix()
    } else if (motion.mode === "fromRoom") {
      motion.elapsed += delta
      motion.fade = Math.min(1, motion.elapsed / motion.duration)
      if (motion.elapsed >= motion.duration && !motion.notified) {
        motion.notified = true
        callbacks.current.onLeftRoom()
      }
    } else if (motion.mode === "toOffice") {
      const lead = reduced ? 0.05 : 0.35
      const t = Math.min(1, Math.max(0, (elapsed - lead) / Math.max(0.2, motion.duration - lead)))
      const eased = smootherstep(t)
      camera.position.lerpVectors(fromP.current, toP.current, eased)
      if (!reduced) camera.position.y += Math.sin(eased * Math.PI) * 0.72
      look.current.lerpVectors(fromL.current, toL.current, eased)
      motion.fade = Math.min(1, Math.max(0, (elapsed - motion.duration * 0.62) / (motion.duration * 0.33)))
      if (elapsed >= motion.duration && !motion.notified) {
        motion.notified = true
        callbacks.current.onOfficeReached()
      }
    } else if (motion.mode === "office") {
      motion.fade = Math.max(0, motion.fade - delta / (reduced ? 0.25 : 0.7))
      const goal = lookRef.current
      const ease = 1 - Math.exp(-delta * 4)
      roomTurn.current.yaw += (goal.yaw - roomTurn.current.yaw) * ease
      roomTurn.current.pitch += (goal.pitch - roomTurn.current.pitch) * ease
      const view = officeView(narrow)
      motion.toFov = view.fov
      const time = performance.now() / 1000
      const bob = reduced ? 0 : 1
      toP.current.set(
        view.position[0] + Math.sin(time * 0.3) * 0.012 * bob,
        view.position[1] + Math.sin(time * 0.45) * 0.008 * bob,
        view.position[2],
      )
      const dx = roomBase.current.x - toP.current.x
      const dz = roomBase.current.z - toP.current.z
      const cos = Math.cos(roomTurn.current.yaw)
      const sin = Math.sin(roomTurn.current.yaw)
      toL.current.set(
        toP.current.x + dx * cos - dz * sin,
        roomBase.current.y + roomTurn.current.pitch * 2.4,
        toP.current.z + dx * sin + dz * cos,
      )
      camera.position.copy(toP.current)
      look.current.copy(toL.current)
    } else if (motion.mode === "fromOffice") {
      motion.elapsed += delta
      motion.fade = Math.min(1, motion.elapsed / motion.duration)
      if (motion.elapsed >= motion.duration && !motion.notified) {
        motion.notified = true
        callbacks.current.onLeftOffice()
      }
    } else {
      if (motion.fade > 0) motion.fade = Math.max(0, motion.fade - delta / (reduced ? 0.25 : 0.7))
      const time = performance.now() / 1000
      camera.position.set(
        OUTSIDE.position[0] + Math.sin(time * 0.27) * 0.04,
        OUTSIDE.position[1] + Math.sin(time * 0.41) * 0.012,
        OUTSIDE.position[2],
      )
      look.current.set(...OUTSIDE.look)
    }

    setFade(motion.fade)

    const { width, height } = state.size
    let goalX = 0
    let goalY = 0
    if (phase === "wardrobe") {
      if (width < PANEL_BREAKPOINT) goalY = height * (SHEET_HEIGHT / 2)
      else goalX = Math.min(PANEL_WIDTH, width * 0.4) / 2
    }
    const k = 1 - Math.exp(-delta * (reduced ? 12 : 2.6))
    shift.current.x += (goalX - shift.current.x) * k
    shift.current.y += (goalY - shift.current.y) * k
    if (Math.abs(shift.current.x) + Math.abs(shift.current.y) > 0.5) {
      camera.setViewOffset(width, height, shift.current.x, shift.current.y, width, height)
    } else if (camera.view?.enabled) {
      shift.current = { x: 0, y: 0 }
      camera.clearViewOffset()
    }

    if (Math.abs(camera.fov - motion.toFov) > 0.03) {
      camera.fov += (motion.toFov - camera.fov) * (1 - Math.exp(-delta * 2.4))
      camera.updateProjectionMatrix()
    }
    camera.lookAt(look.current)

    if (motion.mode === "computer" && motion.elapsed >= motion.duration) {
      camera.updateMatrixWorld()
      let left = Infinity
      let right = -Infinity
      let top = Infinity
      let bottom = -Infinity
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        corner.set(SCREEN.center[0] + (sx * SCREEN.width) / 2, SCREEN.center[1] + (sy * SCREEN.height) / 2, SCREEN.center[2])
        corner.project(camera)
        const x = ((corner.x + 1) / 2) * width
        const y = ((1 - corner.y) / 2) * height
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
      setScreenRect({ left, top, width: right - left, height: bottom - top })
    } else {
      setScreenRect(null)
    }
  })

  return null
}
