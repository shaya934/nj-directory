import type { ReactNode } from 'react'
import { NavLink } from '@/components/client'
import { requireAdmin } from '@/lib/auth'
import { one } from '@/lib/db'

export const metadata = { title: 'Admin', robots: { index: false } }

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin()
  const n = await one(`SELECT (SELECT count(*)::int FROM claims WHERE status='pending') claims, (SELECT count(*)::int FROM messages WHERE NOT handled) messages,
    (SELECT count(*)::int FROM businesses WHERE follow_up_on <= (now() AT TIME ZONE 'America/New_York')::date) due`)
  const badge = (v: number) => v > 0 && <span className="count">{v}</span>
  return (
    <div className="wrap admin">
      <nav className="side" aria-label="Admin">
        <NavLink href="/admin" exact>Overview</NavLink>
        <NavLink href="/admin/businesses">Businesses</NavLink>
        <NavLink href="/admin/outreach">Outreach {badge(n!.due)}</NavLink>
        <NavLink href="/admin/claims">Claims {badge(n!.claims)}</NavLink>
        <NavLink href="/admin/messages">Messages {badge(n!.messages)}</NavLink>
        <NavLink href="/admin/services">AI services</NavLink>
        <NavLink href="/admin/categories">Categories</NavLink>
        <NavLink href="/admin/towns">Towns</NavLink>
      </nav>
      <div className="stack">{children}</div>
    </div>
  )
}
