import Link from 'next/link'
import { byCounty } from '@/components/ui'
import { getTowns } from '@/lib/data'

export const metadata = { title: 'New Jersey towns and counties', description: 'Browse local businesses by town in all 21 New Jersey counties.', alternates: { canonical: '/new-jersey' } }

export default async function Places() {
  const groups = byCounty(await getTowns())
  return (
    <div className="wrap section">
      <h1>Browse by town and county</h1>
      <div className="stack" style={{ marginTop: 34 }}>
        {groups.map(([county, towns]) => (
          <section key={county} style={{ paddingTop: 22, borderTop: '1px solid var(--line)' }}>
            <h2><Link href={'/new-jersey/' + towns[0].county_slug} style={{ color: 'inherit' }}>{county} County</Link></h2>
            <div className="town-links">{towns.map((t) => <Link key={t.id} href={'/new-jersey/' + t.slug}>{t.name}{t.n > 0 && <> <b>{t.n}</b></>}</Link>)}</div>
          </section>
        ))}
      </div>
    </div>
  )
}
