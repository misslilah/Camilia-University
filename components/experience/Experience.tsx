"use client"

import { Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react"
import { Canvas } from "@react-three/fiber"
import { Bedroom, RoomDoor } from "@/components/experience/Bedroom"
import { ACESFilmicToneMapping, SRGBColorSpace } from "three"
import { FlatCampus } from "@/components/flat-campus"
import { Blackboard, Signage } from "@/components/experience/Blackboard"
import { Director, type LookOffset } from "@/components/experience/Director"
import { ComputerDesktop, useNarrow } from "@/components/experience/ComputerDesktop"
import { Courses } from "@/components/experience/Courses"
import { Doors } from "@/components/experience/Doors"
import { Office, OfficeDoor } from "@/components/experience/Office"
import { Enrollment, type Student } from "@/components/experience/Enrollment"
import { Hall, Lights, Motes } from "@/components/experience/Hall"
import { Hud } from "@/components/experience/Hud"
import { Tour, arrivalBeat } from "@/components/experience/Tour"
import { Seating } from "@/components/experience/Seating"
import { WardrobePanel } from "@/components/experience/WardrobePanel"
import { baseCharacter, loadCharacter, saveCharacter, type Character, type Sex } from "@/lib/avatar"
import { ensureVisitTask, hydrateTodos } from "@/lib/notes"
import { properName } from "@/lib/student-name"
import { setCursor } from "@/lib/cursor"
import { FADE_ID } from "@/lib/fade"
import { useScreenRect } from "@/lib/screen-rect"
import { sound } from "@/lib/sound"
import { subscribeStage, videoPlaying } from "@/lib/stage"
import {
  CHAPTERS,
  OFFICE_VIEW,
  OUTSIDE,
  inOffice,
  inRoom,
  neighbor,
  officeSeatById,
  seatById,
  type Phase,
} from "@/lib/scene"

const ARRIVAL_KEY = "camilia-introduced"

function arrivalSeen() {
  try {
    return window.localStorage.getItem(ARRIVAL_KEY) === "1"
  } catch {
    return false
  }
}

function markArrival() {
  try {
    window.localStorage.setItem(ARRIVAL_KEY, "1")
  } catch {
    // The academy record still remembers the arrival when it can be saved.
  }
}

function storedStudent(): (Student & { local?: boolean }) | null {
  try {
    const local = JSON.parse(window.localStorage.getItem("camilia-student") || "") as {
      name?: unknown
      email?: unknown
      local?: unknown
    }
    if (typeof local?.name === "string" && typeof local?.email === "string" && local.name && local.email) {
      return { name: local.name, email: local.email, local: local.local === true }
    }
  } catch {
    // No local student record yet.
  }
  return null
}

async function chosenName(student: Student): Promise<Student> {
  if (properName(student.name, student.email)) return student
  const recovered = properName(storedStudent()?.name, student.email)
  if (!recovered) return { ...student, name: "Student" }
  const response = await fetch("/api/academy/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: recovered }),
  }).catch(() => null)
  const body = (await response?.json().catch(() => null)) as { student?: Student } | null
  const next = body?.student?.name ? body.student : { ...student, name: recovered }
  try {
    window.localStorage.setItem("camilia-student", JSON.stringify(next))
  } catch {
    // The restored name still shows for this visit.
  }
  return next
}

