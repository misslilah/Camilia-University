import { handTyped, letterMarks, lineReady } from "./obedience.ts"

export const MAX_INSTRUCTIONS = 16
export const MAX_PHRASE_CHARS = 240
export const MAX_CHECK_CHARS = 160

const ID = /^[a-zA-Z0-9_-]{1,80}$/

export type PhraseInstruction = { id: string; kind: "phrase"; text: string }
export type CheckInstruction = { id: string; kind: "check"; text: string }
export type PostInstruction = PhraseInstruction | CheckInstruction

export type InstructionDraft = { id: string; kind: "phrase" | "check"; text: string }

export type CheckMark = "done" | "cant"

export type PostTasks = {
  phrases: Record<string, true>
  checks: Record<string, CheckMark>
}

export type TaskProgress = Record<string, PostTasks>

export type TaskStore = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function cleanInstruction(value: string, max: number) {
  return value.replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max)
}

export function parseInstructions(value: unknown): PostInstruction[] {
  let source = value
  if (typeof value === "string") {
    try {
      source = JSON.parse(value) as unknown
    } catch {
      return []
    }
  }
  if (!Array.isArray(source)) return []
  const used = new Set<string>()
  const instructions: PostInstruction[] = []
  for (const item of source) {
    if (instructions.length >= MAX_INSTRUCTIONS) break
    if (!item || typeof item !== "object") continue
    const row = item as Record<string, unknown>
    const kind = row.kind === "phrase" || row.kind === "check" ? row.kind : null
    if (!kind) continue
    const text = cleanInstruction(typeof row.text === "string" ? row.text : "", kind === "phrase" ? MAX_PHRASE_CHARS : MAX_CHECK_CHARS)
    if (!text) continue
    const preferred = typeof row.id === "string" ? row.id : ""
    let id = ID.test(preferred) ? preferred : `${kind}-${instructions.length + 1}`
    if (used.has(id)) {
      let n = 2
      while (used.has(`${id}-${n}`)) n += 1
      id = `${id}-${n}`.slice(0, 80)
    }
    used.add(id)
    instructions.push(kind === "phrase" ? { id, kind, text } : { id, kind, text })
  }
  return instructions
}

export function visibleInstructions(open: boolean, value: unknown) {
  if (!open) return []
  return parseInstructions(value)
}

export function instructionsForUpload(drafts: InstructionDraft[]): { ok: true; instructions: PostInstruction[] } | { ok: false; error: string } {
  if (drafts.length > MAX_INSTRUCTIONS) return { ok: false, error: "Remove an instruction before upload." }
  if (drafts.some((draft) => cleanInstruction(draft.text, 400).length === 0)) {
    return { ok: false, error: "Write each instruction, or remove it before upload." }
  }
  const instructions = parseInstructions(drafts)
  if (instructions.length !== drafts.length) return { ok: false, error: "Write each instruction, or remove it before upload." }
  return { ok: true, instructions }
}

export function draftsFromInstructions(instructions: PostInstruction[]): InstructionDraft[] {
  return instructions.map((item) => ({ id: item.id, kind: item.kind, text: item.text }))
}

export function taskStudent(student: string) {
  const who = student.trim().replace(/\s+/g, " ").slice(0, 80)
  return who || "guest"
}

export function taskProgressKey(student: string) {
  return `camilia-patreon-tasks:${taskStudent(student)}`
}

function emptyTasks(): PostTasks {
  return { phrases: {}, checks: {} }
}

function parseProgress(value: unknown): TaskProgress {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {}
  const progress: TaskProgress = {}
  for (const [postId, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!ID.test(postId) || !raw || typeof raw !== "object") continue
    const row = raw as Record<string, unknown>
    const phrases: Record<string, true> = {}
    if (row.phrases && typeof row.phrases === "object" && !Array.isArray(row.phrases)) {
      for (const [id, done] of Object.entries(row.phrases as Record<string, unknown>)) {
        if (done === true && ID.test(id)) phrases[id] = true
      }
    }
    const checks: Record<string, CheckMark> = {}
    if (row.checks && typeof row.checks === "object" && !Array.isArray(row.checks)) {
      for (const [id, mark] of Object.entries(row.checks as Record<string, unknown>)) {
        if ((mark === "done" || mark === "cant") && ID.test(id)) checks[id] = mark
      }
    }
    progress[postId] = { phrases, checks }
  }
  return progress
}

export function readTaskProgress(student: string, store: TaskStore): TaskProgress {
  try {
    const raw = store.getItem(taskProgressKey(student))
    if (!raw) return {}
    const parsed = JSON.parse(raw) as { student?: unknown; posts?: unknown }
    if (parsed?.student !== taskStudent(student)) return {}
    return parseProgress(parsed.posts)
  } catch {
    return {}
  }
}

export function writeTaskProgress(student: string, progress: TaskProgress, store: TaskStore) {
  try {
    store.setItem(taskProgressKey(student), JSON.stringify({ student: taskStudent(student), posts: progress }))
    return true
  } catch {
    return false
  }
}

export function acceptPhrase(student: string, postId: string, phraseId: string, store: TaskStore): TaskProgress | null {
  if (!ID.test(postId) || !ID.test(phraseId)) return null
  const progress = readTaskProgress(student, store)
  const post = progress[postId] ?? emptyTasks()
  const next: TaskProgress = { ...progress, [postId]: { ...post, phrases: { ...post.phrases, [phraseId]: true } } }
  return writeTaskProgress(student, next, store) ? next : null
}

export function toggleCheck(current: CheckMark | "open" | undefined, choice: CheckMark): CheckMark | "open" {
  return current === choice ? "open" : choice
}

export function setCheck(student: string, postId: string, checkId: string, mark: CheckMark | "open", store: TaskStore): TaskProgress | null {
  if (!ID.test(postId) || !ID.test(checkId)) return null
  const progress = readTaskProgress(student, store)
  const post = progress[postId] ?? emptyTasks()
  const checks = { ...post.checks }
  if (mark === "open") delete checks[checkId]
  else checks[checkId] = mark
  const next: TaskProgress = { ...progress, [postId]: { ...post, checks } }
  return writeTaskProgress(student, next, store) ? next : null
}

export function phraseMarks(target: string, typed: string) {
  return letterMarks(target, typed)
}

export function phraseReady(target: string, typed: string) {
  return lineReady(target, typed)
}

export function phraseTyped(previous: string, next: string) {
  return handTyped(previous, next)
}
