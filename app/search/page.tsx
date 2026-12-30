import Link from 'next/link'
import type { Metadata } from 'next'
import { BusinessCard, Pager, SearchBar } from '@/components/ui'
import { getCategories, getCounties, getTowns, pageNumber, searchBusinesses, strings } from '@/lib/data'

type P = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ searchParams }: P): Promise<Metadata> {
  const { q } = strings(await searchParams)
  return { title: q ? `Search: ${q}` : 'All businesses', robots: { index: false, follow: true } }
}

export default async function SearchPage({ searchParams }: P) {
  const { q, place, category, page: p } = strings(await searchParams)
  const page = pageNumber(p)
  const [towns, counties, categories] = await Promise.all([getTowns(), getCounties(), getCategories()])
  const county = counties.find((c) => c.slug === place)
  const town = towns.find((t) => t.slug === place)
  const cat = categories.find((c) => c.slug === category)
  const { rows, total } = await searchBusinesses({ q, category: cat?.slug, county: county?.slug, town: town?.slug }, page)
  const where = town ? `in ${town.name}` : county ? `in ${county.name} County` : 'in New Jersey'
  const params: Record<string, string> = Object.fromEntries(Object.entries({ q, place, category }).filter(([, v]) => v)) as Record<string, string>
  return (
    <div className="wrap section stack">
      <h1>{q ? `“${q}” ${where}` : `${cat?.name ?? 'Businesses'} ${where}`}</h1>
      <SearchBar q={q} place={place} towns={towns} compact />
      <div className="spread">
        <p className="muted">{total} {total === 1 ? 'business' : 'businesses'}{cat && q ? ` in ${cat.name}` : ''}</p>
        <form className="filters" action="/search">
          {q && <input type="hidden" name="q" value={q} />}
          {place && <input type="hidden" name="place" value={place} />}
          <select name="category" defaultValue={category ?? ''} aria-label="Category">
            <option value="">All categories</option>
            {categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
          <button className="btn btn-line">Filter</button>
        </form>
      </div>
      {rows.length ? <div className="grid">{rows.map((b) => <BusinessCard key={b.id} b={b} />)}</div> : (
        <div className="panel">
          <h2>Nothing matches yet</h2>
          <p>Try a broader word or a nearby town, or <Link href="/categories">browse by category</Link>. New businesses are added regularly.</p>
        </div>
      )}
      <Pager page={page} total={total} size={24} params={params} />
    </div>
  )
}
