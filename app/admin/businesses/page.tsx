import Link from 'next/link'
import { ClaimBadge, Options, OutreachBadge } from '@/components/admin-ui'
import { Pager } from '@/components/ui'
import { requireAdmin } from '@/lib/auth'
import { getCategories, getCounties, pageNumber, searchBusinesses, strings } from '@/lib/data'
import { CLAIM_STATUS, fmtPhone, OUTREACH_STATUS } from '@/lib/util'

export default async function Businesses({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin()
  const { page: p, ...f } = strings(await searchParams)
  const page = pageNumber(p)
  const [{ rows, total }, categories, counties] = await Promise.all([searchBusinesses(f, page, 50, true), getCategories(), getCounties()])
  return (
    <>
      <div className="spread">
        <h1>Businesses</h1>
        <div className="row"><a className="btn btn-line" href="/admin/export">Export CSV</a><Link className="btn btn-teal" href="/admin/businesses/new">Add new business</Link></div>
      </div>
      <form className="filters" key={JSON.stringify(f)}>
        <input name="q" type="search" placeholder="Name, phone, email or town" aria-label="Search" defaultValue={f.q} style={{ flexBasis: 240 }} />
        <select name="state" aria-label="Listing" defaultValue={f.state ?? ''}><Options all="Drafts and published" map={{ published: 'Published', draft: 'Drafts' }} /></select>
        <select name="claim" aria-label="Claim status" defaultValue={f.claim ?? ''}><Options all="Any claim status" map={CLAIM_STATUS} /></select>
        <select name="outreach" aria-label="Outreach status" defaultValue={f.outreach ?? ''}><Options all="Any outreach status" map={OUTREACH_STATUS} /></select>
        <select name="category" aria-label="Category" defaultValue={f.category ?? ''}><Options all="All categories" map={Object.fromEntries(categories.map((c) => [c.slug, c.name]))} /></select>
        <select name="county" aria-label="County" defaultValue={f.county ?? ''}><Options all="All counties" map={Object.fromEntries(counties.map((c) => [c.slug, c.name]))} /></select>
        <button className="btn btn-line">Filter</button>
        {Object.keys(f).length > 0 && <Link className="btn btn-line" href="/admin/businesses">Clear</Link>}
      </form>
      <p className="muted">{total} {total === 1 ? 'business' : 'businesses'}</p>
      {rows.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Business</th><th>Contact</th><th>Listing</th><th>Claim</th><th>Outreach</th></tr></thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td><Link href={'/admin/businesses/' + b.id}>{b.name}</Link><small>{[b.town, b.categories[0]?.name].filter(Boolean).join(' · ')}</small></td>
                  <td>{b.phone && fmtPhone(b.phone)}<small>{b.email}</small></td>
                  <td><span className={b.published ? 'badge badge-teal' : 'badge'}>{b.published ? 'Published' : 'Draft'}</span></td>
                  <td><ClaimBadge s={b.claim_status} /></td>
                  <td><OutreachBadge s={b.outreach_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={page} total={total} size={50} params={f} />
    </>
  )
}
