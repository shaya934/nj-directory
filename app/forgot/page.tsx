import { ActionForm } from '@/components/client'
import { forgotPassword } from '@/lib/actions/public'

export const metadata = { title: 'Reset your password', robots: { index: false } }

export default function Forgot() {
  return (
    <div className="narrow section stack" style={{ maxWidth: 460 }}>
      <h1>Reset your password</h1>
      <ActionForm action={forgotPassword} className="form panel">
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        <button className="btn btn-teal">Email me a reset link</button>
      </ActionForm>
    </div>
  )
}
