'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { claimCode, requireAdmin, requireBusinessAccess, sha, token } from '../auth'
import { approveClaim, rejectClaim } from '../claims'
import { one, q, tx } from '../db'
import { invitationText, notifyAdmin, sendEmail } from '../email'
import { ACTIVITY_TYPES, DAYS, OUTREACH_STATUS, SERVICES, SITE_URL, SOCIALS, slugify, type Hours, type State } from '../util'

const str = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? '').trim().slice(0, max)
const lines = (fd: FormData, k: string) => [...new Set(str(fd, k, 6000).split(/\r?\n/).map((s) => s.trim().slice(0, 120)).filter(Boolean))].slice(0, 60)
const refresh = () => revalidatePath('/', 'layout')
const ACCENTS = ['navy', 'teal', 'slate', 'forest', 'plum', 'brick']

class Invalid extends Error {}

function url(v: string, label: string) {
  if (!v) return ''
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) && !/^[^/]+:\d/.test(v) ? v : 'https://' + v)
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) throw 0
    return u.href
  } catch {
    throw new Invalid(`${label} does not look like a web address.`)
  }
}

function readFields(fd: FormData) {
  const name = str(fd, 'name', 120)
  if (!name) throw new Invalid('Enter the business name.')
  const phone = str(fd, 'phone', 40)
  if (phone && phone.replace(/\D/g, '').length < 7) throw new Invalid('Enter a full phone number.')
  const email = str(fd, 'email')
  if (email && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) throw new Invalid('Enter a valid email address.')
  const hours: Hours = {}
  for (const [k, label] of DAYS) {
    const mode = str(fd, `h_${k}`)
    if (mode === 'closed') hours[k] = { closed: true }
    else if (mode === 'all') hours[k] = { allDay: true }
    else if (mode === 'open') {
      const open = str(fd, `h_${k}_open`), close = str(fd, `h_${k}_close`)
      if (!/^\d\d:\d\d$/.test(open) || !/^\d\d:\d\d$/.test(close) || open === close) throw new Invalid(`Enter opening and closing times for ${label}.`)
      hours[k] = { open, close }
    }
  }
  const socials: Record<string, string> = {}
  for (const [k, label] of SOCIALS) {
    const v = url(str(fd, `s_${k}`, 300), label + ' link')
    if (v) socials[k] = v
  }
  return {
    name, phone, email, tagline: str(fd, 'tagline', 140), description: str(fd, 'description', 6000),
    website: url(str(fd, 'website', 300), 'The website'), address: str(fd, 'address'), zip: str(fd, 'zip', 10),
    hide_address: !!fd.get('hide_address'), town_id: Number(fd.get('town_id')) || null,
    services: JSON.stringify(lines(fd, 'services')), service_areas: JSON.stringify(lines(fd, 'service_areas')),
    hours: JSON.stringify(hours), socials: JSON.stringify(socials),
  }
}

async function uniqueSlug(base: string, id = 0) {
  const root = base || 'business'
  for (let i = 1; ; i++) {
    const s = i === 1 ? root : `${root}-${i}`
    if (!(await one(`SELECT 1 FROM businesses WHERE slug=$1 AND id<>$2`, [s, id]))) return s
  }
}

