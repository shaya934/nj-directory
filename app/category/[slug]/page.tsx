import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BusinessCard, Crumbs, Pager } from '@/components/ui'
import { getCategories, pageNumber, searchBusinesses, strings } from '@/lib/data'
import { q } from '@/lib/db'

type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }
const find = async (slug: string) => (await getCategories()).find((c) => c.slug === slug)

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = await find((await params).slug)
  if (!c) return {}
  return {
    title: `${c.name} in New Jersey`,
    description: `Find ${c.name.toLowerCase()} businesses across New Jersey. See services, hours, photos and contact details.`,
    alternates: { canonical: '/category/' + c.slug },
    robots: c.n ? undefined : { index: false, follow: true },
  }
}

export default async function CategoryPage({ params, searchParams }: P) {
  const c = await find((await params).slug)
  if (!c) notFound()
  const page = pageNumber(strings(await searchParams).page)
  const [{ rows, total }, towns] = await Promise.all([
    searchBusinesses({ category: c.slug }, page),
    q(`SELECT t.name, t.slug, count(*)::int n FROM businesses b JOIN towns t ON t.id=b.town_id JOIN business_categories bc ON bc.business_id=b.id
       WHERE b.published AND bc.category_id=$1 GROUP BY t.id ORDER BY n DESC, t.name LIMIT 20`, [c.id]),
  ])
  return (
    <div className="wrap" style={{ paddingBottom: 72 }}>
      <Crumbs items={[['Home', '/'], ['Categories', '/categories'], [c.name]]} />
      <h1>{c.name} in New Jersey</h1>
      <p className="lede" style={{ marginTop: 10 }}>{total ? `${total} ${total === 1 ? 'business' : 'businesses'} listed.` : 'No businesses are listed here yet. New ones are added regularly.'}</p>
      {towns.length > 1 && <div className="town-links">{towns.map((t) => <Link key={t.slug} href={`/search?category=${c.slug}&place=${t.slug}`}>{t.name} <b>{t.n}</b></Link>)}</div>}
      <div className="grid">{rows.map((b) => <BusinessCard key={b.id} b={b} />)}</div>
      <Pager page={page} total={total} size={24} params={{}} />
    </div>
  )
}
