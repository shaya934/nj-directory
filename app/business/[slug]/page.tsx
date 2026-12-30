import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { Check, Clock, ExternalLink, Globe, Mail, MapPin, Navigation, Phone } from 'lucide-react'
import { TrackLink, TrackView } from '@/components/client'
import { Cover, Crumbs, JsonLd, Logo, MessageForm, StatusBadge } from '@/components/ui'
import { getUser } from '@/lib/auth'
import { getBusiness, getPhotos } from '@/lib/data'
import type { Row } from '@/lib/db'
import { DAYS, fmtDay, fmtPhone, isOpen, njNow, SITE_URL, SOCIALS, telHref, type DayHours } from '@/lib/util'

type P = { params: Promise<{ slug: string }> }

/** Drafts are visible only to administrators and the listing's owner. */
const load = cache(async (slug: string): Promise<Row | null> => {
  const b = await getBusiness(slug)
  if (!b) return null
  if (b.published) return b
  const u = await getUser()
  return u && (u.role === 'admin' || u.id === b.owner_id) ? b : null
})

const place = (b: Row) => [b.hide_address ? '' : b.address, b.town, `NJ ${b.zip}`.trim()].filter(Boolean).join(', ')

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const b = await load((await params).slug)
  if (!b) return {}
  const title = b.seo_title || `${b.name} | ${[b.categories[0]?.name, b.town && `${b.town}, NJ`].filter(Boolean).join(' in ')}`
  const description = b.seo_description || b.tagline || b.description.replace(/\s+/g, ' ').slice(0, 155) ||
    `${b.name} in ${b.town}, New Jersey. See phone number, address, hours and services.`
  const images = [b.cover ? '/media/' + b.cover : '/og/' + b.slug]
  return {
    title: { absolute: title }, description,
    alternates: { canonical: '/business/' + b.slug },
    robots: b.published ? undefined : { index: false },
    openGraph: { title: b.name, description, url: '/business/' + b.slug, images },
    twitter: { card: 'summary_large_image', title: b.name, description, images },
  }
}

