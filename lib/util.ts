export const SITE_NAME = process.env.SITE_NAME || 'New Jersey Business Directory'

export const SITE_URL = (
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:3000')
).replace(/\/+$/, '')

export function slugify(s: string) {
  return s
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/&/g, ' and ').replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80)
}

export const CLAIM_STATUS: Record<string, string> = {
  unclaimed: 'Unclaimed',
  invited: 'Claim Invitation Sent',
  pending: 'Claim Pending',
  verified: 'Owner Verified',
  rejected: 'Verification Rejected',
}

export const OUTREACH_STATUS: Record<string, string> = {
  new: 'Not contacted',
  contacted: 'Contacted',
  interested: 'Interested',
  follow_up: 'Follow up',
  won: 'Services customer',
  not_interested: 'Not interested',
  do_not_contact: 'Do not contact',
}

export const ACTIVITY_TYPES: Record<string, string> = {
  call: 'Phone call', email: 'Email', text: 'Text message', visit: 'In-person visit', note: 'Note',
}

export const SERVICES: { key: string; name: string; icon: string; text: string }[] = [
  { key: 'receptionist', name: 'AI Receptionist', icon: 'phone', text: 'A phone agent that answers calls 24/7, responds to common questions and helps your customers.' },
  { key: 'missed_call', name: 'Missed Call Recovery', icon: 'missed', text: 'Follows up automatically with callers who could not reach you.' },
  { key: 'scheduling', name: 'AI Appointment Scheduling', icon: 'calendar', text: 'Customers book appointments in a natural conversation, without tying up your staff.' },
  { key: 'follow_up', name: 'AI Customer Follow-Up', icon: 'reply', text: 'Checks back with potential customers and open inquiries for you.' },
  { key: 'chat', name: 'Website Chat Assistant', icon: 'chat', text: 'A chatbot on your website that answers questions and captures leads.' },
  { key: 'leads', name: 'Lead Management Automation', icon: 'inbox', text: 'Keeps incoming inquiries organized, so every potential customer gets a reply.' },
]

export const DAYS: [key: string, label: string][] = [
  ['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'],
  ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday'],
]

export const SOCIALS: [key: string, label: string][] = [
  ['facebook', 'Facebook'], ['instagram', 'Instagram'], ['linkedin', 'LinkedIn'],
  ['youtube', 'YouTube'], ['tiktok', 'TikTok'], ['x', 'X'],
]

export type DayHours = { open?: string; close?: string; closed?: boolean; allDay?: boolean }
export type Hours = Record<string, DayHours>

export function fmtTime(t: string) {
  const [h, m] = t.split(':').map(Number)
  return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`
}

export function fmtDay(d?: DayHours) {
  if (!d) return 'Not listed'
  if (d.closed) return 'Closed'
  if (d.allDay) return 'Open 24 hours'
  return `${fmtTime(d.open!)} – ${fmtTime(d.close!)}`
}

/** Current weekday and minutes past midnight in New Jersey. */
export function njNow(now = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(now).map((x) => [x.type, x.value]),
  )
  return { day: p.weekday.toLowerCase(), minutes: Number(p.hour) * 60 + Number(p.minute) }
}

export function isOpen(hours: Hours, now = new Date()): boolean | null {
  const { day, minutes } = njNow(now)
  const i = DAYS.findIndex(([k]) => k === day)
  const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
  const today = hours[day]
  const yesterday = hours[DAYS[(i + 6) % 7][0]]
  if (yesterday?.open && yesterday.close && mins(yesterday.close) < mins(yesterday.open) && minutes < mins(yesterday.close)) return true
  if (!today) return null
  if (today.closed) return false
  if (today.allDay) return true
  const open = mins(today.open!), close = mins(today.close!)
  return close > open ? minutes >= open && minutes < close : minutes >= open
}

export function fmtPhone(p: string) {
  const d = p.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '')
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : p
}
export const telHref = (p: string) => 'tel:' + p.replace(/[^\d+]/g, '')

export function fmtDate(d: Date | string | null) {
  if (!d) return ''
  // A bare date has no time zone, so keep it on its own day.
  if (typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d)) {
    return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' })
  }
  return new Date(d).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric' })
}

export function maskEmail(e: string) {
  const [a, b] = e.split('@')
  return `${a.slice(0, 2)}${'•'.repeat(Math.max(2, Math.min(a.length - 2, 6)))}@${b}`
}
export const maskPhone = (p: string) => `(•••) •••-${p.replace(/\D/g, '').slice(-4)}`

/** Only allow redirects to pages on this site. */
export function safeNext(n: unknown, fallback: string) {
  return typeof n === 'string' && /^\/(?![/\\])[^\s\\]*$/.test(n) ? n : fallback
}

export type State = { ok?: string; error?: string; link?: string }
