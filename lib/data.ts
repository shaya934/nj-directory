import 'server-only'
import { cache } from 'react'
import { one, q, type Row } from './db'

export const SELECT_BUSINESS = `
  SELECT b.*, to_char(b.follow_up_on,'YYYY-MM-DD') follow_up, t.name town, t.slug town_slug, c.name county, c.slug county_slug,
    (SELECT m.id FROM media m WHERE m.business_id=b.id AND m.kind='logo' ORDER BY m.created_at DESC LIMIT 1) logo,
    (SELECT m.id FROM media m WHERE m.business_id=b.id AND m.kind='cover' ORDER BY m.created_at DESC LIMIT 1) cover,
    (SELECT coalesce(jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'slug',k.slug,'icon',k.icon) ORDER BY k.position),'[]'::jsonb)
       FROM business_categories bc JOIN categories k ON k.id=bc.category_id WHERE bc.business_id=b.id) categories
  FROM businesses b LEFT JOIN towns t ON t.id=b.town_id LEFT JOIN counties c ON c.id=t.county_id`

export const getCategories = cache(() =>
  q(`SELECT k.*, (SELECT count(*)::int FROM business_categories bc JOIN businesses b ON b.id=bc.business_id AND b.published WHERE bc.category_id=k.id) n
     FROM categories k ORDER BY k.position, k.name`))

export const getCounties = cache(() =>
  q(`SELECT c.*, (SELECT count(*)::int FROM businesses b JOIN towns t ON t.id=b.town_id WHERE t.county_id=c.id AND b.published) n FROM counties c ORDER BY c.name`))

export const getTowns = cache(() =>
  q(`SELECT t.*, c.name county, c.slug county_slug, (SELECT count(*)::int FROM businesses b WHERE b.town_id=t.id AND b.published) n
     FROM towns t JOIN counties c ON c.id=t.county_id ORDER BY c.name, t.name`))

export const getBusiness = cache((slug: string) => one(`${SELECT_BUSINESS} WHERE b.slug=$1`, [slug]))
export const getBusinessById = (id: number) => (Number.isInteger(id) ? one(`${SELECT_BUSINESS} WHERE b.id=$1`, [id]) : Promise.resolve(undefined))
export const getPhotos = (id: number) => q(`SELECT id FROM media WHERE business_id=$1 AND kind='photo' ORDER BY created_at`, [id])

export type Filters = { q?: string; category?: string; county?: string; town?: string; claim?: string; state?: string; outreach?: string }

/** Shared search for the public directory and the admin list. */
export async function searchBusinesses(f: Filters, page = 1, size = 24, admin = false): Promise<{ rows: Row[]; total: number }> {
  const where: string[] = admin ? [] : ['b.published']
  const params: unknown[] = []
  const add = (v: unknown) => `$${params.push(v)}`
  for (const word of (f.q ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 8)) {
    const p = add('%' + word.replace(/[\\%_]/g, '\\$&') + '%')
    where.push(`(b.name ILIKE ${p} OR b.tagline ILIKE ${p} OR b.description ILIKE ${p} OR b.services::text ILIKE ${p} OR b.service_areas::text ILIKE ${p}
      OR t.name ILIKE ${p} OR c.name ILIKE ${p} OR b.zip ILIKE ${p}
      ${admin ? `OR b.phone ILIKE ${p} OR b.email ILIKE ${p} OR b.contact_person ILIKE ${p}` : ''}
      OR EXISTS (SELECT 1 FROM business_categories bc JOIN categories k ON k.id=bc.category_id WHERE bc.business_id=b.id AND k.name ILIKE ${p}))`)
  }
  if (f.category) where.push(`EXISTS (SELECT 1 FROM business_categories bc JOIN categories k ON k.id=bc.category_id WHERE bc.business_id=b.id AND k.slug=${add(f.category)})`)
  if (f.county) where.push(`c.slug=${add(f.county)}`)
  if (f.town) where.push(`t.slug=${add(f.town)}`)
  if (admin) {
    if (f.claim) where.push(`b.claim_status=${add(f.claim)}`)
    if (f.outreach) where.push(`b.outreach_status=${add(f.outreach)}`)
    if (f.state === 'draft') where.push('NOT b.published')
    if (f.state === 'published') where.push('b.published')
  }
  const w = where.length ? 'WHERE ' + where.join(' AND ') : ''
  const count = await one(`SELECT count(*)::int n FROM businesses b LEFT JOIN towns t ON t.id=b.town_id LEFT JOIN counties c ON c.id=t.county_id ${w}`, params)
  const order = admin ? 'b.updated_at DESC' : f.q ? `(b.name ILIKE ${add('%' + f.q.trim().replace(/[\\%_]/g, '\\$&') + '%')}) DESC, b.name` : 'b.name'
  const offset = (Math.max(1, Math.min(page, 100000)) - 1) * size
  const rows = await q(`${SELECT_BUSINESS} ${w} ORDER BY ${order} LIMIT ${size} OFFSET ${offset}`, params)
  return { rows, total: count!.n }
}

export const pageNumber = (v: unknown) => Math.max(1, Number.parseInt(String(v ?? '1'), 10) || 1)
/** Query-string values can repeat; keep single strings only. */
export function strings(sp: Record<string, string | string[] | undefined>) {
  return Object.fromEntries(Object.entries(sp).flatMap(([k, v]) => (typeof v === 'string' && v ? [[k, v]] : []))) as Record<string, string>
}
