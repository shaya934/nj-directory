import { ActionForm } from '@/components/client'
import { resetPassword } from '@/lib/actions/public'

export const metadata = { title: 'Choose a new password', robots: { index: false } }

export default async function Reset({ params }: { params: Promise<{ token: string }> }) {
  return (
    <div className="narrow section stack" style={{ maxWidth: 460 }}>
      <h1>Choose a new password</h1>
      <ActionForm action={resetPassword} className="form panel">
        <input type="hidden" name="token" value={(await params).token} />
        <label>New password <small>at least 10 characters</small><input name="password" type="password" required minLength={10} autoComplete="new-password" /></label>
        <button className="btn btn-teal">Save password</button>
      </ActionForm>
    </div>
  )
}
