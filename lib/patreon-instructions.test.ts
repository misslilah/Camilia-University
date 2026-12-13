import assert from "node:assert/strict"
import test from "node:test"
import { letterMarks, lineReady } from "./obedience.ts"
import {
  acceptPhrase,
  instructionsForUpload,
  parseInstructions,
  phraseMarks,
  phraseReady,
  phraseTyped,
  readTaskProgress,
  setCheck,
  taskProgressKey,
  toggleCheck,
  visibleInstructions,
  type TaskStore,
} from "./patreon-instructions.ts"

function memory(): TaskStore {
  const saved = new Map<string, string>()
  return {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, value) => {
      saved.set(key, value)
    },
  }
}

test("an upload can mix lines to write and instructions to check", () => {
  const parsed = parseInstructions([
    { id: "line-1", kind: "phrase", text: "  I am here.  " },
    { kind: "nope", text: "skip" },
    { id: "check-1", kind: "check", text: "Sit up straight." },
    { id: "blank", kind: "phrase", text: "   " },
  ])
  assert.deepEqual(parsed, [
    { id: "line-1", kind: "phrase", text: "I am here." },
    { id: "check-1", kind: "check", text: "Sit up straight." },
  ])
  assert.deepEqual(parseInstructions(undefined), [])
  assert.deepEqual(instructionsForUpload([]), { ok: true, instructions: [] })
  assert.equal(instructionsForUpload([{ id: "a", kind: "phrase", text: "  " }]).ok, false)
})

test("a phrase is accepted only when every character matches, and a paste does not fill it", () => {
  const target = "I am here."
  assert.equal(phraseTyped("", "I"), "I")
  assert.equal(phraseTyped("", target), "")
  assert.equal(phraseReady(target, "I am her."), false)
  assert.equal(phraseMarks(target, "I am her.")[8]?.wrong, true)
  assert.deepEqual(
    letterMarks(target, "I am herx").map((mark) => mark.wrong),
    phraseMarks(target, "I am herx").map((mark) => mark.wrong),
  )
  assert.equal(lineReady(target, target), phraseReady(target, target))
  assert.equal(phraseReady(target, target), true)
})

test("a check can be done or can't, and another student's answers stay separate", () => {
  assert.equal(toggleCheck("open", "done"), "done")
  assert.equal(toggleCheck("done", "done"), "open")
  assert.equal(toggleCheck("done", "cant"), "cant")
  const store = memory()
  const lila = acceptPhrase("Lila", "post-1", "line-1", store)
  assert.equal(lila?.["post-1"]?.phrases["line-1"], true)
  const checked = setCheck("Lila", "post-1", "check-1", "done", store)
  assert.equal(checked?.["post-1"]?.checks["check-1"], "done")
  const cannot = setCheck("Lila", "post-1", "check-1", "cant", store)
  assert.equal(cannot?.["post-1"]?.checks["check-1"], "cant")
  assert.equal(cannot?.["post-1"]?.phrases["line-1"], true)
  assert.deepEqual(readTaskProgress("Mara", store), {})
  assert.notEqual(taskProgressKey("Lila"), taskProgressKey("Mara"))
  assert.deepEqual(visibleInstructions(false, [{ id: "line-1", kind: "phrase", text: "I am here." }]), [])
  assert.equal(visibleInstructions(true, [{ id: "line-1", kind: "phrase", text: "I am here." }]).length, 1)
})

test("a full store rejects another name written under the same key", () => {
  const store = memory()
  assert.equal(setCheck("Lila", "post-1", "check-1", "done", store) !== null, true)
  const raw = store.getItem(taskProgressKey("Lila"))
  assert.ok(raw)
  const parsed = JSON.parse(raw) as { student: string; posts: unknown }
  store.setItem(taskProgressKey("Lila"), JSON.stringify({ ...parsed, student: "Mara" }))
  assert.deepEqual(readTaskProgress("Lila", store), {})
})
