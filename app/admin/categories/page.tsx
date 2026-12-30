import { ActionForm } from '@/components/client'
import { CATEGORY_ICONS } from '@/components/icons'
import { saveCategory } from '@/lib/actions/manage'
import { requireAdmin } from '@/lib/auth'
import { getCategories } from '@/lib/data'

const Icons = ({ value }: { value?: string }) => <select name="icon" aria-label="Icon" defaultValue={value ?? 'store'}>{CATEGORY_ICONS.map((i) => <option key={i}>{i}</option>)}</select>

export default async function Categories() {
  await requireAdmin()
  const cats = await getCategories()
  return (
    <>
      <h1>Categories</h1>
      <section className="panel">
        <h2>Add a category</h2>
        <ActionForm action={saveCategory} className="form inline-form" clear>
          <input name="name" required placeholder="Category name" aria-label="Category name" /><Icons /><button className="btn btn-teal">Add</button>
        </ActionForm>
      </section>
      <section className="panel">
        <h2>All categories</h2>
        <p className="muted">Lower order numbers come first.</p>
        {cats.map((c) => (
          <ActionForm key={c.id} action={saveCategory} className="form inline-form">
            <input type="hidden" name="id" value={c.id} />
            <input name="position" type="number" defaultValue={c.position} aria-label={`Order of ${c.name}`} style={{ flex: '0 0 76px' }} />
            <input name="name" required defaultValue={c.name} aria-label="Name" style={{ flexBasis: 220 }} />
            <Icons value={c.icon} />
            <button className="btn btn-line btn-small">Save</button>
            <button className="btn btn-bad btn-small" name="intent" value="delete" data-confirm={`Remove ${c.name}? Businesses keep their other categories.`}>Remove</button>
          </ActionForm>
        ))}
      </section>
    </>
  )
}