export default function Experience() {
  const [webgl] = useState(() => {
    try {
      const canvas = document.createElement("canvas")
      return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"))
    } catch {
      return false
    }
  })
  const [phase, setPhase] = useState<Phase>("arrival")
  const [phaseAt, setPhaseAt] = useState(0)
  const screenRect = useScreenRect()
  const narrow = useNarrow()
  // On phones the desktop covers the whole page once the camera settles, so
  // the scene underneath can stop rendering until something invalidates it.
  const covered = phase === "computer" && narrow && screenRect !== null
  const watching = useSyncExternalStore(subscribeStage, videoPlaying, () => false)
  const [seatId, setSeatId] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  const [focused, setFocused] = useState<string | null>(null)
  const [settled, setSettled] = useState(false)
  const [chapterId, setChapterId] = useState<string | null>(null)
  const [reduced, setReduced] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  )
  const [muted, setMuted] = useState(() => {
    try {
      return window.localStorage.getItem("camilia-muted") === "1"
    } catch {
      return false
    }
  })
  const openRef = useRef(0)
  const roomDoorRef = useRef(0)
  const officeDoorRef = useRef(0)
  const lookRef = useRef<LookOffset>({ yaw: 0, pitch: 0 })
  const phaseNow = useRef(phase)
  phaseNow.current = phase
  const dragRef = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null)
  const [saved] = useState(() => loadCharacter())
  const [character, setCharacter] = useState<Character | null>(saved?.character ?? null)
  const [created, setCreated] = useState(saved?.created ?? false)
  const [student, setStudent] = useState<Student | null>(null)
  const [localOnly, setLocalOnly] = useState(false)
  const [academyReady, setAcademyReady] = useState(false)
  const [introduced, setIntroduced] = useState<boolean | null>(null)
  const [traveling, setTraveling] = useState(false)
  const [gate, setGate] = useState<null | "hall" | "direct" | "room">(null)
  const tourHop = useRef<null | "leave" | "enter">(null)
  const avatarYawRef = useRef(0)
  const spinRef = useRef<{ x: number; yaw: number } | null>(null)

  useEffect(() => {
    sound.prime(muted)
  }, [muted])

  useEffect(() => {
    sound.preload()
    const unlock = () => sound.unlock()
    window.addEventListener("pointerdown", unlock, { once: true })
    window.addEventListener("keydown", unlock, { once: true })
    return () => {
      window.removeEventListener("pointerdown", unlock)
      window.removeEventListener("keydown", unlock)
      sound.stopAll()
    }
  }, [])

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const apply = () => setReduced(media.matches)
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [])

  const go = useCallback((next: Phase) => {
    setPhase(next)
    setPhaseAt(performance.now())
    if (next !== "sitting" && next !== "officeSit") {
      setSettled(false)
      setChapterId(null)
      if (next !== "inside") setSeatId(null)
    }
  }, [])

  const openDoors = useCallback(() => {
    if (phase !== "arrival" || tourHop.current) return
    sound.entrance(reduced)
    go("opening")
  }, [go, phase, reduced])

  const skip = useCallback(() => {
    sound.glideIn(reduced)
    go("inside")
  }, [go, reduced])

  const enterRoom = useCallback(() => {
    if (phase !== "arrival" || (tourHop.current && tourHop.current !== "enter")) return
    sound.toRoom(reduced)
    go("toRoom")
  }, [go, phase, reduced])

  const beginEntry = useCallback(
    (next: "hall" | "direct" | "room") => {
      if (phase !== "arrival" || tourHop.current) return
      if (!student) {
        setGate(next)
        return
      }
      if (introduced === false && next !== "hall") return
      if (next === "hall") openDoors()
      else if (next === "direct") skip()
      else enterRoom()
    },
    [enterRoom, introduced, openDoors, phase, skip, student],
  )

  useEffect(() => {
    let cancel = false
    fetch("/api/academy/session")
      .then((response) => response.json())
      .then(async (data: { configured?: boolean; student?: Student | null }) => {
        if (cancel) return
        setAcademyReady(Boolean(data.configured))
        if (data.student) {
          const named = await chosenName(data.student)
          if (cancel) return
          setLocalOnly(false)
          setStudent(named)
          const progress = await fetch("/api/academy/progress")
            .then((response) => response.json())
            .catch(() => null)
          if (cancel) return
          setIntroduced(Boolean(progress?.introduced))
          if (!progress?.character) return
          const restored = progress.character as Character
          saveCharacter(restored)
          setCharacter(restored)
          setCreated(true)
          return
        }
        const local = storedStudent()
        if (local && (!data.configured || local.local)) {
          setStudent({ name: local.name, email: local.email })
          setLocalOnly(Boolean(data.configured))
          setIntroduced(arrivalSeen())
        }
      })
      .catch(() => {})
    return () => {
      cancel = true
    }
  }, [])

  useEffect(() => {
    const who = student?.name?.trim() ?? ""
    if (!who) return
    let cancel = false
    ensureVisitTask(who)
    void hydrateTodos(who).then(() => {
      if (!cancel) ensureVisitTask(who)
    })
    return () => {
      cancel = true
    }
  }, [student?.name])

  const roomReached = useCallback(() => {
    lookRef.current = { yaw: 0, pitch: 0 }
    sound.roomArrive(reduced)
    go("room")
  }, [go, reduced])

  const leaveRoom = useCallback(() => {
    if (phase !== "room") return
    sound.fromRoom(reduced)
    go("fromRoom")
  }, [go, phase, reduced])

  const enterOffice = useCallback(() => {
    if (phase !== "inside") return
    sound.toOffice(reduced)
    go("toOffice")
  }, [go, phase, reduced])

  const officeReached = useCallback(() => {
    lookRef.current = { yaw: 0, pitch: 0 }
    sound.officeArrive(reduced)
    go("office")
  }, [go, reduced])

  const leaveOffice = useCallback(() => {
    if (phase !== "office") return
    sound.fromOffice(reduced)
    go("fromOffice")
  }, [go, phase, reduced])

  const officeLeft = useCallback(() => {
    lookRef.current = { yaw: 0, pitch: 0 }
    sound.hallReturn()
    go("inside")
  }, [go])

  const openWardrobe = useCallback(() => {
    if (phase !== "room" || introduced === false) return
    setCursor("auto")
    avatarYawRef.current = 0
    sound.wardrobeOpen()
    go("wardrobe")
  }, [go, introduced, phase])

  const closeWardrobe = useCallback(() => {
    if (phase !== "wardrobe") return
    spinRef.current = null
    lookRef.current = { yaw: 0, pitch: 0 }
    sound.wardrobeClose()
    go("room")
  }, [go, phase])

  const openComputer = useCallback(() => {
    if (phase !== "room") return
    setCursor("auto")
    sound.computerOpen()
    go("computer")
  }, [go, phase])

  const closeComputer = useCallback(() => {
    if (phase !== "computer") return
    lookRef.current = { yaw: 0, pitch: 0 }
    sound.computerClose()
    go("room")
  }, [go, phase])

  const openNightstand = useCallback(() => {
    if (phase !== "room" || introduced === false) return
    setCursor("auto")
    sound.nightstandOpen()
    go("cupboard")
  }, [go, introduced, phase])

  const closeNightstand = useCallback(() => {
    if (phase !== "cupboard") return
    lookRef.current = { yaw: 0, pitch: 0 }
    sound.nightstandClose()
    go("room")
  }, [go, phase])

  // Updates are applied to the latest state so quick successive picks all land.
  const updateCharacter = useCallback((update: (current: Character) => Character) => {
    setCharacter((current) => (current ? update(current) : current))
  }, [])

  // A character being created stays a draft until it is confirmed.
  useEffect(() => {
    if (!created || !character) return
    saveCharacter(character)
    if (!student || !academyReady || localOnly || introduced === null) return
    fetch("/api/academy/progress", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(introduced ? { character, introduced: true } : { character }),
    }).catch(() => {})
  }, [academyReady, character, created, introduced, localOnly, student])

  const createCharacter = useCallback(() => setCreated(true), [])

  const chooseBody = useCallback((sex: Sex) => setCharacter(baseCharacter(sex)), [])

  const turnAvatar = useCallback((step: number) => {
    avatarYawRef.current += step
  }, [])

  const leaveHall = useCallback(() => {
    if (phase !== "inside") return
    setHovered(null)
    sound.leaveHall()
    go("leaving")
  }, [go, phase])

  const hallLeft = useCallback(() => {
    sound.hallReturn()
    go("arrival")
  }, [go])

  const roomLeft = useCallback(() => {
    sound.hallReturn()
    go("arrival")
  }, [go])

  const look = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (phase === "wardrobe") {
        const spin = spinRef.current
        if (spin) {
          const rect = event.currentTarget.getBoundingClientRect()
          avatarYawRef.current = spin.yaw + ((event.clientX - spin.x) / rect.width) * 5
        }
        return
      }
      if (phase !== "room" && phase !== "office") return
      const rect = event.currentTarget.getBoundingClientRect()
      const yawLimit = phase === "office" ? 2.4 : 1.1
      const pitchLimit = phase === "office" ? 0.42 : 0.3
      if (event.pointerType === "mouse") {
        const nx = (event.clientX - rect.left) / rect.width - 0.5
        const ny = (event.clientY - rect.top) / rect.height - 0.5
        if (phase === "office") {
          lookRef.current = {
            yaw: Math.max(-yawLimit, Math.min(yawLimit, nx * 4.6)),
            pitch: Math.max(-pitchLimit, Math.min(pitchLimit, -ny * 0.7)),
          }
        } else {
          lookRef.current = { yaw: nx * 1.25, pitch: -ny * 0.42 }
        }
        return
      }
      const drag = dragRef.current
      if (!drag) return
      const yaw = drag.yaw - ((event.clientX - drag.x) / rect.width) * (phase === "office" ? 3.4 : 2.2)
      const pitch = drag.pitch + ((event.clientY - drag.y) / rect.height) * 0.8
      lookRef.current = {
        yaw: Math.max(-yawLimit, Math.min(yawLimit, yaw)),
        pitch: Math.max(-pitchLimit, Math.min(pitchLimit, pitch)),
      }
    },
    [phase],
  )

  const pickSeat = useCallback(
    (id: string) => {
      if (phase !== "inside") return
      setSeatId(id)
      setFocused(id)
      setSettled(false)
      setChapterId(null)
      const target = seatById(id)
      if (target) sound.sit(reduced, target)
      go("sitting")
    },
    [go, phase, reduced],
  )

  const stand = useCallback(() => {
    const office = officeSeatById(seatId)
    const current = office ?? seatById(seatId)
    if (!office && seatId) setFocused(seatId)
    lookRef.current = { yaw: 0, pitch: 0 }
    sound.stand(reduced, current, office ? OFFICE_VIEW.position : undefined)
    go(office ? "office" : "inside")
  }, [go, reduced, seatId])

  const pickOfficeSeat = useCallback(
    (id: string) => {
      if (phase !== "office" && phase !== "officeSit") return
      if (phase === "officeSit" && id === seatId) {
        stand()
        return
      }
      const target = officeSeatById(id)
      if (!target) return
      setSeatId(id)
      setSettled(false)
      lookRef.current = { yaw: 0, pitch: 0 }
      sound.sit(reduced, target, OFFICE_VIEW.position)
      go("officeSit")
    },
    [go, phase, reduced, seatId, stand],
  )

  const openChapter = useCallback((id: string) => {
    setChapterId(id)
    sound.writePage()
  }, [])

  const closeChapter = useCallback(() => {
    setChapterId(null)
    sound.wipeBoard()
  }, [])

  const toggleSound = useCallback(() => {
    const next = !muted
    sound.setMuted(next)
    try {
      window.localStorage.setItem("camilia-muted", next ? "1" : "0")
    } catch {
      // Storage can be blocked; the button still mutes this visit.
    }
    if (!next) sound.tap()
    setMuted(next)
  }, [muted])

  useEffect(() => {
    if (introduced !== false) return
    if (tourHop.current === "leave" && phase === "inside") {
      tourHop.current = "enter"
      leaveHall()
    } else if (tourHop.current === "enter" && phase === "arrival") {
      tourHop.current = null
      enterRoom()
    }
  }, [enterRoom, introduced, leaveHall, phase])

  const finishArrival = useCallback(() => {
    markArrival()
    tourHop.current = null
    setTraveling(false)
    setIntroduced(true)
    if (academyReady && student && !localOnly) {
      fetch("/api/academy/progress", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ introduced: true }),
      }).catch(() => {})
    }
    if (phase === "computer") closeComputer()
  }, [academyReady, closeComputer, localOnly, phase, student])

  const continueArrival = useCallback(() => {
    if (introduced !== false) return
    const beat = arrivalBeat(phase, settled, traveling)
    if (beat === "welcome") beginEntry("hall")
    else if (beat === "hall") pickSeat(neighbor(null, "left"))
    else if (beat === "seated") {
      tourHop.current = "leave"
      setTraveling(true)
      if (phase === "sitting") stand()
      else leaveHall()
    } else if (beat === "room") openComputer()
    else if (beat === "desk") finishArrival()
  }, [beginEntry, finishArrival, introduced, leaveHall, openComputer, phase, pickSeat, settled, stand, traveling])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (introduced === false) {
        if (phase === "arrival" && !gate && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault()
          beginEntry("hall")
        }
        return
      }
      if (phase === "computer") {
        if (event.key === "Escape" && !event.defaultPrevented) closeComputer()
        return
      }
      if (phase === "cupboard") {
        if (event.key === "Escape") closeNightstand()
        return
      }
      const target = event.target
      if (target instanceof HTMLElement && target.closest("button, a, input, textarea, [role=slider], [role=tab]")) return
      if (phase === "arrival" && !gate && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault()
        beginEntry("hall")
      }
      if (phase === "opening" && event.key === "Escape") skip()
      if (phase === "room" && event.key === "Escape") leaveRoom()
      if (phase === "office" && event.key === "Escape") leaveOffice()
      if (phase === "officeSit" && event.key === "Escape") stand()
      if (phase === "wardrobe" && event.key === "Escape") closeWardrobe()
      if (phase === "wardrobe" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault()
        turnAvatar(event.key === "ArrowLeft" ? -0.4 : 0.4)
      }
      if ((phase === "room" || phase === "office") && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        event.preventDefault()
        const step = event.key === "ArrowLeft" ? -0.25 : 0.25
        const limit = phase === "office" ? 2.4 : 1.1
        const current = lookRef.current
        lookRef.current = { ...current, yaw: Math.max(-limit, Math.min(limit, current.yaw + step)) }
      }
      if (phase === "inside" && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
        event.preventDefault()
        const dir =
          event.key === "ArrowLeft"
            ? "left"
            : event.key === "ArrowRight"
              ? "right"
              : event.key === "ArrowUp"
                ? "up"
                : "down"
        setFocused((current) => neighbor(current, dir))
      }
      if (phase === "inside" && event.key === "Enter" && focused) pickSeat(focused)
      if (phase === "inside" && event.key === "Escape") leaveHall()
      if (phase === "sitting" && event.key === "Escape") {
        if (chapterId) closeChapter()
        else stand()
      }
      if (phase === "sitting" && settled && !chapterId) {
        const index = Number(event.key) - 1
        if (Number.isInteger(index) && index >= 0 && index < CHAPTERS.length) {
          openChapter(CHAPTERS[index].id)
        }
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [beginEntry, chapterId, closeChapter, closeComputer, closeNightstand, closeWardrobe, focused, gate, introduced, leaveHall, leaveOffice, leaveRoom, openChapter, phase, pickSeat, settled, skip, stand, turnAvatar])

  if (!webgl) return <FlatCampus />

  const seat = phase === "officeSit" ? officeSeatById(seatId) : seatById(seatId)
  const activeId = phase === "inside" ? hovered || focused : seatId

  return (
    <div
      data-experience
      className="relative h-full w-full touch-none bg-[#140f0c]"
      onPointerMove={look}
      onPointerDown={(event) => {
        if ((phase === "room" || phase === "office") && event.pointerType !== "mouse") {
          dragRef.current = { x: event.clientX, y: event.clientY, ...lookRef.current }
        }
        if (phase === "wardrobe" && event.target instanceof HTMLCanvasElement) {
          spinRef.current = { x: event.clientX, yaw: avatarYawRef.current }
        }
      }}
      onPointerUp={() => {
        dragRef.current = null
        spinRef.current = null
      }}
      onPointerCancel={() => {
        dragRef.current = null
        spinRef.current = null
      }}
    >
      <Canvas
        shadows
        frameloop={covered || watching ? "demand" : "always"}
        dpr={[1, 1.5]}
        camera={{ position: OUTSIDE.position, fov: OUTSIDE.fov, near: 0.05, far: 90 }}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          toneMapping: ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
          outputColorSpace: SRGBColorSpace,
        }}
      >
        <color attach="background" args={["#cbb89f"]} />
        <Lights seated={phase === "sitting"} away={inRoom(phase) || inOffice(phase)} openRef={openRef} />
        <group visible={phase !== "wardrobe" && phase !== "computer"}>
          <Hall />
          <Doors openRef={openRef} phase={phase} onOpen={() => beginEntry("hall")} />
          <RoomDoor phase={phase} amountRef={roomDoorRef} onOpen={() => beginEntry("room")} />
          <OfficeDoor phase={phase} amountRef={officeDoorRef} onOpen={enterOffice} />
          <Seating phase={phase} activeId={activeId} onHover={setHovered} onPick={pickSeat} />
          <Motes />
          <Suspense fallback={null}>
            <Signage />
            <Blackboard
              showMenu={phase === "sitting" && settled && introduced !== false}
              chapterId={chapterId}
              onSelect={openChapter}
              onBack={closeChapter}
            />
          </Suspense>
        </group>
        <Bedroom
          phase={phase}
          reduced={reduced}
          character={character}
          name={student?.name ?? ""}
          avatarYawRef={avatarYawRef}
          onWardrobe={openWardrobe}
          onComputer={() => {
            if (introduced === false) return
            openComputer()
          }}
          onNightstand={openNightstand}
          onNightstandClose={closeNightstand}
        />
        <Office phase={phase} reduced={reduced} seatId={phase === "office" || phase === "officeSit" ? seatId : null} onLeave={leaveOffice} onSit={pickOfficeSeat} />
        <Director
          phase={phase}
          phaseAt={phaseAt}
          reduced={reduced}
          seat={seat}
          openRef={openRef}
          roomDoorRef={roomDoorRef}
          officeDoorRef={officeDoorRef}
          lookRef={lookRef}
          onRoomReached={roomReached}
          onLeftRoom={roomLeft}
          onLeftHall={hallLeft}
          onOfficeReached={officeReached}
          onLeftOffice={officeLeft}
          onEntered={() => go("inside")}
          onSat={() => {
            setSettled(true)
            if (phaseNow.current === "sitting") sound.writeMenu()
          }}
        />
      </Canvas>
      <div id={FADE_ID} aria-hidden className="pointer-events-none absolute inset-0 z-[5] bg-[#07080b]" style={{ opacity: 0 }} />
      <Hud
        phase={phase}
        seat={seat}
        hovered={phase === "inside" ? hovered || focused : null}
        chapterId={chapterId}
        onOpen={() => beginEntry("hall")}
        onSkip={() => beginEntry("direct")}
        onStand={stand}
        onRoom={() => beginEntry("room")}
        student={student}
        onRename={(name) => {
          const next = { name, email: student?.email ?? "" }
          setStudent(next)
          try {
            const previous = storedStudent()
            window.localStorage.setItem(
              "camilia-student",
              JSON.stringify(previous?.local || localOnly ? { ...next, local: true } : next),
            )
          } catch {
            // The name still stays on the student record.
          }
          if (academyReady && !localOnly) {
            fetch("/api/academy/profile", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ name }),
            }).catch(() => {})
          }
        }}
        guided={Boolean(student) && introduced !== true && !gate}
        onSignOut={() => {
          setStudent(null)
          setLocalOnly(false)
          setIntroduced(null)
          tourHop.current = null
          setTraveling(false)
          try {
            window.localStorage.removeItem("camilia-student")
          } catch {
            // Signing out still clears the visit.
          }
          if (academyReady) fetch("/api/academy/logout", { method: "POST" }).catch(() => {})
        }}
        onLeaveRoom={leaveRoom}
        onOffice={enterOffice}
        onLeaveOffice={leaveOffice}
        onCloseNightstand={closeNightstand}
        onLeaveHall={leaveHall}
        onSelect={openChapter}
        onBack={closeChapter}
        muted={muted}
        onToggleSound={toggleSound}
      />
      {gate && (
        <Enrollment
          configured={academyReady}
          onClose={() => setGate(null)}
          onEnrolled={(next, local) => {
            setStudent(next)
            setLocalOnly(Boolean(local))
            const action = gate
            setGate(null)
            const resume = (seen: boolean) => {
              setIntroduced(seen)
              if (!seen || !action) return
              if (action === "hall") openDoors()
              else if (action === "direct") skip()
              else enterRoom()
            }
            if (!academyReady || local) {
              resume(arrivalSeen())
              return
            }
            fetch("/api/academy/progress")
              .then((response) => response.json())
              .then((progress: { introduced?: boolean; character?: Character }) => {
                if (progress?.character) {
                  saveCharacter(progress.character)
                  setCharacter(progress.character)
                  setCreated(true)
                }
                resume(Boolean(progress?.introduced))
              })
              .catch(() => resume(false))
          }}
        />
      )}
      {introduced === false && !gate && student && arrivalBeat(phase, settled, traveling) && (
        <Tour
          beat={arrivalBeat(phase, settled, traveling)!}
          onNext={continueArrival}
          onSkip={finishArrival}
        />
      )}
      {phase === "sitting" && chapterId === "cours" && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-end justify-center px-3 pt-16 pb-4 sm:items-center sm:px-16 sm:pt-16 sm:pb-10">
          <div className="pointer-events-auto h-[min(720px,calc(100%-1rem))] w-full max-w-3xl overflow-hidden rounded-3xl border border-[#e7d3b0] shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
            <Courses name={student?.name ?? ""} onLeave={closeChapter} />
          </div>
        </div>
      )}
      <ComputerDesktop open={phase === "computer"} onLeave={closeComputer} guided={introduced === false} name={student?.name ?? ""} />
      <WardrobePanel
        open={phase === "wardrobe"}
        character={character}
        onChoose={chooseBody}
        created={created}
        onChange={updateCharacter}
        onCreate={createCharacter}
        onDone={closeWardrobe}
        onTurn={turnAvatar}
      />
    </div>
  )
}