export default async function BusinessPage({ params }: P) {
  const b = await load((await params).slug)
  if (!b) notFound()
  const photos = await getPhotos(b.id)
  const where = place(b)
  const mapsQuery = encodeURIComponent(b.hide_address || !b.address ? where : `${b.name}, ${where}`)
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${mapsQuery}`
  const hasHours = Object.keys(b.hours).length > 0
  const open = hasHours ? isOpen(b.hours) : null
  const today = njNow().day
  const socials = SOCIALS.filter(([k]) => b.socials[k])
  const ld = {
    '@context': 'https://schema.org', '@type': 'LocalBusiness', '@id': `${SITE_URL}/business/${b.slug}`, name: b.name, url: b.website || `${SITE_URL}/business/${b.slug}`,
    description: b.description || b.tagline || undefined, telephone: b.phone || undefined, email: b.email || undefined,
    image: [b.cover, ...photos.map((p) => p.id)].filter(Boolean).map((id) => `${SITE_URL}/media/${id}`), logo: b.logo ? `${SITE_URL}/media/${b.logo}` : undefined,
    address: { '@type': 'PostalAddress', streetAddress: b.hide_address ? undefined : b.address || undefined, addressLocality: b.town, addressRegion: 'NJ', postalCode: b.zip || undefined, addressCountry: 'US' },
    areaServed: b.service_areas.length ? b.service_areas : undefined, sameAs: socials.map(([k]) => b.socials[k]),
    openingHoursSpecification: DAYS.flatMap(([k, label]) => {
      const d: DayHours | undefined = b.hours[k]
      return d && !d.closed ? [{ '@type': 'OpeningHoursSpecification', dayOfWeek: label, opens: d.allDay ? '00:00' : d.open, closes: d.allDay ? '23:59' : d.close }] : []
    }),
    makesOffer: b.services.length ? b.services.map((s: string) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s } })) : undefined,
  }
  return (
    <article className="biz">
      <JsonLd data={ld} />
      {b.published ? <TrackView id={b.id} /> : <p className="note" style={{ borderRadius: 0, textAlign: 'center' }}>This is a draft. Only you can see it.</p>}
      <Cover b={b} eager />
      <div className="wrap">
        <header className="biz-head">
          <Logo b={b} />
          <div>
            <h1>{b.name}</h1>
            {b.tagline && <p className="lede" style={{ marginTop: 8 }}>{b.tagline}</p>}
            <div className="row">
              {b.categories.map((c: Row) => <Link key={c.slug} href={'/category/' + c.slug}>{c.name}</Link>)}
              <StatusBadge b={b} />
              {open !== null && <span className={open ? 'badge badge-teal' : 'badge'}><Clock size={13} aria-hidden /> {open ? 'Open now' : 'Closed now'}</span>}
            </div>
          </div>
          <div className="row">
            {b.phone && <TrackLink id={b.id} event="phone" className="btn btn-teal" href={telHref(b.phone)}><Phone size={17} aria-hidden /> Call</TrackLink>}
            <a className={b.phone ? 'btn btn-line' : 'btn btn-teal'} href="#contact"><Mail size={17} aria-hidden /> Contact</a>
            {b.town && <TrackLink id={b.id} event="directions" className="btn btn-line" href={directions} target="_blank" rel="noopener"><Navigation size={17} aria-hidden /> Directions</TrackLink>}
          </div>
        </header>
        <div className="biz-grid">
          <div className="biz-main">
            <section>
              <h2>About {b.name}</h2>
              <p className="prose">{b.description || `${b.name} is a local business${b.town ? ` in ${b.town}, New Jersey` : ''}.${b.phone ? ' Call for more information.' : ''}`}</p>
            </section>
            {b.services.length > 0 && <section><h2>Services</h2><ul className="ticks">{b.services.map((s: string) => <li key={s}><Check size={17} aria-hidden /> {s}</li>)}</ul></section>}
            {photos.length > 0 && (
              <section>
                <h2>Photos</h2>
                <div className="gallery">
                  {photos.map((p, i) => (
                    <a key={p.id} href={'/media/' + p.id} target="_blank" rel="noopener">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={'/media/' + p.id} alt={`${b.name}, photo ${i + 1}`} loading="lazy" />
                    </a>
                  ))}
                </div>
              </section>
            )}
            {b.service_areas.length > 0 && <section><h2>Areas served</h2><ul className="ticks">{b.service_areas.map((s: string) => <li key={s}><MapPin size={17} aria-hidden /> {s}</li>)}</ul></section>}
            {b.town && (
              <section>
                <h2>Location</h2>
                <iframe className="map" title={`Map of ${b.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://www.google.com/maps?q=${mapsQuery}&output=embed`} />
              </section>
            )}
            <section id="contact">
              <h2>Contact {b.name}</h2>
              <div className="panel"><MessageForm kind="business" business={b.id} /></div>
            </section>
          </div>
          <aside className="stack">
            <section className="panel">
              <h2>Contact details</h2>
              <ul className="facts">
                {b.phone && <li><Phone size={18} aria-hidden /><TrackLink id={b.id} event="phone" href={telHref(b.phone)}>{fmtPhone(b.phone)}</TrackLink></li>}
                {b.email && <li><Mail size={18} aria-hidden /><a href={'mailto:' + b.email}>{b.email}</a></li>}
                {b.website && <li><Globe size={18} aria-hidden /><TrackLink id={b.id} event="website" href={b.website} target="_blank" rel="noopener nofollow">{new URL(b.website).hostname.replace(/^www\./, '')}</TrackLink></li>}
                {b.town && <li><MapPin size={18} aria-hidden /><span>{where}<br /><Link href={'/new-jersey/' + b.county_slug}>{b.county} County</Link></span></li>}
                {socials.map(([k, label]) => <li key={k}><ExternalLink size={18} aria-hidden /><a href={b.socials[k]} target="_blank" rel="noopener nofollow">{label}</a></li>)}
              </ul>
            </section>
            {hasHours && (
              <section className="panel">
                <h2>Hours</h2>
                <table className="hours"><tbody>
                  {DAYS.map(([k, label]) => <tr key={k} className={k === today ? 'today' : undefined}><th scope="row">{label}</th><td>{fmtDay(b.hours[k])}</td></tr>)}
                </tbody></table>
              </section>
            )}
            {b.claim_status !== 'verified' && (
              <section className="panel">
                <h2>Do you own this business?</h2>
                <p>Claim this free page to update your details, add photos and reply to customers.</p>
                <Link className="btn btn-line" href={'/claim?business=' + b.slug} rel="nofollow">Claim this business</Link>
              </section>
            )}
          </aside>
        </div>
        {b.town && <Crumbs items={[['Home', '/'], [`${b.county} County`, '/new-jersey/' + b.county_slug], [b.town, '/new-jersey/' + b.town_slug], [b.name]]} />}
      </div>
    </article>
  )
}
