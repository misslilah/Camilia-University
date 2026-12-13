import assert from "node:assert/strict"
import { mkdtemp, rm } from "fs/promises"
import { tmpdir } from "os"
import path from "path"
import test from "node:test"
import { sampleLibrary, type LibraryItem } from "./patreon-access.ts"
import { loadLocalPosts, mergeLibraryPosts, postsFromJson, updateLocalInstructions, writeLocalPosts } from "./patreon-local.ts"

const post = {
  id: "local-studio-task",
  kind: "video" as const,
  name: "Evening task",
  size: 1200,
  mime: "video/mp4",
  addedAt: 1_760_000_000_000,
  duration: 12,
  tierTitle: "Listeners",
  tierCents: 300,
  instructions: [
    { id: "line-here", kind: "phrase" as const, text: "I am here." },
    { id: "check-sit", kind: "check" as const, text: "Sit up straight." },
  ],
}

test("a local post keeps its instructions and drops a broken row", () => {
  const posts = postsFromJson({ posts: [post, { id: "nope" }, { ...post, id: "local-studio-task" }] })
  assert.equal(posts.length, 1)
  assert.equal(posts[0]?.instructions[1]?.kind, "check")
  assert.deepEqual(postsFromJson("nope"), [])
})

test("reloading the local file still has the instructions", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "patreon-posts-"))
  const file = path.join(dir, "patreon-posts.json")
  try {
    assert.equal(await writeLocalPosts([post, { ...post, id: "other-task", name: "Other", instructions: [] }], file), true)
    const loaded = await loadLocalPosts(file)
    assert.equal(loaded[0]?.instructions?.[0]?.text, "I am here.")
    assert.equal(loaded[0]?.locked, false)
    assert.equal(loaded[0]?.url, null)
    assert.equal(loaded[1]?.instructions?.length, 0)
    assert.equal(await updateLocalInstructions("local-studio-task", [{ id: "check-sit", kind: "check", text: "Read it aloud." }], file), true)
    const again = await loadLocalPosts(file)
    assert.equal(again[0]?.instructions?.[0]?.text, "Read it aloud.")
    assert.equal(again[1]?.name, "Other")
    const merged = mergeLibraryPosts(sampleLibrary(), again)
    assert.equal(merged.items[0]?.id, "local-studio-task")
    assert.equal(merged.items.length, sampleLibrary().items.length + 2)
    assert.equal(mergeLibraryPosts(sampleLibrary(), []).notice, sampleLibrary().notice)
    const duplicate: LibraryItem = { ...again[0]!, id: "sample-video-welcome" }
    assert.equal(mergeLibraryPosts(sampleLibrary(), [duplicate]).items.filter((item) => item.id === "sample-video-welcome").length, 1)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
