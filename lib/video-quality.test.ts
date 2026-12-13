import assert from "node:assert/strict"
import test from "node:test"
import { chosenQuality, fitFrame, qualitySteps } from "./video-quality.ts"

test("a 1080 source offers 480, 720, and 1080", () => {
  assert.deepEqual(qualitySteps(1080), [480, 720, 1080])
  assert.deepEqual(qualitySteps(2160), [480, 720, 1080])
})

test("a 720 source stops at 720", () => {
  assert.deepEqual(qualitySteps(720), [480, 720])
  assert.deepEqual(qualitySteps(1079), [480, 720])
})

test("a 480 source offers only 480", () => {
  assert.deepEqual(qualitySteps(480), [480])
  assert.deepEqual(qualitySteps(719), [480])
})

test("a shorter file is not labeled as 480", () => {
  assert.deepEqual(qualitySteps(360), [])
  assert.deepEqual(qualitySteps(0), [])
  assert.deepEqual(qualitySteps(Number.NaN), [])
})

test("1080p plays up to 1920×1080 and does not upscale", () => {
  assert.deepEqual(fitFrame(1920, 1080, 1080), { width: 1920, height: 1080 })
  assert.deepEqual(fitFrame(3840, 2160, 1080), { width: 1920, height: 1080 })
  assert.deepEqual(fitFrame(1280, 720, 720), { width: 1280, height: 720 })
  assert.deepEqual(fitFrame(640, 480, 480), { width: 640, height: 480 })
})

test("480p and 720p fit inside their pixel boxes", () => {
  assert.deepEqual(fitFrame(1920, 1080, 720), { width: 1280, height: 720 })
  assert.deepEqual(fitFrame(1920, 1080, 480), { width: 853, height: 480 })
  const portrait = fitFrame(1080, 1920, 1080)
  assert.ok(portrait.width <= 1920)
  assert.ok(portrait.height <= 1080)
  assert.equal(portrait.height, 1080)
})

test("a saved step is kept when the file can play it", () => {
  assert.equal(chosenQuality([480, 720, 1080], 720), 720)
  assert.equal(chosenQuality([480, 720], 1080), 720)
  assert.equal(chosenQuality([480, 720, 1080], null), 1080)
  assert.equal(chosenQuality([], 1080), null)
})
