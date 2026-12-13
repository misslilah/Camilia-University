"use client"

import { useEffect, useRef, useState } from "react"
import {
  MAX_CHECK_CHARS,
  MAX_INSTRUCTIONS,
  MAX_PHRASE_CHARS,
  acceptPhrase,
  draftsFromInstructions,
  instructionsForUpload,
  phraseMarks,
  phraseReady,
  phraseTyped,
  readTaskProgress,
  setCheck,
  toggleCheck,
  type CheckMark,
  type InstructionDraft,
  type PostInstruction,
  type TaskProgress,
} from "@/lib/patreon-instructions"
import { cn } from "@/lib/utils"

function store() {
  return window.localStorage
}

export function UploadInstructionFields({
  drafts,
  onChange,
  disabled,
  removeLabel = "Remove before upload",
}: {
  drafts: InstructionDraft[]
  onChange: (next: InstructionDraft[]) => void
  disabled: boolean
  removeLabel?: string
}) {
  const full = drafts.length >= MAX_INSTRUCTIONS
  const add = (kind: InstructionDraft["kind"]) => {
    if (disabled || full) return
    onChange([...drafts, { id: crypto.randomUUID(), kind, text: "" }])
  }
  return (
    <div className="rounded-[16px] bg-white/90 px-3 py-3 text-[#5c2144]">
      <p className="text-[12px] font-semibold text-[#7a2450]">Instructions</p>
      {drafts.length === 0 ? (
        <p className="mt-1 text-[12px] text-[#8a3a60]">No instructions on this upload.</p>
      ) : (
        <ul className="mt-2 flex max-h-52 flex-col gap-2 overflow-y-auto">
          {drafts.map((draft) => (
            <li key={draft.id} className="flex flex-col gap-2 rounded-xl bg-[#fff4f8] px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#7a2450]">{draft.kind === "phrase" ? "Line to write" : "Instruction to check"}</span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onChange(drafts.filter((item) => item.id !== draft.id))}
                  className="h-8 shrink-0 rounded-full bg-white px-3 text-[12px] font-semibold text-[#c2185b] hover:bg-[#ffe0ec] disabled:opacity-50"
                >
                  {removeLabel}
                </button>
              </div>
              <textarea
                value={draft.text}
                rows={2}
                maxLength={draft.kind === "phrase" ? MAX_PHRASE_CHARS : MAX_CHECK_CHARS}
                disabled={disabled}
                spellCheck={draft.kind !== "phrase"}
                autoCapitalize="off"
                autoCorrect="off"
                aria-label={draft.kind === "phrase" ? "Line to write" : "Instruction to check"}
                placeholder={draft.kind === "phrase" ? "Exact line the student must type" : "Short instruction"}
                onChange={(event) => {
                  const text = event.target.value.replace(/[\u0000-\u001f]/g, " ")
                  onChange(drafts.map((item) => (item.id === draft.id ? { ...item, text } : item)))
                }}
                className="w-full min-w-0 resize-none rounded-xl border border-[#f3b6d2] bg-white px-3 py-2 text-sm text-[#5a1840] outline-none focus-visible:ring-2 focus-visible:ring-[#c2185b]"
              />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={disabled || full}
          onClick={() => add("phrase")}
          className="h-8 rounded-full bg-[#c72d6e] px-3 text-[12px] font-semibold text-white hover:bg-[#b02562] disabled:opacity-50"
        >
          Add a line to write
        </button>
        <button
          type="button"
          disabled={disabled || full}
          onClick={() => add("check")}
          className="h-8 rounded-full bg-white px-3 text-[12px] font-semibold text-[#7a2450] ring-1 ring-[#f3b6d2] hover:bg-[#fff4f8] disabled:opacity-50"
        >
          Add an instruction they can check
        </button>
      </div>
    </div>
  )
}

function PhraseBox({ target, onAccept }: { target: string; onAccept: () => void }) {
  const [value, setValue] = useState("")
  const [miss, setMiss] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const latest = useRef({ value, target, onAccept })
  latest.current = { value, target, onAccept }
  const marks = phraseMarks(target, value)
  const wrong = marks.some((mark) => mark.wrong)

  useEffect(() => {
    const node = field.current
    if (!node) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || event.repeat) return
      event.preventDefault()
      const current = latest.current
      if (phraseReady(current.target, current.value)) {
        setMiss(false)
        current.onAccept()
        return
      }
      setMiss(true)
      const wrap = box.current
      if (!wrap) return
      wrap.classList.remove("writing-shake")
      void wrap.offsetWidth
      wrap.classList.add("writing-shake")
    }
    node.addEventListener("keydown", onKey)
    return () => node.removeEventListener("keydown", onKey)
  }, [])

  return (
    <div ref={box}>
      <p className="text-sm font-medium break-words text-[#5a1840]">{target}</p>
      <div className={cn("relative mt-2 rounded-2xl border bg-white", wrong ? "border-[#c13535]/50" : "border-[#f3b6d2]")}>
        <div aria-hidden className="pointer-events-none min-h-14 px-3 py-2 text-sm leading-6 break-words whitespace-pre-wrap">
          {marks.length === 0 ? (
            <span className="text-[#8a3a60]/70">Write the line, then press Enter</span>
          ) : (
            marks.map((mark, index) => (
              <span key={`${index}-${mark.char}`} className={mark.wrong ? "text-[#c13535]" : "text-[#5a1840]"}>
                {mark.char}
              </span>
            ))
          )}
        </div>
        <textarea
          ref={field}
          value={value}
          rows={2}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          aria-label="Write this line"
          aria-invalid={wrong || miss}
          className="absolute inset-0 resize-none bg-transparent px-3 py-2 text-sm leading-6 text-transparent caret-[#5a1840] outline-none"
          onCopy={(event) => event.preventDefault()}
          onCut={(event) => event.preventDefault()}
          onPaste={(event) => event.preventDefault()}
          onDrop={(event) => event.preventDefault()}
          onBeforeInput={(event) => {
            const native = event.nativeEvent
            if (native instanceof InputEvent && (native.inputType === "insertFromPaste" || native.inputType === "insertFromDrop")) event.preventDefault()
          }}
          onChange={(event) => {
            const next = phraseTyped(value, event.target.value)
            if (next === value) event.target.value = value
            setValue(next)
            setMiss(false)
          }}
        />
      </div>
      {miss && (
        <p role="status" className="mt-1 text-[12px] text-[#8a3a60]">
          That is not the line yet.
        </p>
      )}
    </div>
  )
}

export function PostInstructionList({
  postId,
  instructions,
  student,
}: {
  postId: string
  instructions: PostInstruction[]
  student: string
}) {
  const [progress, setProgress] = useState<TaskProgress | null>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    setProgress(readTaskProgress(student, store()))
    setError("")
  }, [student])

  if (instructions.length === 0) return null

  const tasks = progress?.[postId]
  const saveError = "These answers could not be saved on this computer."

  function accept(phraseId: string) {
    const next = acceptPhrase(student, postId, phraseId, store())
    if (!next) {
      setError(saveError)
      return
    }
    setError("")
    setProgress(next)
  }

  function choose(checkId: string, current: CheckMark | "open" | undefined, choice: CheckMark) {
    const next = setCheck(student, postId, checkId, toggleCheck(current, choice), store())
    if (!next) {
      setError(saveError)
      return
    }
    setError("")
    setProgress(next)
  }

  return (
    <section aria-label="Instructions" className="mt-3 flex flex-col gap-3 rounded-2xl bg-white px-3 py-3">
      <h3 className="text-[12px] font-semibold tracking-wide text-[#7a2450] uppercase">Instructions</h3>
      {progress === null ? (
        <p className="text-sm text-[#8a3a60]">Opening your answers…</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {instructions.map((item) => {
            if (item.kind === "phrase") {
              const written = tasks?.phrases[item.id] === true
              return (
                <li key={item.id}>
                  {written ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="min-w-0 text-sm font-medium break-words text-[#5a1840]">{item.text}</p>
                      <span className="rounded-full bg-[#fff4f8] px-2 py-0.5 text-[11px] font-semibold text-[#c2185b]">Written</span>
                    </div>
                  ) : (
                    <PhraseBox target={item.text} onAccept={() => accept(item.id)} />
                  )}
                </li>
              )
            }
            const mark = tasks?.checks[item.id]
            return (
              <li key={item.id} className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex min-w-0 flex-1 items-start gap-2 text-sm text-[#5a1840]">
                    <input
                      type="checkbox"
                      checked={mark === "done"}
                      onChange={() => choose(item.id, mark, "done")}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#c2185b]"
                    />
                    <span className="min-w-0 break-words">{item.text}</span>
                  </label>
                  <button
                    type="button"
                    aria-pressed={mark === "cant"}
                    onClick={() => choose(item.id, mark, "cant")}
                    className={cn(
                      "h-8 shrink-0 rounded-full px-3 text-[12px] font-semibold",
                      mark === "cant" ? "bg-[#5c2144] text-white" : "bg-[#fff4f8] text-[#7a2450] ring-1 ring-[#f3b6d2]",
                    )}
                  >
                    I can't
                  </button>
                </div>
                {mark === "cant" && <p className="text-[12px] text-[#5c2144]">Marked as I can't.</p>}
              </li>
            )
          })}
        </ol>
      )}
      {error && (
        <p role="alert" className="text-sm text-[#8d2b2b]">
          {error}
        </p>
      )}
    </section>
  )
}

export function InstructionEditor({
  instructions,
  disabled,
  onSave,
}: {
  instructions: PostInstruction[]
  disabled: boolean
  onSave: (instructions: PostInstruction[]) => Promise<string | null>
}) {
  const [open, setOpen] = useState(false)
  const [drafts, setDrafts] = useState<InstructionDraft[]>([])
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  if (!open) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setDrafts(draftsFromInstructions(instructions))
          setError("")
          setOpen(true)
        }}
        className="mt-2 h-8 rounded-full bg-white px-3 text-[12px] font-semibold text-[#c2185b] hover:bg-[#ffe0ec] disabled:opacity-50"
      >
        {instructions.length === 0 ? "Add instructions" : "Edit instructions"}
      </button>
    )
  }

  return (
    <div className="mt-2 flex flex-col gap-2">
      <UploadInstructionFields drafts={drafts} onChange={setDrafts} disabled={disabled || busy} removeLabel="Remove" />
      {error && (
        <p role="alert" className="text-sm text-[#8d2b2b]">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => {
            const ready = instructionsForUpload(drafts)
            if (!ready.ok) {
              setError(ready.error)
              return
            }
            setBusy(true)
            setError("")
            void onSave(ready.instructions)
              .then((message) => {
                if (message) {
                  setError(message)
                  return
                }
                setOpen(false)
              })
              .finally(() => setBusy(false))
          }}
          className="h-8 rounded-full bg-[#c72d6e] px-3 text-[12px] font-semibold text-white disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save instructions"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setOpen(false)}
          className="h-8 rounded-full bg-white px-3 text-[12px] font-semibold text-[#7a2450]"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}
