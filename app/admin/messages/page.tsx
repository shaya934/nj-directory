import Link from 'next/link'
import { ActionForm } from '@/components/client'
import { toggleMessage } from '@/lib/actions/manage'
import { requireAdmin } from '@/lib/auth'
import { q } from '@/lib/db'
import { fmtDate } from '@/lib/util'

const KIND: Record<string, string> = { business: 'Customer inquiry', contact: 'Contact form', claim: 'Claim link request', support: 'Owner support', consultation: 'Consultation request' }

export default async function Messages() {
  await requireAdmin()
  const rows = await q(`SELECT m.*, b.name business, b.claim_status FROM messages m LEFT JOIN businesses b ON b.id=m.business_id ORDER BY m.handled, m.created_at DESC LIMIT 200`)
  return (
    <>
      <h1>Messages</h1>
      {!rows.length && <p className="muted">Messages from customers, owners and the contact form will appear here.</p>}
      {rows.map((m) => (
        <section className="panel" key={m.id} style={m.handled ? { opacity: 0.65 } : undefined}>
          <div className="spread">
            <div><span className="badge">{KIND[m.kind]}</span> <span className="muted">{fmtDate(m.created_at)}</span></div>
            <ActionForm action={toggleMessage}><input type="hidden" name="id" value={m.id} /><button className="btn btn-line btn-small">{m.handled ? 'Reopen' : 'Mark as handled'}</button></ActionForm>
          </div>
          <p><strong>{m.name}</strong> · <a href={'mailto:' + m.email}>{m.email}</a>{m.phone && ` · ${m.phone}`}{m.business && <> · about <Link href={`/admin/businesses/${m.business_id}?tab=outreach`}>{m.business}</Link></>}</p>
          <p className="prose">{m.body}</p>
          {m.kind === 'business' && m.claim_status !== 'verified' && <p className="note">This business has no verified owner, so nobody else has seen this message. Passing it on is a good reason to call.</p>}
        </section>
      ))}
    </>
  )
}