/** Creates or updates a listing. Owners can edit the public details; administrators can edit everything. */
export async function saveBusiness(_: State, fd: FormData): Promise<State> {
  const id = Number(fd.get('id')) || 0
  const user = id ? (await requireBusinessAccess(id)).user : await requireAdmin()
  const admin = user.role === 'admin'
  let created = 0
  try {
    const f: Record<string, unknown> = readFields(fd)
    const cats = [...new Set(fd.getAll('category').map(Number).filter(Number.isInteger))].slice(0, 8)
    const old = id ? await one(`SELECT published, published_at FROM businesses WHERE id=$1`, [id]) : null
    const town = f.town_id ? await one(`SELECT name FROM towns WHERE id=$1`, [f.town_id]) : null
    if (f.town_id && !town) throw new Invalid('Choose a town from the list.')
    let published = !!old?.published
    if (admin) {
      const intent = str(fd, 'intent')
      if (intent === 'publish') published = true
      if (intent === 'draft') published = false
      f.published = published
      f.featured = !!fd.get('featured')
      f.accent = ACCENTS.includes(str(fd, 'accent')) ? str(fd, 'accent') : 'navy'
      f.seo_title = str(fd, 'seo_title', 120)
      f.seo_description = str(fd, 'seo_description', 300)
      if (published && !old?.published_at) f.published_at = new Date()
      f.slug = await uniqueSlug(slugify(str(fd, 'slug', 100) || `${f.name} ${town?.name ?? ''}`), id)
      if (!id) {
        f.claim_code = claimCode()
        f.contact_person = str(fd, 'contact_person', 120)
      }
    }
    if (published && (!town || !cats.length)) throw new Invalid('Choose a town and at least one category before publishing.')
    const keys = Object.keys(f)
    await tx(async (t) => {
      const vals = keys.map((k) => f[k])
      const [row] = id
        ? await t(`UPDATE businesses SET ${keys.map((k, i) => `${k}=$${i + 1}`).join(',')}, updated_at=now() WHERE id=$${keys.length + 1} RETURNING id`, [...vals, id])
        : await t(`INSERT INTO businesses (${keys.join(',')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(',')}) RETURNING id`, vals)
      await t(`DELETE FROM business_categories WHERE business_id=$1`, [row.id])
      for (const c of cats) await t(`INSERT INTO business_categories SELECT $1::int, id FROM categories WHERE id=$2`, [row.id, c])
      if (!id) {
        created = row.id
        await t(`INSERT INTO activities (business_id,user_id,type,body) VALUES ($1,$2,'system','Listing created.')`, [row.id, user.id])
      }
    })
  } catch (e) {
    if (e instanceof Invalid) return { error: e.message }
    if ((e as { code?: string }).code === '23505') return { error: 'That page address was just taken. Save again.' }
    throw e
  }
  refresh()
  if (created) redirect(`/admin/businesses/${created}?tab=photos&new=1`)
  return { ok: 'Saved.' }
}

/* ---------- Administrator only ---------- */

export async function deleteBusiness(_: State, fd: FormData): Promise<State> {
  await requireAdmin()
  await q(`DELETE FROM businesses WHERE id=$1`, [Number(fd.get('id'))])
  refresh()
  redirect('/admin/businesses')
}

export async function saveOutreach(_: State, fd: FormData): Promise<State> {
  await requireAdmin()
  const status = str(fd, 'outreach_status'), follow = str(fd, 'follow_up')
  if (!(status in OUTREACH_STATUS)) return { error: 'Choose a status.' }
  if (follow && !/^\d{4}-\d\d-\d\d$/.test(follow)) return { error: 'Choose a valid date.' }
  await q(
    `UPDATE businesses SET outreach_status=$2, follow_up_on=$3::date, contact_person=$4,
       contact_confirmed_at=CASE WHEN $5::boolean THEN coalesce(contact_confirmed_at, now()) END WHERE id=$1`,
    [Number(fd.get('id')), status, follow || null, str(fd, 'contact_person', 120), !!fd.get('confirmed')])
  refresh()
  return { ok: 'Saved.' }
}

export async function addActivity(_: State, fd: FormData): Promise<State> {
  const user = await requireAdmin()
  const type = str(fd, 'type'), body = str(fd, 'body', 3000), id = Number(fd.get('id'))
  if (!(type in ACTIVITY_TYPES) || !body) return { error: 'Write a short note about what happened.' }
  await q(`INSERT INTO activities (business_id,user_id,type,body) VALUES ($1,$2,$3,$4)`, [id, user.id, type, body])
  if (type !== 'note') await q(`UPDATE businesses SET outreach_status='contacted' WHERE id=$1 AND outreach_status='new'`, [id])
  refresh()
  return { ok: 'Added to the history.' }
}

