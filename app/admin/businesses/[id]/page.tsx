import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ExternalLink } from 'lucide-react'
import { ClaimBadge } from '@/components/admin-ui'
import { BusinessForm } from '@/components/business-form'
import { ActionForm, CopyField, MediaManager } from '@/components/client'
import { addActivity, deleteBusiness, inviteOwner, newClaimLink, ownerResetLink, removeOwner, saveOutreach } from '@/lib/actions/manage'
import { requireAdmin } from '@/lib/auth'
import { getBusinessById, getCategories, getPhotos, getTowns, strings } from '@/lib/data'
import { one, q, type Row } from '@/lib/db'
import { emailReady, invitationText } from '@/lib/email'
import { ACTIVITY_TYPES, fmtDate, OUTREACH_STATUS, SERVICES, SITE_URL } from '@/lib/util'

const TABS = [['', 'Listing'], ['photos', 'Logo and photos'], ['outreach', 'Outreach and claiming']]

export default async function EditBusiness({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin()
  const id = Number((await params).id)
  const b = await getBusinessById(id)
  if (!b) notFound()
  const { tab = '', new: isNew } = strings(await searchParams)
  return (
    <>
      <div className="spread">
        <div>
          <p className="muted"><Link href="/admin/businesses">Businesses</Link></p>
          <h1>{b.name}</h1>
          <div className="row" style={{ marginTop: 10 }}><span className={b.published ? 'badge badge-teal' : 'badge'}>{b.published ? 'Published' : 'Draft'}</span><ClaimBadge s={b.claim_status} /></div>
        </div>
        <Link className="btn btn-line" href={'/business/' + b.slug} target="_blank">{b.published ? 'View page' : 'Preview page'} <ExternalLink size={16} aria-hidden /></Link>
      </div>
      <nav className="tabs" aria-label="Listing">
        {TABS.map(([k, l]) => <Link key={k} href={`/admin/businesses/${id}${k ? '?tab=' + k : ''}`} aria-current={tab === k ? 'page' : undefined}>{l}</Link>)}
      </nav>
      {isNew && <p className="note note-good">{b.published ? 'The page is live.' : 'Saved as a draft.'} Add a logo and photos now, or go to Outreach and claiming to invite the owner.</p>}
      {tab === 'photos' ? <MediaManager business={id} logo={b.logo} cover={b.cover} photos={(await getPhotos(id)).map((p) => p.id)} />
        : tab === 'outreach' ? <Outreach b={b} />
        : (
          <>
            <BusinessForm b={b} towns={await getTowns()} categories={await getCategories()} admin />
            <ActionForm action={deleteBusiness} confirm={`Delete ${b.name}? This removes its page, photos and outreach history for good.`}>
              <input type="hidden" name="id" value={id} />
              <button className="btn btn-bad">Delete business</button>
            </ActionForm>
          </>
        )}
    </>
  )
}

async function Outreach({ b }: { b: Row }) {
  const [log, interests, owner] = await Promise.all([
    q(`SELECT a.*, u.name who FROM activities a LEFT JOIN users u ON u.id=a.user_id WHERE a.business_id=$1 ORDER BY a.created_at DESC, a.id DESC`, [b.id]),
    q(`SELECT service FROM service_interests WHERE business_id=$1`, [b.id]),
    b.owner_id ? one(`SELECT name,email FROM users WHERE id=$1`, [b.owner_id]) : undefined,
  ])
  const msg = invitationText(b as never)
  const claimUrl = `${SITE_URL}/claim/${b.claim_code}`
  const id = <input type="hidden" name="id" value={b.id} />
  return (
    <>
      <section className="panel">
        <h2>Contact record</h2>
        <ActionForm action={saveOutreach} className="form">
          {id}
          <div className="cols">
            <label>Contact person<input name="contact_person" defaultValue={b.contact_person} /></label>
            <label>Outreach status<select name="outreach_status" defaultValue={b.outreach_status}>{Object.entries(OUTREACH_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Follow up on<input name="follow_up" type="date" defaultValue={b.follow_up ?? ''} /></label>
          </div>
          <label className="check"><input type="checkbox" name="confirmed" defaultChecked={!!b.contact_confirmed_at} /> The business confirmed its contact details with us. This shows a &ldquo;Contact details confirmed&rdquo; label, not &ldquo;Owner verified&rdquo;.</label>
          <button className="btn btn-teal">Save</button>
        </ActionForm>
        {interests.length > 0 && <p><strong>Interested in:</strong> {interests.map((i) => SERVICES.find((s) => s.key === i.service)?.name).join(', ')}</p>}
        <p className="muted">Listing address</p>
        <CopyField label="Listing address" value={`${SITE_URL}/business/${b.slug}`} />
      </section>

      {b.claim_status === 'verified' ? (
        <section className="panel">
          <h2>Owner</h2>
          <p>{owner?.name}, <a href={'mailto:' + owner?.email}>{owner?.email}</a></p>
          <div className="row">
            <ActionForm action={ownerResetLink}>{id}<button className="btn btn-line btn-small">Create password reset link</button></ActionForm>
            <ActionForm action={removeOwner} confirm="Remove this owner's access? The listing can then be claimed again.">{id}<button className="btn btn-bad btn-small">Remove owner access</button></ActionForm>
          </div>
        </section>
      ) : (
        <section className="panel">
          <h2>Claim invitation</h2>
          {!b.published && <p className="note">This listing is still a draft. Publish it before you invite the owner, so they can see their page.</p>}
          <p className="muted">Private claim link for this business</p>
          <CopyField label="Claim link" value={claimUrl} />
          <ActionForm action={newClaimLink} confirm="Make a new link? The current one will stop working.">{id}<button className="btn btn-line btn-small">Replace link</button></ActionForm>
          <h3 style={{ marginTop: 26 }}>By text message</h3>
          <CopyField label="Text message" value={msg.text} />
          <h3 style={{ marginTop: 26 }}>By email{b.email && ` to ${b.email}`}</h3>
          <ActionForm action={inviteOwner} className="form">
            {id}
            <label>Subject<input name="subject" defaultValue={msg.subject} key={'s' + b.claim_code} /></label>
            <label>Message<textarea name="body" rows={12} defaultValue={msg.email} key={'m' + b.claim_code} /></label>
            <div className="row">
              {emailReady() && b.email && <button className="btn btn-teal" name="intent" value="email" data-confirm={`Send this invitation to ${b.email}?`}>Send email</button>}
              {b.email && !emailReady() && <a className="btn btn-teal" href={`mailto:${b.email}?subject=${encodeURIComponent(msg.subject)}&body=${encodeURIComponent(msg.email + '\n\n' + msg.footer)}`}>Open in my email app</a>}
              <button className="btn btn-line" name="intent" value="mark">I sent it myself</button>
            </div>
          </ActionForm>
        </section>
      )}

      <section className="panel">
        <h2>Outreach history</h2>
        <ActionForm action={addActivity} className="form" clear>
          {id}
          <div className="inline-form">
            <select name="type" aria-label="Type">{Object.entries(ACTIVITY_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <input name="body" required placeholder="What happened?" aria-label="What happened?" style={{ flexBasis: 280 }} />
            <button className="btn btn-line">Add</button>
          </div>
        </ActionForm>
        <ul className="log">{log.map((a) => <li key={a.id}><small>{fmtDate(a.created_at)} · {ACTIVITY_TYPES[a.type] ?? 'Update'}{a.who && ` · ${a.who}`}</small>{a.body}</li>)}</ul>
      </section>
    </>
  )
}
