'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { allow, checkPassword, clientIp, endSession, hashPassword, requireUser, same, sha, sixDigits, startSession, token } from '../auth'
import { approveClaim } from '../claims'
import { one, q, tx } from '../db'
import { emailReady, notifyAdmin, sendEmail } from '../email'
import { SITE_NAME, SITE_URL, safeNext, type State } from '../util'

const str = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? '').trim().slice(0, max)
const isEmail = (s: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s)
const SLOW = 'Too many attempts. Please wait a while and try again.'

function badPassword(pw: string) {
  if (pw.length < 10) return 'Use a password with at least 10 characters.'
  if (pw.length > 200) return 'That password is too long.'
  return null
}

/* ---------- Accounts ---------- */

export async function setupAdmin(_: State, fd: FormData): Promise<State> {
  if (!(await allow('setup:' + (await clientIp()), 10, 60))) return { error: SLOW }
  if (!process.env.SETUP_KEY) return { error: 'Set the SETUP_KEY environment variable first, then reload this page.' }
  if (!same(str(fd, 'key', 500), process.env.SETUP_KEY)) return { error: 'That setup key is not correct.' }
  const name = str(fd, 'name'), email = str(fd, 'email').toLowerCase(), pw = String(fd.get('password') ?? '')
  if (!name || !isEmail(email)) return { error: 'Enter your name and a valid email address.' }
  const bad = badPassword(pw)
  if (bad) return { error: bad }
  const hash = await hashPassword(pw)
  const id = await tx(async (t) => {
    await t(`SELECT pg_advisory_xact_lock(482114)`)
    if ((await t(`SELECT 1 FROM users WHERE role='admin'`)).length) return null
    const [u] = await t(
      `INSERT INTO users (email,name,password_hash,role) VALUES ($1,$2,$3,'admin')
       ON CONFLICT (email) DO UPDATE SET name=$2, password_hash=$3, role='admin' RETURNING id`, [email, name, hash])
    return u.id as number
  })
  if (!id) return { error: 'An administrator already exists. Log in instead.' }
  await startSession(id)
  redirect('/admin')
}

export async function login(_: State, fd: FormData): Promise<State> {
  const email = str(fd, 'email').toLowerCase()
  if (!(await allow('login:' + email, 10, 15)) || !(await allow('login-ip:' + (await clientIp()), 40, 15))) return { error: SLOW }
  const u = await one(`SELECT * FROM users WHERE email=$1`, [email])
  if (!(await checkPassword(String(fd.get('password') ?? ''), u?.password_hash))) return { error: 'That email and password do not match.' }
  await startSession(u!.id)
  redirect(safeNext(fd.get('next'), u!.role === 'admin' ? '/admin' : '/dashboard'))
}

export async function logout() {
  await endSession()
  redirect('/')
}

/** Accounts can only be created from a claim link. */
export async function signup(_: State, fd: FormData): Promise<State> {
  const code = str(fd, 'code').toUpperCase()
  if (!(await one(`SELECT 1 FROM businesses WHERE claim_code=$1`, [code]))) return { error: 'This claim link is no longer valid.' }
  if (!(await allow('signup:' + (await clientIp()), 10, 60))) return { error: SLOW }
  const name = str(fd, 'name'), email = str(fd, 'email').toLowerCase(), pw = String(fd.get('password') ?? '')
  if (!name || !isEmail(email)) return { error: 'Enter your name and a valid email address.' }
  const bad = badPassword(pw)
  if (bad) return { error: bad }
  const u = await one(`INSERT INTO users (email,name,password_hash) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id`, [email, name, await hashPassword(pw)])
  if (!u) return { error: 'There is already an account with that email. Log in instead.' }
  await startSession(u.id)
  redirect('/claim/' + code)
}

export async function forgotPassword(_: State, fd: FormData): Promise<State> {
  const email = str(fd, 'email').toLowerCase()
  if (!(await allow('forgot:' + (await clientIp()), 5, 60)) || !(await allow('forgot:' + email, 3, 60))) return { error: SLOW }
  if (!emailReady()) return { error: 'Password reset emails are not turned on yet. Contact us and we will send you a reset link.' }
  const u = await one(`SELECT id FROM users WHERE email=$1`, [email])
  if (u) {
    const t = token()
    await q(`INSERT INTO resets (token_hash,user_id,expires_at) VALUES ($1,$2,now()+interval '1 hour')`, [sha(t), u.id])
    await sendEmail(email, `Reset your ${SITE_NAME} password`, `Use this link to choose a new password. It works for one hour.\n\n${SITE_URL}/reset/${t}\n\nIf you did not ask for this, you can ignore it.`)
  }
  return { ok: 'If that email has an account, a reset link is on its way.' }
}

