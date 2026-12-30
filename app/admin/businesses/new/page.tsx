import { BusinessForm } from '@/components/business-form'
import { requireAdmin } from '@/lib/auth'
import { getCategories, getTowns } from '@/lib/data'

export default async function NewBusiness() {
  await requireAdmin()
  return (
    <>
      <h1>Add new business</h1>
      <p className="muted">Name, town and one category are enough to publish. You can fill in the rest later. Logo and photos come next.</p>
      <BusinessForm towns={await getTowns()} categories={await getCategories()} admin />
    </>
  )
}
