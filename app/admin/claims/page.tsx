import Link from 'next/link'
import { ActionForm } from '@/components/client'
import { decideClaim } from '@/lib/actions/manage'
import { requireAdmin } from '@/lib/auth'
import { q } from '@/lib/db'
import { fmtDate, fmtPhone, telHref } from '@/lib/util'

export default async function Claims() {
  await requireAdmin()
  const rows = await q(`SELECT c.*, c.code_expires>now() live, b.name, b.phone, b.email, u.name who, u.email who_email FROM claims c
    JOIN businesses b ON b.id=c.business_id JOIN users u ON u.id=c.user_id ORDER BY (c.status='pending') DESC, c.created_at DESC LIMIT 200`)
  const pending = rows.filter((r) => r.status === 'pending'), done = rows.filter((r) => r.status !== 'pending')
  return (
    <>
      <h1>Claims</h1>
      {!pending.length && <p className="muted">No claims are waiting.</p>}
      {pending.map((c) => (
        <section className="panel" key={c.id}>
          <h2><Link href={`/admin/businesses/${c.business_id}?tab=outreach`}>{c.name}</Link></h2>
          <p>{c.who} ({c.who_email}) started this claim on {fmtDate(c.created_at)}.</p>
          {c.corrections && <p><strong>Corrections:</strong> {c.corrections}</p>}
          {c.method === 'email' && <p className="note">Waiting for the code we emailed to {c.email}.</p>}
          {c.method === 'phone' && (c.live && c.attempts < 5
            ? <p className="note">Call the business at <a href={telHref(c.phone)}>{fmtPhone(c.phone)}</a>, ask for the owner or manager, and read out this code: <strong style={{ letterSpacing: '.12em' }}>{c.code}</strong>. Only give it to someone who answers that number.</p>
            : <p className="note">The code has expired or was tried too many times. The owner can ask for another call, or you can approve the claim yourself.</p>)}
          {c.method === 'manual' && <p className="note">Manual review. Contact the business using details you already trust, not details from this claim, then approve or reject.</p>}
          <ActionForm action={decideClaim}>
            <input type="hidden" name="claim" value={c.id} />
            <div className="row">
              <button className="btn btn-teal btn-small" name="intent" value="approve" data-confirm={`Give ${c.who_email} control of ${c.name}?`}>Approve</button>
              <button className="btn btn-bad btn-small" name="intent" value="reject" data-confirm="Reject this claim?">Reject</button>
            </div>
          </ActionForm>
        </section>
      ))}
      {done.length > 0 && (
        <>
          <h2>Decided</h2>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Business</th><th>Claimed by</th><th>Result</th><th>Date</th></tr></thead>
            <tbody>{done.map((c) => <tr key={c.id}><td><Link href={`/admin/businesses/${c.business_id}?tab=outreach`}>{c.name}</Link></td><td>{c.who}<small>{c.who_email}</small></td><td>{c.status === 'approved' ? 'Verified' : 'Rejected'}</td><td>{fmtDate(c.decided_at)}</td></tr>)}</tbody>
          </table></div>
        </>
      )}
    </>
  )
}
