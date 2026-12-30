import Link from 'next/link'
import { ActionForm } from '@/components/client'
import { changePassword } from '@/lib/actions/public'
import { requireAdmin } from '@/lib/auth'
import { one, q } from '@/lib/db'
import { emailReady } from '@/lib/email'
import { fmtDate } from '@/lib/util'

export default async function Overview() {
  await requireAdmin()
  const [n, log] = await Promise.all([
    one(`SELECT count(*)::int total, count(*) FILTER (WHERE published)::int published, count(*) FILTER (WHERE NOT published)::int drafts,
      count(*) FILTER (WHERE claim_status='invited')::int invited, count(*) FILTER (WHERE claim_status='pending')::int pending, count(*) FILTER (WHERE claim_status='verified')::int verified,
      (SELECT count(DISTINCT business_id)::int FROM service_interests) interested,
      (SELECT coalesce(sum(n),0)::int FROM stats WHERE event='view' AND day > (now() AT TIME ZONE 'America/New_York')::date - 30) views FROM businesses`),
    q(`SELECT a.*, b.name FROM activities a JOIN businesses b ON b.id=a.business_id ORDER BY a.created_at DESC, a.id DESC LIMIT 12`),
  ])
  const tiles: [string, number, string][] = [
    ['Published', n!.published, '/admin/businesses?state=published'], ['Drafts', n!.drafts, '/admin/businesses?state=draft'],
    ['Invitations sent', n!.invited, '/admin/businesses?claim=invited'], ['Claims waiting', n!.pending, '/admin/claims'],
    ['Verified owners', n!.verified, '/admin/businesses?claim=verified'], ['Interested in AI services', n!.interested, '/admin/services'],
  ]
  return (
    <>
      <div className="spread"><h1>Overview</h1><Link className="btn btn-teal" href="/admin/businesses/new">Add new business</Link></div>
      {!emailReady() && <p className="note">Email sending is off. Copy invitations to send them yourself, and verify claims by phone or manual review. The README explains how to turn it on.</p>}
      <div className="stats">
        {tiles.map(([l, v, h]) => <Link className="stat" key={l} href={h}><b>{v}</b>{l}</Link>)}
        <div className="stat"><b>{n!.views}</b>Page views, last 30 days</div>
      </div>
      <section className="panel">
        <h2>Recent activity</h2>
        {log.length ? <ul className="log">{log.map((a) => <li key={a.id}><small>{fmtDate(a.created_at)} · <Link href={`/admin/businesses/${a.business_id}?tab=outreach`}>{a.name}</Link></small>{a.body}</li>)}</ul>
          : <p className="muted">Nothing yet. Add your first business to get started.</p>}
      </section>
      <details className="panel">
        <summary>Change my password</summary>
        <ActionForm action={changePassword} className="form" clear>
          <label>Current password<input name="current" type="password" required autoComplete="current-password" /></label>
          <label>New password <small>at least 10 characters</small><input name="password" type="password" required minLength={10} autoComplete="new-password" /></label>
          <button className="btn btn-line">Change password</button>
        </ActionForm>
      </details>
    </>
  )
}
