import assert from "node:assert/strict"
import test from "node:test"
import { decideSignin, decideSignup, originRefused } from "./academy-entry.ts"

test("a new signup that still needs an email click is kept locally", () => {
  const decision = decideSignup(200, { id: "user-1", identities: [{ provider: "email" }] }, false)
  assert.equal(decision, "local")
})

test("an address that already has an account is not treated as a new visit", () => {
  assert.equal(decideSignup(200, { identities: [] }, false), "exists")
  assert.equal(decideSignup(422, { error_code: "user_already_exists", msg: "User already registered" }, false), "exists")
})

test("a signup that already opened a session stays a real sign-in", () => {
  assert.equal(decideSignup(200, { identities: [] }, true), "session")
})

test("a rejected password is not turned into a local visit", () => {
  assert.equal(decideSignup(422, { error_code: "weak_password", msg: "Password is known to be weak and easy to guess" }, false), "reject")
})

test("a confirmation email that could not be sent does not block the door", () => {
  assert.equal(decideSignup(500, { msg: "Error sending confirmation email" }, false), "local")
  assert.equal(decideSignup(0, {}, false), "local")
})

test("an unconfirmed sign-in is kept locally and a wrong password is refused", () => {
  assert.equal(
    decideSignin(400, { error_code: "email_not_confirmed", msg: "Email not confirmed" }, false),
    "local",
  )
  assert.equal(
    decideSignin(400, { error: "invalid_grant", error_description: "Invalid login credentials" }, false),
    "reject",
  )
})

test("a confirmed sign-in with a session is not turned into a local visit", () => {
  assert.equal(decideSignin(200, {}, true), "session")
})

test("a same-origin preview is allowed and another site is refused", () => {
  const preview = "camilia-university-git-preview.vercel.app"
  assert.equal(originRefused(`https://${preview}`, [preview]), false)
  assert.equal(originRefused("https://evil.example", ["camilia-university.pro"]), true)
  assert.equal(originRefused(null, ["camilia-university.pro"]), false)
})
