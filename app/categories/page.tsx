import Link from 'next/link'
import { Icon } from '@/components/icons'
import { getCategories } from '@/lib/data'

export const metadata = { title: 'Business categories', description: 'Browse New Jersey businesses by category, from contractors and restaurants to attorneys and dentists.', alternates: { canonical: '/categories' } }

export default async function Categories() {
  const cats = await getCategories()
  return (
    <div className="wrap section">
      <h1>Browse by category</h1>
      <div className="cat-grid">
        {cats.map((c) => <Link key={c.id} className="cat" href={'/category/' + c.slug}><Icon name={c.icon} size={22} />{c.name}{c.n > 0 && <small>{c.n}</small>}</Link>)}
      </div>
    </div>
  )
}
