import { mkdir, readFile, writeFile } from "fs/promises"
import path from "path"
import type { LibraryItem, LibraryStatus } from "./patreon-access.ts"
import { parseInstructions, type PostInstruction } from "./patreon-instructions.ts"

const FILE = path.join(process.cwd(), "data", "patreon-posts.json")
const ID = /^[a-zA-Z0-9_-]{1,80}$/

type StoredPost = {
  id: string
  kind: "audio" | "video"
  name: string
  size: number
  mime: string
  addedAt: number
  duration: number | null
  tierTitle: string
  tierCents: number | null
  instructions: PostInstruction[]
}

function text(value: unknown, max: number) {
  if (typeof value !== "string") return ""
  return value.replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().slice(0, max)
}

function postFromJson(value: unknown): StoredPost | null {
  if (!value || typeof value !== "object") return null
  const row = value as Record<string, unknown>
  const id = text(row.id, 80)
  const kind = row.kind === "audio" || row.kind === "video" ? row.kind : null
  const name = text(row.name, 120)
  const mime = text(row.mime, 120)
  const tierTitle = text(row.tierTitle, 80)
  const size = typeof row.size === "number" ? row.size : Number(row.size)
  const addedAt = typeof row.addedAt === "number" ? row.addedAt : Number(row.addedAt)
  if (!ID.test(id) || !kind || !name || !mime || !tierTitle) return null
  if (!Number.isInteger(size) || size < 0 || !Number.isFinite(addedAt)) return null
  const tierCents = typeof row.tierCents === "number" && Number.isFinite(row.tierCents) ? Math.round(row.tierCents) : null
  const duration = typeof row.duration === "number" && Number.isFinite(row.duration) ? row.duration : null
  return { id, kind, name, size, mime, addedAt, duration, tierTitle, tierCents, instructions: parseInstructions(row.instructions) }
}

export function postsFromJson(value: unknown): StoredPost[] {
  const rows = Array.isArray(value)
    ? value
    : value && typeof value === "object" && Array.isArray((value as { posts?: unknown }).posts)
      ? (value as { posts: unknown[] }).posts
      : []
  const posts: StoredPost[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    const post = postFromJson(row)
    if (!post || seen.has(post.id)) continue
    seen.add(post.id)
    posts.push(post)
    if (posts.length >= 40) break
  }
  return posts
}

export function localPostItem(post: StoredPost): LibraryItem {
  return {
    id: post.id,
    kind: post.kind,
    name: post.name,
    size: post.size,
    mime: post.mime,
    addedAt: post.addedAt,
    duration: post.duration,
    tierTitle: post.tierTitle,
    tierCents: post.tierCents,
    sample: false,
    locked: false,
    url: null,
    instructions: post.instructions,
  }
}

export function mergeLibraryPosts(status: LibraryStatus, extra: LibraryItem[]): LibraryStatus {
  if (extra.length === 0) return status
  const seen = new Set(status.items.map((item) => item.id))
  const posts = extra.filter((item) => item.id && !seen.has(item.id))
  if (posts.length === 0) return status
  return { ...status, items: [...posts, ...status.items] }
}

async function readStored(file: string) {
  try {
    return postsFromJson(JSON.parse(await readFile(file, "utf8")))
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? (error as { code?: string }).code : ""
    if (code === "ENOENT" || error instanceof SyntaxError) return []
    return []
  }
}

async function writeStored(posts: StoredPost[], file: string) {
  try {
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, JSON.stringify({ posts }), "utf8")
    return true
  } catch {
    return false
  }
}

export async function loadLocalPosts(file = FILE): Promise<LibraryItem[]> {
  const posts = await readStored(file)
  return posts.map(localPostItem)
}

export async function writeLocalPosts(posts: StoredPost[], file = FILE) {
  return writeStored(posts, file)
}

export async function updateLocalInstructions(id: string, instructions: PostInstruction[], file = FILE) {
  if (!ID.test(id)) return false
  const posts = await readStored(file)
  const index = posts.findIndex((post) => post.id === id)
  if (index < 0) return false
  const current = posts[index]
  if (!current) return false
  posts[index] = { ...current, instructions: parseInstructions(instructions) }
  return writeStored(posts, file)
}
