import assert from "node:assert/strict"
import test from "node:test"
import { blankSkills, describeLevel, describeRank, displayedXp, grantGeneralXp, loadGeneral, totalXp } from "./profile.ts"

test("a new student is a level 1 initiate with empty skills", () => {
  const skills = blankSkills()
  const level = describeLevel(totalXp(skills))
  assert.equal(level.level, 1)
  assert.equal(level.title, "Initiate")
  assert.equal(level.into, 0)
  assert.equal(level.need, 100)
  for (const xp of Object.values(skills)) {
    const rank = describeRank(xp)
    assert.equal(rank.title, "Untrained")
    assert.equal(rank.into, 0)
    assert.equal(rank.need, 40)
  }
})

test("one hundred total xp reaches level 2", () => {
  const level = describeLevel(100)
  assert.equal(level.level, 2)
  assert.equal(level.into, 0)
  assert.equal(level.need, 150)
})

test("one finished sitting adds a single point to the general total", () => {
  const saved = new Map<string, string>()
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      saved.set(key, value)
    },
  }
  assert.equal(grantGeneralXp("Lila", "sitting-1", storage), 1)
  assert.equal(grantGeneralXp("Lila", "sitting-1", storage), 1)
  assert.equal(grantGeneralXp("  Lila  ", "sitting-2", storage), 2)
  assert.equal(loadGeneral("Noa", storage), 0)
  const skills = blankSkills()
  const level = describeLevel(displayedXp(skills, loadGeneral("Lila", storage)))
  assert.equal(level.level, 1)
  assert.equal(level.into, 2)
  assert.equal(describeRank(skills.feminization).xp, 0)
  const stored = JSON.parse(saved.get("camilia-profile") || "") as { name?: string; general?: number }
  assert.equal(stored.name, "Lila")
  assert.equal(stored.general, 2)
})

test("forty skill xp leaves the untrained rank", () => {
  const rank = describeRank(40)
  assert.equal(rank.title, "Novice")
  assert.equal(rank.into, 0)
  assert.equal(rank.need, 70)
})
