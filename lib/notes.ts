export const OBEDIENCE_TASK = "Obedience Training"
export const MAX_TODOS = 80
export const MAX_TODO_TEXT = 240

const LIST_KEY = "camilia-notes"
const VISIT_KEY = "camilia-notes-visit"

type KeyValue = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export type TodoItem = {
  id: string
  text: string
  done: boolean
}

export type NoteMemory = {
  local: KeyValue
  session: KeyValue
}

function studentKey(name: string) {
  const trimmed = name.trim()
  return trimmed || "Student"
}

export function createTodoId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID()
  return `todo${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`
}

export function sanitizeTodos(value: unknown): TodoItem[] {
  if (!Array.isArray(value)) return []
  const items: TodoItem[] = []
  const seen = new Set<string>()
  for (const row of value) {
    if (items.length >= MAX_TODOS) break
    if (!row || typeof row !== "object") continue
    const item = row as Record<string, unknown>
    const id = typeof item.id === "string" ? item.id.trim() : ""
    const text = typeof item.text === "string" ? item.text.trim().replace(/\s+/g, " ") : ""
    if (!/^[A-Za-z0-9-]{8,80}$/.test(id) || seen.has(id)) continue
    if (!text || text.length > MAX_TODO_TEXT) continue
    seen.add(id)
    items.push({ id, text, done: item.done === true })
  }
  return items
}

function memoryOf(memory?: NoteMemory): NoteMemory | null {
  if (memory) return memory
  if (typeof window === "undefined") return null
  return { local: window.localStorage, session: window.sessionStorage }
}

function readItems(who: string, local: KeyValue) {
  try {
    const parsed = JSON.parse(local.getItem(LIST_KEY) || "") as { name?: unknown; items?: unknown }
    if (parsed?.name !== who) return []
    return sanitizeTodos(parsed.items)
  } catch {
    return []
  }
}

function writeItems(who: string, items: TodoItem[], local: KeyValue) {
  try {
    local.setItem(LIST_KEY, JSON.stringify({ name: who, items }))
  } catch {
    // The desk still shows this visit when storage is blocked.
  }
}

function readVisit(session: KeyValue) {
  try {
    const parsed = JSON.parse(session.getItem(VISIT_KEY) || "") as { name?: unknown; id?: unknown }
    if (typeof parsed?.name !== "string" || typeof parsed?.id !== "string") return null
    return { name: parsed.name, id: parsed.id }
  } catch {
    return null
  }
}

function sameTodos(left: TodoItem[], right: TodoItem[]) {
  if (left.length !== right.length) return false
  return left.every((item, index) => {
    const other = right[index]
    return other !== undefined && item.id === other.id && item.text === other.text && item.done === other.done
  })
}

function mergeTodos(local: TodoItem[], remote: TodoItem[]) {
  const localById = new Map(local.map((item) => [item.id, item]))
  const seen = new Set<string>()
  const merged: TodoItem[] = []
  for (const item of remote) {
    const here = localById.get(item.id)
    merged.push(here ? { id: item.id, text: here.text, done: item.done || here.done } : item)
    seen.add(item.id)
  }
  for (const item of local) {
    if (seen.has(item.id)) continue
    merged.push(item)
  }
  return merged.slice(-MAX_TODOS)
}

function notify() {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event("camilia-notes"))
}

function pushTodos(items: TodoItem[]) {
  if (typeof window === "undefined" || typeof window.fetch !== "function") return
  window
    .fetch("/api/academy/progress", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ todos: items }),
    })
    .catch(() => {})
}

function commit(who: string, items: TodoItem[], local: KeyValue) {
  const current = readItems(who, local)
  if (sameTodos(current, items)) return current
  writeItems(who, items, local)
  notify()
  pushTodos(items)
  return items
}

export function loadTodos(name: string, memory?: NoteMemory) {
  const box = memoryOf(memory)
  if (!box) return []
  return readItems(studentKey(name), box.local)
}

// One Obedience Training row for this browser session. A reload keeps the
// same row. A later visit, with a fresh session, adds another.
export function ensureVisitTask(name: string, memory?: NoteMemory) {
  const box = memoryOf(memory)
  const who = studentKey(name)
  if (!box) return []
  const items = readItems(who, box.local)
  const visit = readVisit(box.session)
  if (visit?.name === who && items.some((item) => item.id === visit.id)) return items
  const id = createTodoId()
  const next = [...items, { id, text: OBEDIENCE_TASK, done: false }].slice(-MAX_TODOS)
  try {
    box.session.setItem(VISIT_KEY, JSON.stringify({ name: who, id }))
  } catch {
    // Without the visit mark, the next load may add the line again.
  }
  return commit(who, next, box.local)
}

export function addTodo(name: string, text: string, memory?: NoteMemory) {
  const box = memoryOf(memory)
  const who = studentKey(name)
  if (!box) return []
  const clean = text.trim().replace(/\s+/g, " ")
  if (!clean || clean.length > MAX_TODO_TEXT) return readItems(who, box.local)
  const items = readItems(who, box.local)
  if (items.length >= MAX_TODOS) return items
  return commit(who, [...items, { id: createTodoId(), text: clean, done: false }], box.local)
}

export function toggleTodo(name: string, id: string, memory?: NoteMemory) {
  const box = memoryOf(memory)
  const who = studentKey(name)
  if (!box) return []
  const items = readItems(who, box.local)
  let changed = false
  const next = items.map((item) => {
    if (item.id !== id) return item
    changed = true
    return { ...item, done: !item.done }
  })
  if (!changed) return items
  return commit(who, next, box.local)
}

// Check only the row this visit added. An older sitting stays as the student left it.
export function completeSessionTask(name: string, memory?: NoteMemory) {
  const box = memoryOf(memory)
  const who = studentKey(name)
  if (!box) return []
  const visit = readVisit(box.session)
  const items = readItems(who, box.local)
  if (!visit || visit.name !== who) return items
  let changed = false
  const next = items.map((item) => {
    if (item.id !== visit.id || item.done) return item
    changed = true
    return { ...item, done: true }
  })
  if (!changed) return items
  return commit(who, next, box.local)
}

export function subscribeNotes(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== LIST_KEY) return
    listener()
  }
  window.addEventListener("storage", onStorage)
  window.addEventListener("camilia-notes", listener)
  return () => {
    window.removeEventListener("storage", onStorage)
    window.removeEventListener("camilia-notes", listener)
  }
}

export async function hydrateTodos(
  name: string,
  options?: { memory?: NoteMemory; fetch?: (input: string, init?: RequestInit) => Promise<Response> },
) {
  const box = memoryOf(options?.memory)
  const who = studentKey(name)
  const fetchImpl =
    options?.fetch ?? (typeof window !== "undefined" && typeof window.fetch === "function" ? window.fetch.bind(window) : null)
  if (box && fetchImpl) {
    try {
      const response = await fetchImpl("/api/academy/progress")
      if (response.ok) {
        const body = (await response.json()) as { todos?: unknown }
        if (Array.isArray(body?.todos)) {
          const merged = mergeTodos(readItems(who, box.local), sanitizeTodos(body.todos))
          commit(who, merged, box.local)
        }
      }
    } catch {
      // The list on this computer still stands.
    }
  }
  return ensureVisitTask(name, options?.memory)
}
