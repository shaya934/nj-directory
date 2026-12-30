import type { Row } from '@/lib/db'
import { saveBusiness } from '@/lib/actions/manage'
import { DAYS, SOCIALS, type DayHours } from '@/lib/util'
import { ActionForm } from './client'
import { byCounty } from './ui'

const ACCENTS = [['navy', 'Navy'], ['teal', 'Teal'], ['slate', 'Slate'], ['forest', 'Forest'], ['plum', 'Plum'], ['brick', 'Brick']]
const mode = (d?: DayHours) => (!d ? '' : d.closed ? 'closed' : d.allDay ? 'all' : 'open')

export function BusinessForm({ b, towns, categories, admin }: { b?: Row; towns: Row[]; categories: Row[]; admin: boolean }) {
  const has = new Set((b?.categories ?? []).map((c: Row) => c.id))
  return (
    <ActionForm action={saveBusiness} className="form stack">
      {b && <input type="hidden" name="id" value={b.id} />}
      <section className="panel">
        <h2>Basics</h2>
        <label>Business name<input name="name" required maxLength={120} defaultValue={b?.name} /></label>
        <div className="cols">
          <label>Phone<input name="phone" type="tel" defaultValue={b?.phone} /></label>
          <label>Email<input name="email" type="email" defaultValue={b?.email} /></label>
        </div>
        <label>Website<input name="website" inputMode="url" placeholder="example.com" defaultValue={b?.website} /></label>
        {admin && !b && <label>Contact person <small>only you see this</small><input name="contact_person" /></label>}
      </section>

      <section className="panel">
        <h2>Location</h2>
        <label>Street address<input name="address" defaultValue={b?.address} /></label>
        <div className="cols">
          <label>Town and county
            <select name="town_id" defaultValue={b?.town_id ?? ''}>
              <option value="">Choose a town</option>
              {byCounty(towns).map(([c, list]) => (
                <optgroup key={c} label={c + ' County'}>{list.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>
              ))}
            </select>
          </label>
          <label>ZIP code<input name="zip" inputMode="numeric" maxLength={10} defaultValue={b?.zip} /></label>
        </div>
        <label className="check"><input type="checkbox" name="hide_address" defaultChecked={b?.hide_address} /> Hide the street address, for a home-based business</label>
      </section>

      <section className="panel">
        <h2>Categories</h2>
        <div className="checks">
          {categories.map((c) => <label key={c.id} className="check"><input type="checkbox" name="category" value={c.id} defaultChecked={has.has(c.id)} /> {c.name}</label>)}
        </div>
      </section>

      <section className="panel">
        <h2>About the business</h2>
        <label>Short summary <small>one line, shown in search results</small><input name="tagline" maxLength={140} defaultValue={b?.tagline} /></label>
        <label>Description<textarea name="description" rows={6} maxLength={6000} defaultValue={b?.description} /></label>
        <div className="cols">
          <label>Services <small>one per line</small><textarea name="services" rows={5} defaultValue={b?.services.join('\n')} /></label>
          <label>Service areas <small>one per line</small><textarea name="service_areas" rows={5} defaultValue={b?.service_areas.join('\n')} /></label>
        </div>
      </section>

      <section className="panel">
        <h2>Hours</h2>
        {DAYS.map(([k, label]) => {
          const d: DayHours | undefined = b?.hours[k]
          return (
            <div className="hours-row" key={k}>
              <span>{label}</span>
              <select name={`h_${k}`} defaultValue={mode(d)} aria-label={`${label} hours`}>
                <option value="">Not listed</option>
                <option value="open">Open</option>
                <option value="closed">Closed</option>
                <option value="all">Open 24 hours</option>
              </select>
              <span className="times">
                <input type="time" name={`h_${k}_open`} defaultValue={d?.open ?? '09:00'} aria-label={`${label} opens`} /> to{' '}
                <input type="time" name={`h_${k}_close`} defaultValue={d?.close ?? '17:00'} aria-label={`${label} closes`} />
              </span>
            </div>
          )
        })}
      </section>

      <section className="panel">
        <h2>Social media</h2>
        <div className="cols">
          {SOCIALS.map(([k, label]) => <label key={k}>{label}<input name={`s_${k}`} inputMode="url" placeholder="Paste the page link" defaultValue={b?.socials[k]} /></label>)}
        </div>
      </section>

      {admin && (
        <section className="panel">
          <h2>Page appearance and search engines</h2>
          <div className="cols">
            <label>Page color<select name="accent" defaultValue={b?.accent ?? 'navy'}>{ACCENTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            <label>Page address <small>{b ? 'changing it breaks old links' : 'leave empty to create it'}</small><input name="slug" defaultValue={b?.slug} placeholder="abc-plumbing-lakewood" /></label>
          </div>
          <label>Search title <small>leave empty to use the name, category and town</small><input name="seo_title" maxLength={120} defaultValue={b?.seo_title} /></label>
          <label>Search description <small>leave empty to use the summary</small><textarea name="seo_description" rows={2} maxLength={300} defaultValue={b?.seo_description} /></label>
          <label className="check"><input type="checkbox" name="featured" defaultChecked={b?.featured} /> Feature on the homepage</label>
        </section>
      )}

      <div className="savebar">
        {!admin ? <button className="btn btn-teal">Save changes</button>
          : b?.published ? (
            <>
              <button className="btn btn-teal" name="intent" value="save">Save changes</button>
              <button className="btn btn-line" name="intent" value="draft">Unpublish</button>
            </>
          ) : (
            <>
              <button className="btn btn-teal" name="intent" value="publish">Publish listing</button>
              <button className="btn btn-line" name="intent" value="draft">Save as draft</button>
            </>
          )}
      </div>
    </ActionForm>
  )
}
