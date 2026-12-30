import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ActionForm } from '@/components/client'
import { BusinessCard } from '@/components/ui'
import { changePassword } from '@/lib/actions/public'
import { requireUser } from '@/lib/auth'
import { SELECT_BUSINESS, strings } from '@/lib/data'
import { q } from '@/lib/db'

export const metadata = { title: 'Your businesses', robots: { index: false } }

export default async function Dashboard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser()
  if (user.role === 'admin') redirect('/admin')
  const { welcome } = strings(await searchParams)
  const mine = await q(`${SELECT_BUSINESS} WHERE b.owner_id=$1 AND b.claim_status='verified' ORDER BY b.name`, [user.id])
  if (mine.length === 1) redirect(`/dashboard/${mine[0].id}${welcome ? '?welcome=1' : ''}`)
  const pending = await q(`SELECT b.name, b.claim_code FROM claims c JOIN businesses b ON b.id=c.business_id WHERE c.user_id=$1 AND c.status='pending'`, [user.id])
  return (
    <div className="wrap section stack">
      <h1>Your businesses</h1>
      {pending.map((p) => <p className="note" key={p.claim_code}>Your claim for {p.name} is not finished. <Link href={'/claim/' + p.claim_code}>Continue verification</Link></p>)}
      {!mine.length && !pending.length && <p className="lede">You have no listings yet. <Link href="/claim">Claim your business</Link> to get started.</p>}
      <div className="grid">
        {mine.map((b) => <div key={b.id}><BusinessCard b={b} /><Link className="btn btn-teal" style={{ marginTop: 10, width: '100%' }} href={'/dashboard/' + b.id}>Manage</Link></div>)}
      </div>
      <PasswordPanel />
    </div>
  )
}

function PasswordPanel() {
  return (
    <section className="panel" style={{ maxWidth: 460 }}>
      <h2>Change your password</h2>
      <ActionForm action={changePassword} className="form" clear>
        <label>Current password<input name="current" type="password" required autoComplete="current-password" /></label>
        <label>New password <small>at least 10 characters</small><input name="password" type="password" required minLength={10} autoComplete="new-password" /></label>
        <button className="btn btn-line">Change password</button>
      </ActionForm>
    </section>
  )
}
