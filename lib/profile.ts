export const SKILLS = [
  { id: "feminization", label: "Feminization", color: "#e7a0b0" },
  { id: "oral", label: "Oral", color: "#f0b48a" },
  { id: "anal", label: "Anal", color: "#c4a0d4" },
  { id: "cumplay", label: "Cumplay", color: "#e6d3a1" },
  { id: "humiliation", label: "Humiliation", color: "#d36b6b" },
] as const

export type SkillId = (typeof SKILLS)[number]["id"]
export type SkillXp = Record<SkillId, number>

const RANKS = ["Untrained", "Novice", "Practiced", "Devoted", "Adept", "Renowned"] as const
const LEVELS = ["Initiate", "Novice", "Student", "Apprentice", "Adept", "Devotee", "Prodigy", "Luminary"] as const

export function blankSkills(): SkillXp {
  return { feminization: 0, oral: 0, anal: 0, cumplay: 0, humiliation: 0 }
}

export function rankNeed(rank: number) {
  return 40 + Math.max(0, rank) * 30
}

export function describeRank(xp: number) {
  const safe = Number.isFinite(xp) && xp > 0 ? Math.floor(xp) : 0
  let rank = 0
  let spent = 0
  while (rank < RANKS.length - 1) {
    const need = rankNeed(rank)
    if (safe < spent + need) return { rank, title: RANKS[rank], into: safe - spent, need, xp: safe }
    spent += need
    rank += 1
  }
  const need = rankNeed(rank)
  return { rank, title: RANKS[rank], into: Math.min(need, safe - spent), need, xp: safe }
}

export function levelNeed(level: number) {
  return 100 + Math.max(0, level - 1) * 50
}

export function describeLevel(total: number) {
  const safe = Number.isFinite(total) && total > 0 ? Math.floor(total) : 0
  let level = 1
  let spent = 0
  while (level < 99) {
    const need = levelNeed(level)
    if (safe < spent + need) {
      return { level, title: LEVELS[Math.min(level - 1, LEVELS.length - 1)], into: safe - spent, need, total: safe }
    }
    spent += need
    level += 1
  }
  return { level, title: LEVELS[LEVELS.length - 1], into: 0, need: 1, total: safe }
}

export function totalXp(skills: SkillXp) {
  return SKILLS.reduce((sum, skill) => sum + skills[skill.id], 0)
}

export function displayedXp(skills: SkillXp, general: number) {
  return totalXp(skills) + cleanXp(general)
}

function sanitize(value: unknown) {
  const skills = blankSkills()
  if (!value || typeof value !== "object") return skills
  const row = value as Record<string, unknown>
  for (const skill of SKILLS) {
    const xp = row[skill.id]
    skills[skill.id] = typeof xp === "number" && Number.isFinite(xp) && xp > 0 ? Math.min(1_000_000, Math.floor(xp)) : 0
  }
  return skills
}

const PROFILE_KEY = "camilia-profile"
const MAX_RECEIPTS = 200

export type KeyValue = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

type ProfileRecord = {
  name: string
  skills: SkillXp
  general: number
  receipts: string[]
}

export function studentKey(name: string) {
  const trimmed = name.trim()
  return trimmed || "Student"
}

function cleanXp(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.min(1_000_000, Math.floor(value)) : 0
}

function cleanReceipts(value: unknown) {
  if (!Array.isArray(value)) return []
  const receipts: string[] = []
  for (const entry of value) {
    if (typeof entry !== "string") continue
    const receipt = entry.trim()
    if (!receipt || receipt.length > 80 || receipts.includes(receipt)) continue
    receipts.push(receipt)
  }
  return receipts.slice(-MAX_RECEIPTS)
}

function emptyRecord(name: string): ProfileRecord {
  return { name, skills: blankSkills(), general: 0, receipts: [] }
}

function profileBox(storage?: KeyValue) {
  if (storage) return storage
  if (typeof window === "undefined") return null
  return window.localStorage
}

function readProfile(name: string, storage?: KeyValue): ProfileRecord {
  const who = studentKey(name)
  const box = profileBox(storage)
  if (!box) return emptyRecord(who)
  try {
    const parsed = JSON.parse(box.getItem(PROFILE_KEY) || "") as { name?: unknown; skills?: unknown; general?: unknown; receipts?: unknown }
    if (parsed?.name !== who) return emptyRecord(who)
    return { name: who, skills: sanitize(parsed.skills), general: cleanXp(parsed.general), receipts: cleanReceipts(parsed.receipts) }
  } catch {
    return emptyRecord(who)
  }
}

function writeProfile(record: ProfileRecord, storage?: KeyValue) {
  const box = profileBox(storage)
  if (!box) return
  const next = {
    name: record.name,
    skills: sanitize(record.skills),
    general: cleanXp(record.general),
    receipts: record.receipts.slice(-MAX_RECEIPTS),
  }
  try {
    box.setItem(PROFILE_KEY, JSON.stringify(next))
  } catch {
    // The badge still shows for this visit when storage is blocked.
  }
  if (!storage && typeof window !== "undefined") window.dispatchEvent(new Event("camilia-profile"))
}

export function loadSkills(name: string, storage?: KeyValue): SkillXp {
  return readProfile(name, storage).skills
}

export function loadGeneral(name: string, storage?: KeyValue) {
  return readProfile(name, storage).general
}

export function saveSkills(name: string, skills: SkillXp, storage?: KeyValue) {
  const record = readProfile(name, storage)
  writeProfile({ ...record, skills: sanitize(skills) }, storage)
}

// One point on the general total, once per finished session. The receipt is
// that session, so opening the finished screen again does not count twice.
export function grantGeneralXp(name: string, receipt: string, storage?: KeyValue) {
  const record = readProfile(name, storage)
  const key = receipt.trim()
  if (!key || key.length > 80 || record.receipts.includes(key)) return record.general
  const general = Math.min(1_000_000, record.general + 1)
  writeProfile({ ...record, general, receipts: [...record.receipts, key] }, storage)
  return general
}
