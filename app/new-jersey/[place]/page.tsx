import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BusinessCard, Crumbs, JsonLd, Pager } from '@/components/ui'
import { getCounties, getTowns, pageNumber, searchBusinesses, strings } from '@/lib/data'
import { q, type Row } from '@/lib/db'
import { SITE_URL } from '@/lib/util'

type P = { params: Promise<{ place: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

async function find(slug: string): Promise<{ name: string; n: number; town?: Row; county?: Row } | null> {
  const town = (await getTowns()).find((t) => t.slug === slug)
  if (town) return { name: town.name, n: town.n, town }
  const county = (await getCounties()).find((c) => c.slug === slug)
  return county ? { name: `${county.name} County`, n: county.n, county } : null
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { place } = await params
  const f = await find(place)
  if (!f) return {}
  return {
    title: `${f.name}, NJ Businesses`,
    description: `Local businesses in ${f.name}, New Jersey${f.town ? ` (${f.town.county} County)` : ''}. Compare services, hours and photos, then call or get directions.`,
    alternates: { canonical: '/new-jersey/' + place },
    robots: f.n ? undefined : { index: false, follow: true }, // keeps empty pages out of Google until they have listings
  }
}

export default async function Place({ params, searchParams }: P) {
  const { place } = await params
  const f = await find(place)
  if (!f) notFound()
  const page = pageNumber(strings(await searchParams).page)
  const [{ rows, total }, cats, towns] = await Promise.all([
    searchBusinesses(f.town ? { town: place } : { county: place }, page),
    q(`SELECT k.name, k.slug, count(*)::int n FROM businesses b JOIN towns t ON t.id=b.town_id JOIN business_categories bc ON bc.business_id=b.id JOIN categories k ON k.id=bc.category_id
       WHERE b.published AND ${f.town ? 't.id' : 't.county_id'}=$1 GROUP BY k.id ORDER BY n DESC, k.name LIMIT 16`, [(f.town ?? f.county)!.id]),
    getTowns(),
  ])
  const siblings = towns.filter((t) => t.county_slug === (f.county?.slug ?? f.town!.county_slug) && t.slug !== place)
  const trail: [string, string?][] = [['Home', '/'], ['New Jersey', '/new-jersey']]
  if (f.town) trail.push([`${f.town.county} County`, '/new-jersey/' + f.town.county_slug])
  trail.push([f.name])
  return (
    <div className="wrap" style={{ paddingBottom: 72 }}>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'ItemList', name: `Businesses in ${f.name}, NJ`, itemListElement: rows.map((b, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE_URL}/business/${b.slug}`, name: b.name })) }} />
      <Crumbs items={trail} />
      <h1>Businesses in {f.name}, New Jersey</h1>
      <p className="lede" style={{ marginTop: 10 }}>{total ? `${total} local ${total === 1 ? 'business' : 'businesses'} listed.` : 'No businesses are listed here yet. New ones are added regularly.'}</p>
      {cats.length > 1 && <div className="town-links">{cats.map((c) => <Link key={c.slug} href={`/search?place=${place}&category=${c.slug}`}>{c.name} <b>{c.n}</b></Link>)}</div>}
      <div className="grid">{rows.map((b) => <BusinessCard key={b.id} b={b} />)}</div>
      <Pager page={page} total={total} size={24} params={{}} />
      <section style={{ marginTop: 52 }}>
        <h2>{f.town ? `More towns in ${f.town.county} County` : `Towns in ${f.name}`}</h2>
        <div className="town-links">{siblings.map((t) => <Link key={t.id} href={'/new-jersey/' + t.slug}>{t.name}{t.n > 0 && <> <b>{t.n}</b></>}</Link>)}</div>
      </section>
    </div>
  )
}
