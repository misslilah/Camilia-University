import assert from "node:assert/strict"
import test from "node:test"
import { grantGeneralXp, loadGeneral } from "./profile.ts"
import {
  OBEDIENCE_TASK,
  addTodo,
  completeSessionTask,
  ensureVisitTask,
  hydrateTodos,
  loadTodos,
  sanitizeTodos,
  toggleTodo,
  type NoteMemory,
} from "./notes.ts"

function memory(): NoteMemory & { sessionMap: Map<string, string> } {
  const localMap = new Map<string, string>()
  const sessionMap = new Map<string, string>()
  const box = (map: Map<string, string>) => ({
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value)
    },
  })
  return { local: box(localMap), session: box(sessionMap), sessionMap }
}

test("a visit adds one obedience line and a reload does not add another", () => {
  const box = memory()
  const first = ensureVisitTask("Lila", box)
  const second = ensureVisitTask("Lila", box)
  assert.equal(first.length, 1)
  assert.equal(first[0]?.text, OBEDIENCE_TASK)
  assert.equal(first[0]?.done, false)
  assert.equal(second.length, 1)
  assert.equal(second[0]?.id, first[0]?.id)
  assert.equal(loadTodos("Noa", box).length, 0)
  assert.equal(loadTodos("  Lila  ", box)[0]?.id, first[0]?.id)
})

test("a later visit adds a new line even when the earlier one is checked", () => {
  const box = memory()
  const first = ensureVisitTask("Lila", box)
  const checked = completeSessionTask("Lila", box)
  assert.equal(checked[0]?.done, true)
  assert.equal(grantGeneralXp("Lila", "sitting-1", box.local), 1)
  box.sessionMap.clear()
  const later = ensureVisitTask("Lila", box)
  assert.equal(later.length, 2)
  assert.equal(later[0]?.done, true)
  assert.equal(later[1]?.text, OBEDIENCE_TASK)
  assert.equal(later[1]?.done, false)
  const finished = completeSessionTask("Lila", box)
  assert.equal(finished[0]?.done, true)
  assert.equal(finished[1]?.done, true)
  assert.equal(grantGeneralXp("Lila", "sitting-1", box.local), 1)
  assert.equal(grantGeneralXp("Lila", "sitting-2", box.local), 2)
  assert.equal(loadGeneral("Lila", box.local), 2)
  assert.equal(loadGeneral("Noa", box.local), 0)
})

test("leaving early does not check the line or grant xp", () => {
  const box = memory()
  ensureVisitTask("Lila", box)
  addTodo("Lila", "  Buy ink  ", box)
  const toggled = toggleTodo("Lila", loadTodos("Lila", box)[1]?.id ?? "", box)
  assert.deepEqual(
    toggled.map((item) => ({ text: item.text, done: item.done })),
    [
      { text: OBEDIENCE_TASK, done: false },
      { text: "Buy ink", done: true },
    ],
  )
  assert.equal(addTodo("Lila", "   ", box).length, 2)
  assert.equal(loadGeneral("Lila", box.local), 0)
  assert.equal(loadTodos("Lila", box)[0]?.done, false)
})

test("a saved list drops junk and a remote list does not replace this visit", async () => {
  assert.deepEqual(
    sanitizeTodos([
      { id: "short", text: "No", done: false },
      { id: "remote-item", text: "  Read the board  ", done: false },
      { id: "remote-item", text: "Duplicate", done: true },
      { id: "blank-text", text: "   ", done: false },
      { id: "../secret", text: "No", done: false },
      null,
    ]),
    [{ id: "remote-item", text: "Read the board", done: false }],
  )

  const box = memory()
  const visit = ensureVisitTask("Lila", box)
  const id = visit[0]?.id ?? ""
  await hydrateTodos("Lila", {
    memory: box,
    fetch: async () =>
      new Response(
        JSON.stringify({
          todos: [
            { id: "remote-item", text: "Read the board", done: true },
            { id, text: "Obedience Training", done: false },
            { id: "nope", text: "Dropped", done: false },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
  })
  const items = loadTodos("Lila", box)
  assert.deepEqual(
    items.map((item) => ({ text: item.text, done: item.done })),
    [
      { text: "Read the board", done: true },
      { text: OBEDIENCE_TASK, done: false },
    ],
  )
  assert.equal(items.filter((item) => item.text === OBEDIENCE_TASK).length, 1)
})
