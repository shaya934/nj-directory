import { ActionForm } from '@/components/client'
import { byCounty } from '@/components/ui'
import { saveTown } from '@/lib/actions/manage'
import { requireAdmin } from '@/lib/auth'
import { getCounties, getTowns } from '@/lib/data'

export default async function Towns() {
  await requireAdmin()
  const [towns, counties] = await Promise.all([getTowns(), getCounties()])
  return (
    <>
      <h1>Towns</h1>
      <section className="panel">
        <h2>Add a town</h2>
        <ActionForm action={saveTown} className="form inline-form" clear>
          <input name="name" required placeholder="Town name" aria-label="Town name" />
          <select name="county" required aria-label="County" defaultValue=""><option value="" disabled>County</option>{counties.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <button className="btn btn-teal">Add</button>
        </ActionForm>
      </section>
      {byCounty(towns).map(([county, list]) => (
        <details className="panel" key={county}>
          <summary><strong>{county} County</strong> <span className="muted">{list.length} towns</span></summary>
          {list.map((t) => (
            <ActionForm key={t.id} action={saveTown} className="form inline-form">
              <input type="hidden" name="id" value={t.id} />
              <input name="name" required defaultValue={t.name} aria-label="Town name" />
              <button className="btn btn-line btn-small">Save</button>
              <button className="btn btn-bad btn-small" name="intent" value="delete" data-confirm={`Remove ${t.name}?`}>Remove</button>
            </ActionForm>
          ))}
        </details>
      ))}
    </>
  )
}
