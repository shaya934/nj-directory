import Link from 'next/link'
import { BadgeCheck, MapPin, PhoneCall, Search } from 'lucide-react'
import type { Row } from '@/lib/db'
import { COUNTY_TILES } from '@/lib/seed-data'
import { ActionForm } from './client'
import { sendMessage } from '@/lib/actions/public'
import { Icon } from './icons'

/** The uploaded cover, or a colored panel with the category's icon when there is no photo yet. */
export function Cover({ b, eager }: { b: Row; eager?: boolean }) {
  return (
    <div className={`cover accent-${b.accent}`}>
      {b.cover
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={'/media/' + b.cover} alt="" loading={eager ? 'eager' : 'lazy'} />
        : <span className="cover-icon"><Icon name={b.categories[0]?.icon ?? 'store'} size={220} /></span>}
    </div>
  )
}

export function Logo({ b }: { b: Row }) {
  const initials = b.name.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w: string) => w[0]).join('').toUpperCase()
  return (
    <div className={`logo accent-${b.accent}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {b.logo ? <img src={'/media/' + b.logo} alt="" loading="lazy" /> : <span aria-hidden>{initials}</span>}
    </div>
  )
}

export function StatusBadge({ b }: { b: Row }) {
  if (b.claim_status === 'verified') return <span className="badge badge-teal"><BadgeCheck size={15} aria-hidden /> Owner verified</span>
  if (b.contact_confirmed_at) return <span className="badge"><PhoneCall size={13} aria-hidden /> Contact details confirmed</span>
  return null
}

export function BusinessCard({ b }: { b: Row }) {
  return (
    <article className="card">
      <Cover b={b} />
      <div className="card-body">
        <Logo b={b} />
        <h3><Link href={'/business/' + b.slug}>{b.name}</Link></h3>
        <p className="card-meta">{b.categories[0]?.name}</p>
        {(b.tagline || b.description) && <p className="card-text">{b.tagline || b.description}</p>}
        <div className="card-foot">
          <span><MapPin size={15} aria-hidden /> {b.town}</span>
          <StatusBadge b={b} />
        </div>
      </div>
    </article>
  )
}

export function SearchBar({ q, place, towns, compact }: { q?: string; place?: string; towns: Row[]; compact?: boolean }) {
  return (
    <form action="/search" className={compact ? 'search search-compact' : 'search'} role="search">
      <label className="search-field">
        <Search size={20} aria-hidden />
        <span className="sr">What are you looking for?</span>
        <input name="q" type="search" defaultValue={q} placeholder="Business, service or category" />
      </label>
      <label className="search-field search-place">
        <MapPin size={20} aria-hidden />
        <span className="sr">Where?</span>
        <PlaceSelect towns={towns} value={place} />
      </label>
      <button className="btn btn-teal">Search</button>
    </form>
  )
}

export function byCounty(towns: Row[]) {
  const m = new Map<string, Row[]>()
  for (const t of towns) m.set(t.county, [...(m.get(t.county) ?? []), t])
  return [...m]
}

export function PlaceSelect({ towns, value }: { towns: Row[]; value?: string }) {
  return (
    <select name="place" defaultValue={value ?? ''}>
      <option value="">All of New Jersey</option>
      {byCounty(towns).map(([county, list]) => (
        <optgroup key={county} label={county + ' County'}>
          <option value={list[0].county_slug}>All of {county} County</option>
          {list.map((t) => <option key={t.id} value={t.slug}>{t.name}</option>)}
        </optgroup>
      ))}
    </select>
  )
}

/** The 21 counties laid out as tiles in roughly their real positions. */
export function CountyMap({ counties, active }: { counties: Row[]; active?: string }) {
  return (
    <ul className="county-map" aria-label="New Jersey counties">
      {[...counties]
        .sort((a, b) => pos(a)[1] - pos(b)[1] || pos(a)[0] - pos(b)[0])
        .map((c) => (
          <li key={c.id} style={{ gridColumn: pos(c)[0], gridRow: pos(c)[1] }}>
            <Link href={'/new-jersey/' + c.slug} aria-current={active === c.slug ? 'page' : undefined} aria-label={`${c.name} County, ${c.n} ${c.n === 1 ? 'listing' : 'listings'}`}>
              {c.name}
              {c.n > 0 && <b>{c.n}</b>}
            </Link>
          </li>
        ))}
    </ul>
  )
}
const pos = (c: Row) => COUNTY_TILES[c.slug.replace(/-county$/, '')] ?? [1, 8]

export function Pager({ page, total, size, params }: { page: number; total: number; size: number; params: Record<string, string> }) {
  const pages = Math.ceil(total / size)
  if (pages < 2) return null
  const href = (p: number) => '?' + new URLSearchParams({ ...params, page: String(p) })
  return (
    <nav className="pager" aria-label="Pages">
      {page > 1 ? <Link className="btn btn-line" href={href(page - 1)}>Previous</Link> : <span />}
      <span>Page {page} of {pages}</span>
      {page < pages ? <Link className="btn btn-line" href={href(page + 1)}>Next</Link> : <span />}
    </nav>
  )
}

export function Crumbs({ items }: { items: [string, string?][] }) {
  return (
    <nav aria-label="Breadcrumb" className="crumbs">
      <ol>{items.map(([t, h]) => <li key={t}>{h ? <Link href={h}>{t}</Link> : <span aria-current="page">{t}</span>}</li>)}</ol>
    </nav>
  )
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
}

export function MessageForm({ kind, business, button = 'Send message', prompt = 'Message' }: { kind: string; business?: number; button?: string; prompt?: string }) {
  return (
    <ActionForm action={sendMessage} className="form" clear>
      <input type="hidden" name="kind" value={kind} />
      {business && <input type="hidden" name="business" value={business} />}
      <div className="hp" aria-hidden="true"><label>Leave this empty<input name="company_url" tabIndex={-1} autoComplete="off" /></label></div>
      <label>Your name<input name="name" required maxLength={200} autoComplete="name" /></label>
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      <label>Phone <small>optional</small><input name="phone" type="tel" autoComplete="tel" /></label>
      <label>{prompt}<textarea name="body" required rows={4} maxLength={3000} /></label>
      <button className="btn btn-teal">{button}</button>
    </ActionForm>
  )
}
