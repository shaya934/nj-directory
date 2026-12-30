import Link from 'next/link'
import { OutreachBadge } from '@/components/admin-ui'
import { requireAdmin } from '@/lib/auth'
import { q } from '@/lib/db'
import { fmtDate, fmtPhone, SERVICES } from '@/lib/util'

export default async function Services() {
  await requireAdmin()
  const rows = await q(`SELECT b.id,b.name,b.phone,b.outreach_status,max(s.created_at) at, array_agg(s.service) services
    FROM service_interests s JOIN businesses b ON b.id=s.business_id GROUP BY b.id ORDER BY at DESC`)
  return (
    <>
      <h1>Interest in AI services</h1>
      <div className="stats">{SERVICES.map((s) => <div className="stat" key={s.key}><b>{rows.filter((r) => r.services.includes(s.key)).length}</b>{s.name}</div>)}</div>
      {rows.length ? (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Business</th><th>Interested in</th><th>Status</th><th>Since</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id}>
              <td><Link href={`/admin/businesses/${r.id}?tab=outreach`}>{r.name}</Link><small>{r.phone && fmtPhone(r.phone)}</small></td>
              <td>{SERVICES.filter((s) => r.services.includes(s.key)).map((s) => s.name).join(', ')}</td>
              <td><OutreachBadge s={r.outreach_status} /></td><td>{fmtDate(r.at)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p className="muted">When a verified owner asks about a service, the business appears here.</p>}
    </>
  )
}
