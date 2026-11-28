// How a Supabase auth reply is turned into a visit. A confirmed session stays
// a real sign-in. An unconfirmed address, or a request that never succeeded,
// is kept in this browser instead of leaving the visitor at the door.

export const LOCAL_NOTICE = "Saved in this browser for now. A confirmed account still signs in with its password."

export type AuthBody = {
  error?: unknown
  error_description?: unknown
  msg?: unknown
  error_code?: unknown
  code?: unknown
  identities?: unknown
  user?: { identities?: unknown } | null
}

function text(value: unknown) {
  return typeof value === "string" ? value : ""
}

function codeOf(body: AuthBody) {
  const explicit = text(body.error_code).toLowerCase()
  if (explicit) return explicit
  return typeof body.code === "string" ? body.code.toLowerCase() : ""
}

function messageOf(body: AuthBody) {
  return `${text(body.msg)} ${text(body.error_description)} ${text(body.error)}`.toLowerCase()
}

function identityList(body: AuthBody) {
  if (Array.isArray(body.identities)) return body.identities
  if (body.user && Array.isArray(body.user.identities)) return body.user.identities
  return null
}

export function emailUnconfirmed(body: AuthBody) {
  const code = codeOf(body)
  const message = messageOf(body)
  return code === "email_not_confirmed" || message.includes("not confirmed")
}

export function accountExists(body: AuthBody) {
  const code = codeOf(body)
  const message = messageOf(body)
  return code === "user_already_exists" || code === "email_exists" || message.includes("already")
}

function mailFailed(body: AuthBody) {
  const code = codeOf(body)
  const message = messageOf(body)
  return (
    code === "over_email_send_rate_limit" ||
    code === "email_address_not_authorized" ||
    message.includes("smtp") ||
    message.includes("error sending") ||
    message.includes("confirmation email")
  )
}

function requestFailed(status: number) {
  return status === 0 || status === 408 || status === 429 || status >= 500
}

export type SignupDecision = "session" | "local" | "exists" | "reject"

export function decideSignup(status: number, body: AuthBody, hasSession: boolean): SignupDecision {
  if (hasSession) return "session"
  if (emailUnconfirmed(body) || requestFailed(status) || mailFailed(body)) return "local"
  if (accountExists(body)) return "exists"
  if (status >= 200 && status < 300) {
    // Confirm-email signups return the new user with no session. An empty
    // identities list is the obfuscated reply for an address that already exists.
    if (identityList(body)?.length === 0) return "exists"
    return "local"
  }
  return "reject"
}

export type SigninDecision = "session" | "local" | "reject"

export function decideSignin(status: number, body: AuthBody, hasSession: boolean): SigninDecision {
  if (hasSession) return "session"
  if (emailUnconfirmed(body) || requestFailed(status)) return "local"
  return "reject"
}

export function originRefused(origin: string | null, hosts: string[]) {
  if (!origin) return false
  try {
    return !hosts.filter(Boolean).includes(new URL(origin).host)
  } catch {
    return true
  }
}
