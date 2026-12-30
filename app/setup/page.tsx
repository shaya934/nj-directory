import { redirect } from 'next/navigation'
import { ActionForm } from '@/components/client'
import { setupAdmin } from '@/lib/actions/public'
import { one } from '@/lib/db'

export const metadata = { title: 'Set up', robots: { index: false } }

export default async function Setup() {
  if (await one(`SELECT 1 FROM users WHERE role='admin'`)) redirect('/login')
  return (
    <div className="narrow section stack" style={{ maxWidth: 460 }}>
      <h1>Create the administrator account</h1>
      <p>You only do this once. The setup key is the SETUP_KEY value from your hosting settings.</p>
      <ActionForm action={setupAdmin} className="form panel">
        <label>Setup key<input name="key" type="password" required autoComplete="off" /></label>
        <label>Your name<input name="name" required autoComplete="name" /></label>
        <label>Email<input name="email" type="email" required autoComplete="username" /></label>
        <label>Password <small>at least 10 characters</small><input name="password" type="password" required minLength={10} autoComplete="new-password" /></label>
        <button className="btn btn-teal">Create account</button>
      </ActionForm>
    </div>
  )
}
