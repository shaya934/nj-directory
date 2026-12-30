import Link from 'next/link'
import { Icon } from '@/components/icons'
import { BusinessCard, CountyMap, JsonLd, SearchBar } from '@/components/ui'
import { getCategories, getCounties, getTowns, SELECT_BUSINESS } from '@/lib/data'
import { q } from '@/lib/db'
import { SITE_NAME, SITE_URL } from '@/lib/util'

export const metadata = { alternates: { canonical: '/' } }

export default async function Home() {
  const [towns, counties, categories, featured, recent] = await Promise.all([
    getTowns(), getCounties(), getCategories(),
    q(`${SELECT_BUSINESS} WHERE b.published AND b.featured ORDER BY b.published_at DESC LIMIT 6`),
    q(`${SELECT_BUSINESS} WHERE b.published ORDER BY b.published_at DESC LIMIT 6`),
  ])
  const popular = [...categories].sort((a, b) => b.n - a.n || a.position - b.position).slice(0, 12)
  const busyTowns = towns.filter((t) => t.n > 0).sort((a, b) => b.n - a.n).slice(0, 18)
  return (
    <>
      <JsonLd data={{ '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: SITE_URL, potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' } }} />
      <section className="hero">
        <div className="wrap">
          <div>
            <h1>Discover Local Businesses Across New Jersey</h1>
            <p>Explore New Jersey&rsquo;s business community. Find local professionals, discover services, and connect directly with businesses in your area.</p>
            <SearchBar towns={towns} />
          </div>
          <CountyMap counties={counties} />
        </div>
      </section>

      {featured.length > 0 && (
        <section className="section wrap">
          <h2>Featured businesses</h2>
          <div className="grid">{featured.map((b) => <BusinessCard key={b.id} b={b} />)}</div>
        </section>
      )}

      <section className={featured.length ? 'section tint' : 'section'}>
        <div className="wrap">
          <div className="spread"><h2>Popular categories</h2><Link href="/categories">All categories</Link></div>
          <div className="cat-grid">
            {popular.map((c) => <Link key={c.id} className="cat" href={'/category/' + c.slug}><Icon name={c.icon} size={22} />{c.name}{c.n > 0 && <small>{c.n}</small>}</Link>)}
          </div>
        </div>
      </section>

      {recent.length > 0 && (
        <section className="section wrap">
          <div className="spread"><h2>Recently added</h2><Link href="/search">All businesses</Link></div>
          <div className="grid">{recent.map((b) => <BusinessCard key={b.id} b={b} />)}</div>
        </section>
      )}

      {busyTowns.length > 0 && (
        <section className="wrap" style={{ paddingBottom: 60 }}>
          <div className="spread"><h2>Browse by town</h2><Link href="/new-jersey">All towns and counties</Link></div>
          <div className="town-links">{busyTowns.map((t) => <Link key={t.id} href={'/new-jersey/' + t.slug}>{t.name} <b>{t.n}</b></Link>)}</div>
        </section>
      )}

      <section className="section tint">
        <div className="wrap benefits">
          <div>
            <h2>What a free listing gives a business</h2>
            <p className="lede" style={{ marginTop: 14 }}>Every business here gets its own page. It costs nothing to claim or keep.</p>
          </div>
          <dl>
            <div><dt>A page of its own</dt><dd>Services, hours, photos and contact details at one address that is easy to share.</dd></div>
            <div><dt>Easier to find</dt><dd>Pages are built for search engines and grouped by town and category.</dd></div>
            <div><dt>Direct contact</dt><dd>Customers call, visit the website or get directions without a middleman.</dd></div>
            <div><dt>Owner control</dt><dd>Once verified, owners update the page themselves whenever something changes.</dd></div>
          </dl>
        </div>
      </section>

      <section className="section wrap">
        <div className="owner-band">
          <div>
            <h2>Is Your Business Listed?</h2>
            <p>We&rsquo;ve created a directory to help New Jersey businesses improve their online visibility and connect with local customers.</p>
            <p>If your business has been listed, claim your complimentary profile to confirm your information and manage your business page.</p>
          </div>
          <Link className="btn btn-teal" href="/claim">Claim Your Business</Link>
        </div>
      </section>
    </>
  )
}
