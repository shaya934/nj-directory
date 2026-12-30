import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { BusinessForm } from '@/components/business-form'
import { ActionForm, MediaManager } from '@/components/client'
import { Icon } from '@/components/icons'
import { contactSupport, saveInterests } from '@/lib/actions/manage'
import { changePassword } from '@/lib/actions/public'
import { requireBusinessAccess } from '@/lib/auth'
import { getBusinessById, getCategories, getPhotos, getTowns, strings } from '@/lib/data'
import { q } from '@/lib/db'
import { fmtDate, SERVICES } from '@/lib/util'

export const metadata = { title: 'Manage your business', robots: { index: false } }

const TABS = [['', 'Overview'], ['details', 'Edit details'], ['photos', 'Logo and photos'], ['grow', 'Grow'], ['help', 'Help and account']]

export default async function Manage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const id = Number((await params).id)
  await requireBusinessAccess(id)
  const { tab = '', welcome } = strings(await searchParams)
  const b = (await getBusinessById(id))!
  return (
    <div className="wrap stack" style={{ padding: '36px 0 72px' }}>
      <div className="spread">
        <h1>{b.name}</h1>
        <Link className="btn btn-line" href={'/business/' + b.slug} target="_blank">View public page <ExternalLink size={16} aria-hidden /></Link>
      </div>
      <nav className="tabs" aria-label="Manage">
        {TABS.map(([k, l]) => <Link key={k} href={`/dashboard/${id}${k ? '?tab=' + k : ''}`} aria-current={tab === k ? 'page' : undefined}>{l}</Link>)}
      </nav>
      {welcome && <p className="note note-good">You are verified. This page is now yours to manage.</p>}
      {tab === 'details' ? <BusinessForm b={b} towns={await getTowns()} categories={await getCategories()} admin={false} />
        : tab === 'photos' ? <MediaManager business={id} logo={b.logo} cover={b.cover} photos={(await getPhotos(id)).map((p) => p.id)} />
        : tab === 'grow' ? <Grow id={id} />
        : tab === 'help' ? <Help id={id} />
        : <Overview b={b} />}
    </div>
  )
}

async function Overview({ b }: { b: NonNullable<Awaited<ReturnType<typeof getBusinessById>>> }) {
  const [stats, inbox, photos] = await Promise.all([
    q(`SELECT event, sum(n)::int n FROM stats WHERE business_id=$1 AND day > (now() AT TIME ZONE 'America/New_York')::date - 30 GROUP BY event`, [b.id]),
    q(`SELECT * FROM messages WHERE business_id=$1 AND kind='business' ORDER BY created_at DESC LIMIT 30`, [b.id]),
    getPhotos(b.id),
  ])
  const n = (e: string) => stats.find((s) => s.event === e)?.n ?? 0
  const todo = [
    !b.logo && ['Add your logo', 'photos'], !b.cover && ['Add a cover image', 'photos'], !photos.length && ['Add photos of your work', 'photos'],
    !b.description && ['Write a description', 'details'], !b.services.length && ['List your services', 'details'], !Object.keys(b.hours).length && ['Set your hours', 'details'],
  ].filter(Boolean) as [string, string][]
  return (
    <>
      <h2>Last 30 days</h2>
      <div className="stats">
        {[['Page views', 'view'], ['Calls started', 'phone'], ['Website visits', 'website'], ['Directions', 'directions']].map(([l, e]) => <div className="stat" key={e}><b>{n(e)}</b>{l}</div>)}
      </div>
      {todo.length > 0 && (
        <section className="panel">
          <h2>Finish your page</h2>
          <ul className="stack">{todo.map(([t, tab]) => <li key={t} style={{ marginTop: 8 }}><Link href={`/dashboard/${b.id}?tab=${tab}`}>{t}</Link></li>)}</ul>
        </section>
      )}
      <section className="panel">
        <h2>Messages from customers</h2>
        {inbox.length ? (
          <ul className="log">{inbox.map((m) => <li key={m.id}><small>{fmtDate(m.created_at)} · {m.name} · <a href={'mailto:' + m.email}>{m.email}</a>{m.phone && ' · ' + m.phone}</small>{m.body}</li>)}</ul>
        ) : <p className="muted">Messages sent from your page will appear here.</p>}
      </section>
      <section className="panel">
        <h2>Tools to Help Your Business Grow</h2>
        <p>Optional services for answering calls, booking appointments and following up. Your listing stays free either way.</p>
        <Link className="btn btn-line" href={`/dashboard/${b.id}?tab=grow`}>Explore AI Business Solutions</Link>
      </section>
    </>
  )
}

async function Grow({ id }: { id: number }) {
  const picked = new Set((await q(`SELECT service FROM service_interests WHERE business_id=$1`, [id])).map((r) => r.service))
  return (
    <>
      <h2>Tools to Help Your Business Grow</h2>
      <p className="lede">Interested in learning how technology can help your business save time and capture more opportunities? Schedule a complimentary consultation to explore what&rsquo;s possible.</p>
      <ActionForm action={saveInterests} className="form">
        <input type="hidden" name="id" value={id} />
        <div className="services">
          {SERVICES.map((s) => (
            <label className="service" key={s.key}>
              <Icon name={s.icon} size={24} />
              <span><strong>{s.name}</strong><small>{s.text}</small></span>
              <input type="checkbox" name="service" value={s.key} defaultChecked={picked.has(s.key)} />
            </label>
          ))}
        </div>
        <div className="cols">
          <label>Best phone number <small>optional</small><input name="phone" type="tel" autoComplete="tel" /></label>
          <label>Good times to talk <small>optional</small><input name="body" maxLength={500} /></label>
        </div>
        <button className="btn btn-teal">Request a free consultation</button>
      </ActionForm>
      <p className="muted">These services are optional. Your listing stays free whether or not you use them.</p>
    </>
  )
}

function Help({ id }: { id: number }) {
  return (
    <div className="cols">
      <section className="panel">
        <h2>Contact support</h2>
        <ActionForm action={contactSupport} className="form" clear>
          <input type="hidden" name="id" value={id} />
          <label>How can we help?<textarea name="body" rows={5} required maxLength={3000} /></label>
          <button className="btn btn-teal">Send</button>
        </ActionForm>
      </section>
      <section className="panel">
        <h2>Change your password</h2>
        <ActionForm action={changePassword} className="form" clear>
          <label>Current password<input name="current" type="password" required autoComplete="current-password" /></label>
          <label>New password <small>at least 10 characters</small><input name="password" type="password" required minLength={10} autoComplete="new-password" /></label>
          <button className="btn btn-line">Change password</button>
        </ActionForm>
      </section>
    </div>
  )
}