/** intent=email sends the invitation; intent=mark records one you sent yourself. */
export async function inviteOwner(_: State, fd: FormData): Promise<State> {
  const user = await requireAdmin()
  const b = await one(`SELECT * FROM businesses WHERE id=$1`, [Number(fd.get('id'))])
  if (!b) return { error: 'That listing no longer exists.' }
  if (b.claim_status === 'verified') return { error: 'This listing already has a verified owner.' }
  if (b.outreach_status === 'do_not_contact') return { error: 'This business is marked Do not contact.' }
  const intent = str(fd, 'intent')
  if (intent === 'email') {
    if (!b.email) return { error: 'Add an email address to the listing first.' }
    const subject = str(fd, 'subject'), body = str(fd, 'body', 4000)
    if (!subject || !body.includes(`/claim/${b.claim_code}`)) return { error: 'Keep a subject and the claim link in the message.' }
    if (!(await sendEmail(b.email, subject, `${body}\n\n${invitationText(b as never).footer}`))) return { error: 'The email could not be sent. Check the email settings.' }
  }
  await q(`UPDATE businesses SET claim_status=CASE WHEN claim_status IN ('unclaimed','rejected') THEN 'invited' ELSE claim_status END,
     outreach_status=CASE WHEN outreach_status='new' THEN 'contacted' ELSE outreach_status END WHERE id=$1`, [b.id])
  await q(`INSERT INTO activities (business_id,user_id,type,body) VALUES ($1,$2,$3,$4)`,
    [b.id, user.id, intent === 'email' ? 'email' : 'system', intent === 'email' ? `Claim invitation emailed to ${b.email}.` : 'Claim invitation marked as sent.'])
  refresh()
  return { ok: intent === 'email' ? 'Invitation sent.' : 'Marked as sent.' }
}

export async function newClaimLink(_: State, fd: FormData): Promise<State> {
  const user = await requireAdmin()
  const id = Number(fd.get('id'))
  await q(`UPDATE businesses SET claim_code=$2 WHERE id=$1`, [id, claimCode()])
  await q(`INSERT INTO activities (business_id,user_id,type,body) VALUES ($1,$2,'system','New claim link made. The old link stopped working.')`, [id, user.id])
  refresh()
  return { ok: 'New link ready. The old one no longer works.' }
}

export async function removeOwner(_: State, fd: FormData): Promise<State> {
  const user = await requireAdmin()
  const id = Number(fd.get('id'))
  await tx(async (t) => {
    await t(`UPDATE businesses SET owner_id=NULL, claim_status='unclaimed', claim_code=$2 WHERE id=$1`, [id, claimCode()])
    await t(`DELETE FROM claims WHERE business_id=$1`, [id])
    await t(`INSERT INTO activities (business_id,user_id,type,body) VALUES ($1,$2,'system','Owner access removed. The listing can be claimed again.')`, [id, user.id])
  })
  refresh()
  return { ok: 'Owner access removed.' }
}

export async function ownerResetLink(_: State, fd: FormData): Promise<State> {
  await requireAdmin()
  const b = await one(`SELECT b.owner_id FROM businesses b JOIN users u ON u.id=b.owner_id AND u.role='owner' WHERE b.id=$1`, [Number(fd.get('id'))])
  if (!b) return { error: 'This listing has no owner account.' }
  const t = token()
  await q(`INSERT INTO resets (token_hash,user_id,expires_at) VALUES ($1,$2,now()+interval '1 day')`, [sha(t), b.owner_id])
  return { ok: 'Send this link to the owner. It works once, for 24 hours.', link: `${SITE_URL}/reset/${t}` }
}

export async function decideClaim(_: State, fd: FormData): Promise<State> {
  const user = await requireAdmin()
  const id = Number(fd.get('claim'))
  const err = str(fd, 'intent') === 'approve' ? await approveClaim(id, `approved by ${user.name}`, user.id) : await rejectClaim(id, user.id)
  refresh()
  return err ? { error: err } : { ok: 'Done.' }
}

export async function saveCategory(_: State, fd: FormData): Promise<State> {
  await requireAdmin()
  const id = Number(fd.get('id')) || 0, name = str(fd, 'name', 80), icon = str(fd, 'icon', 30) || 'store'
  if (str(fd, 'intent') === 'delete') {
    await q(`DELETE FROM categories WHERE id=$1`, [id])
    refresh()
    return { ok: 'Category removed.' }
  }
  if (!name) return { error: 'Enter a category name.' }
  const position = Number(fd.get('position')) || 0
  if (id) await q(`UPDATE categories SET name=$2, icon=$3, position=$4 WHERE id=$1`, [id, name, icon, position])
  else {
    const r = await q(`INSERT INTO categories (slug,name,icon,position) VALUES ($1,$2,$3,(SELECT coalesce(max(position),0)+1 FROM categories)) ON CONFLICT DO NOTHING RETURNING id`, [slugify(name), name, icon])
    if (!r.length) return { error: 'There is already a category with that name.' }
  }
  refresh()
  return { ok: 'Saved.' }
}

