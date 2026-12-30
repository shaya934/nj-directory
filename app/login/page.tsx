import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ActionForm } from '@/components/client'
import { login } from '@/lib/actions/public'
import { getUser } from '@/lib/auth'
import { strings } from '@/lib/data'
import { safeNext } from '@/lib/util'

export const metadata = { title: 'Log in', robots: { index: false } }

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { next, reset } = strings(await searchParams)
  const user = await getUser()
  if (user) redirect(safeNext(next, user.role === 'admin' ? '/admin' : '/dashboard'))
  return (
    <div className="narrow section stack" style={{ maxWidth: 460 }}>
      <h1>Log in</h1>
      {reset && <p className="note note-good">Your password was changed. Log in with the new one.</p>}
      <ActionForm action={login} className="form panel">
        {next && <input type="hidden" name="next" value={next} />}
        <label>Email<input name="email" type="email" required autoComplete="username" /></label>
        <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
        <button className="btn btn-teal">Log in</button>
      </ActionForm>
      <p><Link href="/forgot">Forgot your password?</Link></p>
      <p className="muted">New here? Accounts are created when you <Link href="/claim">claim your business</Link>.</p>
    </div>
  )
}
