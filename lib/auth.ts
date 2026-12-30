import 'server-only'
import { cache } from 'react'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto'
import { one, q, type Row } from './db'

const COOKIE = 'njbd_session'
const DAYS = 30

export const sha = (s: string) => createHash('sha256').update(s).digest('hex')
export const token = () => randomBytes(32).toString('base64url')
export const sixDigits = () => String(randomInt(0, 1_000_000)).padStart(6, '0')
export function claimCode() {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
  return Array.from({ length: 12 }, () => abc[randomInt(abc.length)]).join('')
}
export function same(a: string, b: string) {
  return timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest())
}

const derive = (pw: string, salt: string) =>
  new Promise<Buffer>((ok, no) => scrypt(pw, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k))))

export async function hashPassword(pw: string) {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${(await derive(pw, salt)).toString('hex')}`
}
export async function checkPassword(pw: string, stored?: string) {
  const [salt, key] = (stored || `${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':')
  const ok = timingSafeEqual(await derive(pw, salt), Buffer.from(key, 'hex'))
  return ok && !!stored
}

export async function startSession(userId: number) {
  const t = token()
  const expires = new Date(Date.now() + DAYS * 864e5)
  await q(`DELETE FROM sessions WHERE expires_at < now()`)
  await q(`INSERT INTO sessions (token_hash,user_id,expires_at) VALUES ($1,$2,$3)`, [sha(t), userId, expires])
  ;(await cookies()).set(COOKIE, t, {
    httpOnly: true, sameSite: 'lax', path: '/', expires,
    secure: process.env.NODE_ENV === 'production' && !(await headers()).get('host')?.startsWith('localhost'),
  })
}

export async function endSession() {
  const jar = await cookies()
  const t = jar.get(COOKIE)?.value
  if (t) await q(`DELETE FROM sessions WHERE token_hash=$1`, [sha(t)])
  jar.delete(COOKIE)
}

export const getUser = cache(async (): Promise<Row | null> => {
  const t = (await cookies()).get(COOKIE)?.value
  if (!t) return null
  return (await one(
    `SELECT u.id,u.email,u.name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()`,
    [sha(t)],
  )) ?? null
})

export async function requireUser() {
  const u = await getUser()
  if (!u) redirect('/login')
  return u
}
export async function requireAdmin() {
  const u = await requireUser()
  if (u.role !== 'admin') redirect('/dashboard')
  return u
}
/** The signed-in user must be an administrator or the verified owner of this listing. */
export async function requireBusinessAccess(id: number) {
  const user = await requireUser()
  const b = await one(`SELECT id,slug,owner_id,claim_status FROM businesses WHERE id=$1`, [id])
  if (!b || (user.role !== 'admin' && (b.owner_id !== user.id || b.claim_status !== 'verified'))) redirect('/dashboard')
  return { user, b }
}

export async function clientIp() {
  const h = await headers()
  return h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',')[0].trim() || 'local'
}

/** Returns false once `key` has been used `max` times in the last `minutes`. */
export async function allow(key: string, max: number, minutes: number) {
  const k = sha(key)
  await q(`DELETE FROM rate_limits WHERE at < now() - interval '1 day'`)
  const r = await one(`SELECT count(*)::int n FROM rate_limits WHERE key=$1 AND at > now() - make_interval(mins => $2::int)`, [k, minutes])
  if (r!.n >= max) return false
  await q(`INSERT INTO rate_limits (key) VALUES ($1)`, [k])
  return true
}
