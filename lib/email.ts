import 'server-only'
import { SITE_NAME, SITE_URL } from './util'

export const emailReady = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** Sends a plain message. Returns false when email is not set up or the send fails. */
export async function sendEmail(to: string, subject: string, text: string, replyTo?: string): Promise<boolean> {
  if (!emailReady()) return false
  const html = `<div style="font:16px/1.6 Arial,sans-serif;color:#10264a;max-width:560px">${text
    .split(/\n{2,}/)
    .map((p) => `<p>${esc(p).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#0b7a75">$1</a>').replace(/\n/g, '<br>')}</p>`)
    .join('')}</div>`
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject: subject.replace(/[\r\n]+/g, ' '), text, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
    })
    if (!r.ok) console.error('Email failed', r.status, await r.text())
    return r.ok
  } catch (e) {
    console.error('Email failed', e)
    return false
  }
}

export async function notifyAdmin(subject: string, text: string) {
  if (process.env.ADMIN_NOTIFY_EMAIL) await sendEmail(process.env.ADMIN_NOTIFY_EMAIL, subject, `${text}\n\n${SITE_URL}/admin`)
}

export function invitationText(b: { name: string; contact_person?: string; claim_code: string }) {
  const hi = b.contact_person ? `Hi ${b.contact_person},` : 'Hello,'
  const link = `${SITE_URL}/claim/${b.claim_code}`
  return {
    subject: `Your free business profile for ${b.name}`,
    email: `${hi}\n\nWe've created a complimentary business profile for ${b.name} as part of ${SITE_NAME}, so local customers can find you.\n\nYou can claim it to confirm your information, update your details, upload photos and manage your page. There is no cost to claim or keep your listing.\n\n${link}\n\nIf you would rather not be listed, reply to this message and we will remove your page.`,
    text: `${hi} we made a free profile for ${b.name} on ${SITE_NAME}. Claim it to check your details and add photos: ${link} Reply STOP if you'd rather not hear from us.`,
    footer: process.env.MAILING_ADDRESS ? `${SITE_NAME}\n${process.env.MAILING_ADDRESS}` : SITE_NAME,
  }
}
