import Link from 'next/link'
import { ClaimBadge, OutreachBadge } from '@/components/admin-ui'
import { requireAdmin } from '@/lib/auth'
import { pageNumber, strings } from '@/lib/data'
import { one, q } from '@/lib/db'
import { Pager } from '@/components/ui'
import { fmtDate, fmtPhone, OUTREACH_STATUS } from '@/lib/util'

export default async function OutreachPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin()
  const { status = '', page: p } = strings(await searchParams)
  const page = pageNumber(p)
  const due = status === 'due'
  const w = due ? `b.follow_up_on <= (now() AT TIME ZONE 'America/New_York')::date` : status in OUTREACH_STATUS ? 'b.outreach_status=$1' : 'true'
  const args = !due && status in OUTREACH_STATUS ? [status] : []
  const [counts, rows, total] = await Promise.all([
    q(`SELECT outreach_status s, count(*)::int n FROM businesses GROUP BY 1`),
    q(`SELECT b.id,b.name,b.phone,b.email,b.contact_person,b.outreach_status,b.claim_status,to_char(b.follow_up_on,'YYYY-MM-DD') follow_up, t.name town,
        a.body last_body, a.created_at last_at FROM businesses b LEFT JOIN towns t ON t.id=b.town_id
        LEFT JOIN LATERAL (SELECT body,created_at FROM activities WHERE business_id=b.id AND type<>'system' ORDER BY created_at DESC LIMIT 1) a ON true
        WHERE ${w} ORDER BY b.follow_up_on NULLS LAST, b.updated_at DESC LIMIT 50 OFFSET ${(page - 1) * 50}`, args),
    one(`SELECT count(*)::int n FROM businesses b WHERE ${w}`, args),
  ])
  const tab = (k: string, l: string, n?: number) => <Link key={k} href={k ? '?status=' + k : '/admin/outreach'} aria-current={status === k ? 'page' : undefined}>{l}{n ? ` (${n})` : ''}</Link>
  return (
    <>
      <h1>Outreach</h1>
      <nav className="tabs" aria-label="Outreach status">
        {tab('', 'All')}{tab('due', 'Follow-ups due')}{Object.entries(OUTREACH_STATUS).map(([k, l]) => tab(k, l, counts.find((c) => c.s === k)?.n))}
      </nav>
      {rows.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Business</th><th>Contact</th><th>Status</th><th>Follow up</th><th>Last contact</th></tr></thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td><Link href={`/admin/businesses/${b.id}?tab=outreach`}>{b.name}</Link><small>{b.town}</small></td>
                  <td>{b.contact_person}<small>{b.phone && fmtPhone(b.phone)}</small><small>{b.email}</small></td>
                  <td><OutreachBadge s={b.outreach_status} /><br /><ClaimBadge s={b.claim_status} /></td>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(b.follow_up)}</td>
                  <td>{b.last_at ? <>{b.last_body.slice(0, 120)}<small>{fmtDate(b.last_at)}</small></> : <span className="muted">None yet</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="muted">{due ? 'No follow-ups are due.' : 'No businesses here yet.'}</p>}
      <Pager page={page} total={total!.n} size={50} params={status ? { status } : {}} />
    </>
  )
}