export async function resetPassword(_: State, fd: FormData): Promise<State> {
  const pw = String(fd.get('password') ?? '')
  const bad = badPassword(pw)
  if (bad) return { error: bad }
  const hash = await hashPassword(pw)
  const done = await tx(async (t) => {
    const [r] = await t(`DELETE FROM resets WHERE token_hash=$1 AND expires_at>now() RETURNING user_id`, [sha(str(fd, 'token', 500))])
    if (!r) return false
    await t(`UPDATE users SET password_hash=$2 WHERE id=$1`, [r.user_id, hash])
    await t(`DELETE FROM sessions WHERE user_id=$1`, [r.user_id])
    await t(`DELETE FROM resets WHERE user_id=$1`, [r.user_id])
    return true
  })
  if (!done) return { error: 'This reset link has expired or was already used.' }
  redirect('/login?reset=1')
}

export async function changePassword(_: State, fd: FormData): Promise<State> {
  const user = await requireUser()
  if (!(await allow('pw:' + user.id, 10, 15))) return { error: SLOW }
  const row = await one(`SELECT password_hash FROM users WHERE id=$1`, [user.id])
  if (!(await checkPassword(String(fd.get('current') ?? ''), row!.password_hash))) return { error: 'Your current password is not correct.' }
  const pw = String(fd.get('password') ?? '')
  const bad = badPassword(pw)
  if (bad) return { error: bad }
  await q(`UPDATE users SET password_hash=$2 WHERE id=$1`, [user.id, await hashPassword(pw)])
  await q(`DELETE FROM sessions WHERE user_id=$1`, [user.id])
  await startSession(user.id)
  return { ok: 'Password changed. Other devices have been signed out.' }
}

/* ---------- Contact forms ---------- */

export async function sendMessage(_: State, fd: FormData): Promise<State> {
  const thanks = { ok: 'Thank you. Your message has been sent.' }
  if (str(fd, 'company_url')) return thanks // hidden field that only bots fill in
  const kind = str(fd, 'kind')
  if (!['business', 'contact', 'claim'].includes(kind)) return { error: 'Something went wrong. Reload the page and try again.' }
  const name = str(fd, 'name'), email = str(fd, 'email'), phone = str(fd, 'phone', 40), body = str(fd, 'body', 3000)
  if (!name || !isEmail(email) || !body) return { error: 'Enter your name, a valid email address and a message.' }
  if (!(await allow('msg:' + (await clientIp()), 6, 60))) return { error: SLOW }
  const businessId = Number(fd.get('business')) || null
  const b = businessId ? await one(`SELECT id,name,email,claim_status FROM businesses WHERE id=$1 AND published`, [businessId]) : null
  if (kind === 'business' && !b) return { error: 'This listing is no longer available.' }
  await q(`INSERT INTO messages (kind,business_id,name,email,phone,body) VALUES ($1,$2,$3,$4,$5,$6)`, [kind, b?.id ?? null, name, email, phone, body])
  const text = `${name} (${email}${phone ? ', ' + phone : ''}) wrote:\n\n${body}`
  if (kind === 'business' && b!.claim_status === 'verified' && b!.email) await sendEmail(b!.email, `New inquiry from your ${SITE_NAME} page`, text, email)
  await notifyAdmin(b ? `Message about ${b.name}` : 'New contact message', text)
  return thanks
}

/* ---------- Claiming ---------- */

async function emailCode(to: string, business: string, code: string) {
  return sendEmail(to, `${code} is your verification code`, `Someone asked to manage the ${SITE_NAME} page for ${business}.\n\nYour verification code is ${code}. It works for 20 minutes.\n\nIf this was not you, do not share the code. Nothing will change on your page.`)
}