export async function saveTown(_: State, fd: FormData): Promise<State> {
  await requireAdmin()
  const id = Number(fd.get('id')) || 0, name = str(fd, 'name', 80)
  if (str(fd, 'intent') === 'delete') {
    if (await one(`SELECT 1 FROM businesses WHERE town_id=$1`, [id])) return { error: 'Businesses are listed in this town. Move them first.' }
    await q(`DELETE FROM towns WHERE id=$1`, [id])
    refresh()
    return { ok: 'Town removed.' }
  }
  if (!name) return { error: 'Enter a town name.' }
  if (id) await q(`UPDATE towns SET name=$2 WHERE id=$1`, [id, name])
  else {
    const c = await one(`SELECT id,name FROM counties WHERE id=$1`, [Number(fd.get('county'))])
    if (!c) return { error: 'Choose a county.' }
    if (await one(`SELECT 1 FROM towns WHERE county_id=$1 AND lower(name)=lower($2)`, [c.id, name])) return { error: 'That town is already on the list.' }
    let slug = slugify(name)
    if (await one(`SELECT 1 FROM towns WHERE slug=$1`, [slug])) slug += '-' + slugify(c.name)
    await q(`INSERT INTO towns (slug,name,county_id) VALUES ($1,$2,$3)`, [slug, name, c.id])
  }
  refresh()
  return { ok: 'Saved.' }
}

export async function toggleMessage(_: State, fd: FormData): Promise<State> {
  await requireAdmin()
  await q(`UPDATE messages SET handled=NOT handled WHERE id=$1`, [Number(fd.get('id'))])
  refresh()
  return {}
}

/* ---------- Verified owners ---------- */

export async function saveInterests(_: State, fd: FormData): Promise<State> {
  const id = Number(fd.get('id'))
  const { user } = await requireBusinessAccess(id)
  const picked = fd.getAll('service').map(String).filter((s) => SERVICES.some((x) => x.key === s))
  const names = SERVICES.filter((s) => picked.includes(s.key)).map((s) => s.name).join(', ')
  const body = str(fd, 'body', 2000), phone = str(fd, 'phone', 40)
  const b = await one(`SELECT name FROM businesses WHERE id=$1`, [id])
  await tx(async (t) => {
    await t(`DELETE FROM service_interests WHERE business_id=$1 AND NOT (service = ANY($2::text[]))`, [id, picked])
    for (const s of picked) await t(`INSERT INTO service_interests (business_id,service) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [id, s])
    await t(`INSERT INTO messages (kind,business_id,name,email,phone,body) VALUES ('consultation',$1,$2,$3,$4,$5)`,
      [id, user.name, user.email, phone, `Consultation request. Interested in: ${names || 'not sure yet'}.${body ? `\n\n${body}` : ''}`])
    await t(`INSERT INTO activities (business_id,user_id,type,body) VALUES ($1,$2,'system',$3)`, [id, user.id, `Asked for a consultation. Interested in: ${names || 'not sure yet'}.`])
    await t(`UPDATE businesses SET outreach_status='interested' WHERE id=$1 AND outreach_status IN ('new','contacted','follow_up')`, [id])
  })
  await notifyAdmin(`Consultation request: ${b!.name}`, `${user.name} (${user.email}) is interested in: ${names || 'not sure yet'}.\n\n${body}`)
  refresh()
  return { ok: 'Thank you. We will be in touch to arrange a time.' }
}

export async function contactSupport(_: State, fd: FormData): Promise<State> {
  const id = Number(fd.get('id'))
  const { user } = await requireBusinessAccess(id)
  const body = str(fd, 'body', 3000)
  if (!body) return { error: 'Tell us how we can help.' }
  await q(`INSERT INTO messages (kind,business_id,name,email,body) VALUES ('support',$1,$2,$3,$4)`, [id, user.name, user.email, body])
  await notifyAdmin('Support request', `${user.name} (${user.email}) wrote:\n\n${body}`)
  return { ok: 'Thank you. We will reply by email.' }
}
