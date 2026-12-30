'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { startTransition, useActionState, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { Copy, Check, Menu, X, Trash2, Upload } from 'lucide-react'
import type { State } from '@/lib/util'

type Action = (s: State, fd: FormData) => Promise<State>

/** A form that shows the server's answer and keeps what was typed if something needs fixing. */
export function ActionForm({ action, children, className, confirm: ask, clear }: {
  action: Action; children: ReactNode; className?: string; confirm?: string; clear?: boolean
}) {
  const [state, run, pending] = useActionState(action, {})
  const ref = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (state.ok && clear) ref.current?.reset()
  }, [state, clear])
  return (
    <form
      ref={ref}
      action={run}
      className={className}
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault()
        if (pending) return
        const by = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
        const question = by?.dataset.confirm || ask
        if (question && !window.confirm(question)) return
        const fd = new FormData(e.currentTarget, by)
        startTransition(() => run(fd))
      }}
    >
      {children}
      <div role="status" className="form-status">
        {state.error && !pending && <p className="note note-bad">{state.error}</p>}
        {state.ok && !pending && <p className="note note-good">{state.ok}</p>}
        {state.link && !pending && <CopyField value={state.link} label="Reset link" />}
      </div>
    </form>
  )
}

export function CopyField({ value, label }: { value: string; label: string }) {
  const [done, setDone] = useState(false)
  return (
    <div className="copy">
      <input readOnly value={value} aria-label={label} onFocus={(e) => e.currentTarget.select()} />
      <button type="button" className="btn btn-line" onClick={async () => {
        await navigator.clipboard.writeText(value)
        setDone(true)
        setTimeout(() => setDone(false), 1800)
      }}>
        {done ? <Check size={16} /> : <Copy size={16} />} {done ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}

export function MobileNav({ children }: { children: ReactNode }) {
  const path = usePathname()
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === path
  return (
    <>
      <button className="menu-btn" aria-expanded={open} aria-controls="site-nav" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpenOn(open ? null : path)}>
        {open ? <X size={24} /> : <Menu size={24} />}
      </button>
      <nav id="site-nav" className={open ? 'nav nav-open' : 'nav'} aria-label="Main">{children}</nav>
    </>
  )
}

export function NavLink({ href, exact, children }: { href: string; exact?: boolean; children: ReactNode }) {
  const path = usePathname()
  const on = exact ? path === href : path === href || path.startsWith(href + '/')
  return <Link href={href} aria-current={on ? 'page' : undefined}>{children}</Link>
}

const track = (id: number, event: string) =>
  navigator.sendBeacon?.('/api/track', new Blob([JSON.stringify({ id, event })], { type: 'application/json' }))

export function TrackView({ id }: { id: number }) {
  useEffect(() => {
    track(id, 'view')
  }, [id])
  return null
}
export function TrackLink({ id, event, ...p }: { id: number; event: string } & Omit<ComponentProps<'a'>, 'id'>) {
  return <a {...p} onClick={() => track(id, event)} />
}

/** Shrinks photos in the browser so uploads are quick and pages stay light. */
async function shrink(file: File, max: number, png: boolean): Promise<Blob> {
  const img = await createImageBitmap(file)
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(img.width * k))
  c.height = Math.max(1, Math.round(img.height * k))
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('empty'))), png ? 'image/png' : 'image/jpeg', 0.84))
}

export function MediaManager({ business, logo, cover, photos }: { business: number; logo: string | null; cover: string | null; photos: string[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  async function upload(kind: string, files: FileList | null) {
    if (!files?.length) return
    setError('')
    const list = [...files]
    for (const [i, f] of list.entries()) {
      setBusy(list.length > 1 ? `Uploading ${i + 1} of ${list.length}…` : 'Uploading…')
      try {
        const fd = new FormData()
        fd.set('business', String(business))
        fd.set('kind', kind)
        fd.set('file', await shrink(f, kind === 'logo' ? 500 : 1800, kind === 'logo'), 'image')
        const r = await fetch('/api/media', { method: 'POST', body: fd })
        if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? 'The upload did not finish. Try again.')
      } catch (e) {
        const m = (e as Error).message
        setError(/decode|source image/i.test(m) ? `${f.name} could not be read. Use a JPG, PNG or WebP image.` : m)
        break
      }
    }
    setBusy('')
    router.refresh()
  }
  async function remove(id: string) {
    if (!window.confirm('Remove this image?')) return
    const r = await fetch('/api/media?id=' + id, { method: 'DELETE' })
    if (!r.ok) setError('The image could not be removed. Try again.')
    router.refresh()
  }
  const pick = (kind: string, text: string, multiple = false) => (
    <label className="btn btn-line file-btn">
      <Upload size={16} aria-hidden /> {text}
      <input type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} disabled={!!busy}
        onChange={(e) => { const el = e.currentTarget; upload(kind, el.files).finally(() => { el.value = '' }) }} />
    </label>
  )
  const thumb = (id: string, cls: string, alt: string) => (
    <div className={'thumb ' + cls} key={id}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={'/media/' + id} alt={alt} />
      <button type="button" onClick={() => remove(id)} aria-label={'Remove ' + alt}><Trash2 size={16} /></button>
    </div>
  )
  return (
    <div className="stack">
      <div role="status">{busy && <p className="note">{busy}</p>}{error && <p className="note note-bad">{error}</p>}</div>
      <section className="panel">
        <h2>Logo</h2>
        <p className="muted">A square image works best.</p>
        {logo && thumb(logo, 'thumb-logo', 'logo')}
        {pick('logo', logo ? 'Replace logo' : 'Upload logo')}
      </section>
      <section className="panel">
        <h2>Cover image</h2>
        <p className="muted">A wide photo of the storefront, team or finished work.</p>
        {cover && thumb(cover, 'thumb-cover', 'cover image')}
        {pick('cover', cover ? 'Replace cover' : 'Upload cover')}
      </section>
      <section className="panel">
        <h2>Photo gallery</h2>
        <p className="muted">Up to 20 photos.</p>
        {photos.length > 0 && <div className="thumbs">{photos.map((p, i) => thumb(p, '', `photo ${i + 1}`))}</div>}
        {pick('photo', 'Add photos', true)}
      </section>
    </div>
  )
}
