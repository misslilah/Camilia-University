import assert from "node:assert/strict"
import test from "node:test"
import { NextRequest } from "next/server"
import { LOCAL_NOTICE } from "./academy-entry.ts"
import { academySignIn, academySignUp } from "./academy-server.ts"

const PASSWORD = "correct-password"
const PROJECT = "https://abcdefghijklmnopqrst.supabase.co"

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })
}

function request(path: string, body: Record<string, unknown>, origin = "http://127.0.0.1:3847", host = new URL(origin).host) {
  return new NextRequest(`http://${host}${path}`, {
    method: "POST",
    headers: { origin, host, "content-type": "application/json" },
    body: JSON.stringify(body),
  })
}

test("the door keeps an unconfirmed signup local and still signs in a confirmed account", async () => {
  const previous = {
    url: process.env.SUPABASE_URL,
    anon: process.env.SUPABASE_ANON_KEY,
    service: process.env.SUPABASE_SERVICE_ROLE_KEY,
    fetch: globalThis.fetch,
  }
  process.env.SUPABASE_URL = PROJECT
  process.env.SUPABASE_ANON_KEY = "anon-test"
  process.env.SUPABASE_SERVICE_ROLE_KEY = "service-test"
  const calls: { url: string; body: string }[] = []
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const body = typeof init?.body === "string" ? init.body : ""
    calls.push({ url, body })
    if (url.endsWith("/auth/v1/signup")) {
      const sent = JSON.parse(body) as { email?: string }
      if (sent.email === "taken@example.com") return json({ identities: [] })
      return json({ id: "new-user", identities: [{ provider: "email" }], email: sent.email })
    }
    const sent = JSON.parse(body) as { email?: string; password?: string }
    if (sent.email === "confirmed@example.com" && sent.password === PASSWORD) {
      return json({
        access_token: "access-token",
        refresh_token: "refresh-token",
        expires_in: 3600,
        user: { id: "user-1", email: sent.email, user_metadata: { full_name: "Ada Lovelace" } },
      })
    }
    if (sent.email === "pending@example.com") {
      return json({ error_code: "email_not_confirmed", msg: "Email not confirmed" }, 400)
    }
    return json({ error: "invalid_grant", error_description: "Invalid login credentials" }, 400)
  }) as typeof fetch

  try {
    const pending = await academySignUp(
      request("/api/academy/signup", { name: "Ada Lovelace", email: "Ada@Example.com", password: PASSWORD }),
    )
    assert.equal(pending.status, 200)
    const pendingBody = (await pending.json()) as { local?: boolean; notice?: string; student?: unknown }
    assert.equal(pendingBody.local, true)
    assert.equal(pendingBody.notice, LOCAL_NOTICE)
    assert.equal(pendingBody.student, undefined)
    assert.equal(pending.cookies.get("camilia_academy"), undefined)
    assert.equal(JSON.stringify(pendingBody).includes(PASSWORD), false)

    const taken = await academySignUp(
      request("/api/academy/signup", { name: "Ada Lovelace", email: "taken@example.com", password: "another-password" }),
    )
    assert.equal(taken.status, 400)
    const takenBody = (await taken.json()) as { error?: string; local?: boolean }
    assert.equal(takenBody.local, undefined)
    assert.match(takenBody.error ?? "", /already enrolled/)

    const confirmed = await academySignIn(
      request("/api/academy/login", { email: "confirmed@example.com", password: PASSWORD }),
    )
    assert.equal(confirmed.status, 200)
    const confirmedBody = (await confirmed.json()) as { student?: { name: string; email: string }; local?: boolean }
    assert.equal(confirmedBody.local, undefined)
    assert.deepEqual(confirmedBody.student, { name: "Ada Lovelace", email: "confirmed@example.com" })
    const cookie = confirmed.cookies.get("camilia_academy")?.value ?? ""
    assert.equal(cookie.length > 20, true)
    assert.equal(cookie.includes(PASSWORD), false)

    const unconfirmed = await academySignIn(
      request("/api/academy/login", { email: "pending@example.com", password: PASSWORD }),
    )
    assert.equal(unconfirmed.status, 200)
    const unconfirmedBody = (await unconfirmed.json()) as { local?: boolean; notice?: string }
    assert.equal(unconfirmedBody.local, true)
    assert.equal(unconfirmedBody.notice, LOCAL_NOTICE)
    assert.equal(unconfirmed.cookies.get("camilia_academy"), undefined)

    const wrong = await academySignIn(
      request("/api/academy/login", { email: "confirmed@example.com", password: "wrong-password" }),
    )
    assert.equal(wrong.status, 401)
    const wrongBody = (await wrong.json()) as { error?: string; local?: boolean }
    assert.equal(wrongBody.local, undefined)
    assert.match(wrongBody.error ?? "", /don't match/)

    const short = await academySignUp(
      request("/api/academy/signup", { name: "Ada Lovelace", email: "ada@example.com", password: "short" }),
    )
    assert.equal(short.status, 400)
    assert.match(((await short.json()) as { error?: string }).error ?? "", /at least 8/)

    const preview = await academySignIn(
      request(
        "/api/academy/login",
        { email: "confirmed@example.com", password: PASSWORD },
        "https://camilia-university-git-preview.vercel.app",
      ),
    )
    assert.equal(preview.status, 200)
    assert.equal(((await preview.json()) as { student?: { email: string } }).student?.email, "confirmed@example.com")

    const foreign = await academySignIn(
      request("/api/academy/login", { email: "confirmed@example.com", password: PASSWORD }, "https://evil.example", "camilia-university.pro"),
    )
    assert.equal(foreign.status, 403)

    assert.equal(calls.some((call) => call.body.includes(PASSWORD)), true)
    assert.equal(calls.some((call) => call.url.startsWith(PROJECT)), true)
  } finally {
    globalThis.fetch = previous.fetch
    if (previous.url === undefined) delete process.env.SUPABASE_URL
    else process.env.SUPABASE_URL = previous.url
    if (previous.anon === undefined) delete process.env.SUPABASE_ANON_KEY
    else process.env.SUPABASE_ANON_KEY = previous.anon
    if (previous.service === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previous.service
  }
})
