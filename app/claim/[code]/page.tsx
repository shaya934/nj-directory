import type { ReactNode } from 'react'
import Link from 'next/link'
import { ActionForm } from '@/components/client'
import { Cover, Logo } from '@/components/ui'
import { newCode, signup, submitClaim, verifyClaim } from '@/lib/actions/public'
import { getUser } from '@/lib/auth'
import { SELECT_BUSINESS } from '@/lib/data'
import { one, type Row } from '@/lib/db'
import { emailReady } from '@/lib/email'
import { fmtPhone, maskEmail, maskPhone } from '@/lib/util'

export const metadata = { title: 'Claim your business profile', robots: { index: false } }

export default async function Claim({ params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toUpperCase()
  const b = await one(`${SELECT_BUSINESS} WHERE b.claim_code=$1`, [code])
  if (!b) {
    return (
      <div className="narrow section stack">
        <h1>This claim link does not work</h1>
        <p className="lede">It may have been replaced by a newer one, or a character may be missing.</p>
        <Link className="btn btn-teal" href="/claim">Request a new link</Link>
      </div>
    )
  }
  const user = await getUser()
  const claim = user ? await one(`SELECT * FROM claims WHERE business_id=$1 AND user_id=$2`, [b.id, user.id]) : null
  return (
    <div className="narrow section stack">
      <h1>Claim {b.name}</h1>
      <p className="lede">We&rsquo;ve created a complimentary business profile for your company as part of our New Jersey business directory.</p>
      <p>Claim your free listing to confirm your information, update your business details, upload photos, and manage your professional business profile.</p>
      <Summary b={b} />
      <Step b={b} code={code} user={user} claim={claim} />
    </div>
  )
}

function Summary({ b }: { b: Row }) {
  const rows: [string, string][] = [
    ['Phone', b.phone && fmtPhone(b.phone)], ['Email', b.email], ['Website', b.website],
    ['Address', [b.address, b.town, b.zip].filter(Boolean).join(', ')], ['Categories', b.categories.map((c: Row) => c.name).join(', ')],
  ]
  return (
    <article className="card">
      <Cover b={b} />
      <div className="card-body">
        <Logo b={b} />
        <h2>{b.name}</h2>
        {b.tagline && <p className="muted">{b.tagline}</p>}
        <table className="hours" style={{ marginTop: 14 }}><tbody>
          {rows.filter(([, v]) => v).map(([k, v]) => <tr key={k}><th scope="row" className="muted">{k}</th><td style={{ overflowWrap: 'anywhere' }}>{v}</td></tr>)}
        </tbody></table>
      </div>
    </article>
  )
}

const Panel = ({ title, children }: { title: string; children: ReactNode }) => <section className="panel"><h2>{title}</h2>{children}</section>

function Step({ b, code, user, claim }: { b: Row; code: string; user: Row | null; claim?: Row | null }) {
  if (b.claim_status === 'verified') {
    return user && b.owner_id === user.id
      ? <Panel title="This page is yours"><Link className="btn btn-teal" href="/dashboard">Go to your dashboard</Link></Panel>
      : <Panel title="This listing already has a verified owner"><p>If that is a mistake, <Link href="/contact">contact us</Link>. If it is your account, <Link href="/login">log in</Link>.</p></Panel>
  }
  if (!user) {
    return (
      <Panel title="Create your account">
        <p>Already have one? <Link href={'/login?next=/claim/' + code}>Log in to continue</Link>.</p>
        <ActionForm action={signup} className="form">
          <input type="hidden" name="code" value={code} />
          <label>Your name<input name="name" required autoComplete="name" /></label>
          <label>Your email<input name="email" type="email" required autoComplete="email" /></label>
          <label>Password <small>at least 10 characters</small><input name="password" type="password" required minLength={10} autoComplete="new-password" /></label>
          <button className="btn btn-teal">Create account and continue</button>
        </ActionForm>
      </Panel>
    )
  }
  if (user.role === 'admin') return <p className="note">You are logged in as an administrator. This is what the owner sees. Open the link in a private window to try the whole process.</p>
  if (claim?.status === 'rejected') return <Panel title="This claim was not approved"><p>If that seems wrong, <Link href="/contact">contact us</Link> and we will look at it again.</p></Panel>
  if (claim) {
    if (claim.method === 'manual') return <Panel title="We are reviewing your claim"><p>We will contact the business to confirm you manage it, then turn on your dashboard. There is nothing else to do right now.</p></Panel>
    return (
      <Panel title="Enter your verification code">
        <p>{claim.method === 'email'
          ? `We sent a 6-digit code to ${maskEmail(b.email)}. It works for 20 minutes.`
          : `We will call the business at ${maskPhone(b.phone)} and read out a 6-digit code. Come back to this page to enter it.`}</p>
        <ActionForm action={verifyClaim} className="form">
          <input type="hidden" name="claim" value={claim.id} />
          <label>6-digit code<input name="pin" required inputMode="numeric" autoComplete="one-time-code" maxLength={7} style={{ maxWidth: 200, fontSize: '1.3rem', letterSpacing: '.15em' }} /></label>
          <button className="btn btn-teal">Verify and open my dashboard</button>
        </ActionForm>
        <ActionForm action={newCode}>
          <input type="hidden" name="claim" value={claim.id} />
          <button className="btn btn-line btn-small">{claim.method === 'email' ? 'Send a new code' : 'Ask for another call'}</button>
        </ActionForm>
      </Panel>
    )
  }
  const methods: [string, string][] = []
  if (b.email && emailReady()) methods.push(['email', `Email a code to ${maskEmail(b.email)}`])
  if (b.phone) methods.push(['phone', `Call the business at ${maskPhone(b.phone)} with a code`])
  methods.push(['manual', 'I cannot use those. Please review my claim'])
  return (
    <Panel title="Confirm and verify">
      <ActionForm action={submitClaim} className="form">
        <input type="hidden" name="code" value={code} />
        <fieldset>
          <legend>Is the information above correct?</legend>
          <label className="check"><input type="radio" name="correct" value="yes" defaultChecked /> Yes, it is correct</label>
          <label className="check"><input type="radio" name="correct" value="no" /> No, something needs correcting</label>
        </fieldset>
        <label>Corrections <small>only if something is wrong</small><textarea name="corrections" rows={3} maxLength={2000} /></label>
        <fieldset>
          <legend>How should we verify that you run this business?</legend>
          {methods.map(([v, l], i) => <label className="check" key={v}><input type="radio" name="method" value={v} defaultChecked={i === 0} /> {l}</label>)}
        </fieldset>
        <label className="check"><input type="checkbox" name="authorized" required /> I own this business or am authorized to manage its listing</label>
        <button className="btn btn-teal">Continue</button>
      </ActionForm>
    </Panel>
  )
}