export async function submitClaim(_: State, fd: FormData): Promise<State> {
  const user = await requireUser()
  if (user.role === 'admin') return { error: 'Administrator accounts cannot claim listings.' }
  if (!(await allow('claim:' + user.id, 10, 60))) return { error: SLOW }
  const code = str(fd, 'code').toUpperCase()
  const method = str(fd, 'method')
  if (!fd.get('authorized')) return { error: 'Confirm that you own or manage this business.' }
  if (fd.get('correct') !== 'yes' && !str(fd, 'corrections')) return { error: 'Tell us what needs correcting.' }
  const corrections = fd.get('correct') === 'yes' ? '' : str(fd, 'corrections', 2000)
  const pin = sixDigits()

  const r = await tx(async (t) => {
    const [b] = await t(`SELECT * FROM businesses WHERE claim_code=$1 FOR UPDATE`, [code])
    if (!b) return { error: 'This claim link is no longer valid.' }
    if (b.claim_status === 'verified') return { error: 'This listing already has a verified owner.' }
    // Codes only ever go to the contact details already on the listing, never to ones the claimant types in.
    const ok = method === 'manual' || (method === 'email' && b.email && emailReady()) || (method === 'phone' && b.phone)
    if (!ok) return { error: 'Choose how you would like to verify.' }
    const [had] = await t(`SELECT status FROM claims WHERE business_id=$1 AND user_id=$2`, [b.id, user.id])
    if (had) return { error: had.status === 'rejected' ? 'This claim was not approved. Contact us if that seems wrong.' : 'You have already started this claim.' }
    await t(
      `INSERT INTO claims (business_id,user_id,method,code,code_expires,corrections) VALUES ($1,$2,$3,$4, now() + $5::interval, $6)`,
      [b.id, user.id, method, method === 'manual' ? null : pin, method === 'email' ? '20 minutes' : '14 days', corrections])
    await t(`UPDATE businesses SET claim_status='pending', updated_at=now() WHERE id=$1`, [b.id])
    await t(`INSERT INTO activities (business_id,user_id,type,body) VALUES ($1,$2,'system',$3)`,
      [b.id, user.id, `Claim started by ${user.name} (${user.email}), verifying by ${method === 'manual' ? 'manual review' : method}.${corrections ? ` Corrections: ${corrections}` : ''}`])
    return { b }
  })
  if ('error' in r) return { error: r.error }
  if (method === 'email') await emailCode(r.b!.email, r.b!.name, pin)
  await notifyAdmin(`Claim started: ${r.b!.name}`, `${user.name} (${user.email}) wants to claim ${r.b!.name}. Verification: ${method}.`)
  redirect('/claim/' + code)
}

export async function verifyClaim(_: State, fd: FormData): Promise<State> {
  const user = await requireUser()
  const id = Number(fd.get('claim'))
  // Counting the attempt in the same statement stops parallel guessing.
  const c = await one(
    `UPDATE claims SET attempts=attempts+1 WHERE id=$1 AND user_id=$2 AND status='pending' AND code IS NOT NULL AND attempts<5 AND code_expires>now() RETURNING *`,
    [id, user.id])
  if (!c) return { error: 'This code has expired or was tried too many times. Ask for a new one.' }
  if (!same(str(fd, 'pin').replace(/\D/g, ''), c.code)) return { error: `That code is not correct. ${5 - c.attempts} ${c.attempts === 4 ? 'try' : 'tries'} left.` }
  const err = await approveClaim(c.id, c.method === 'email' ? 'code sent to the email on file' : 'code given by phone to the number on file')
  if (err) return { error: err }
  await notifyAdmin('Listing claimed', `${user.name} (${user.email}) verified ownership of listing #${c.business_id}.`)
  redirect('/dashboard?welcome=1')
}

export async function newCode(_: State, fd: FormData): Promise<State> {
  const user = await requireUser()
  if (!(await allow('newcode:' + user.id, 3, 60))) return { error: SLOW }
  const c = await one(
    `SELECT c.id, c.method, b.name, b.email FROM claims c JOIN businesses b ON b.id=c.business_id WHERE c.id=$1 AND c.user_id=$2 AND c.status='pending'`,
    [Number(fd.get('claim')), user.id])
  if (!c || c.method === 'manual') return { error: 'This claim is not waiting for a code.' }
  const pin = sixDigits()
  await q(`UPDATE claims SET code=$2, attempts=0, code_expires=now()+$3::interval WHERE id=$1`, [c.id, pin, c.method === 'email' ? '20 minutes' : '14 days'])
  revalidatePath('/', 'layout')
  if (c.method === 'phone') return { ok: 'We will call the business again with a new code.' }
  return (await emailCode(c.email, c.name, pin)) ? { ok: 'A new code is on its way.' } : { error: 'We could not send the email. Contact us and we will verify you another way.' }
}
