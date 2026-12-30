import type { MetadataRoute } from 'next'
import { getCategories, getCounties, getTowns } from '@/lib/data'
import { q } from '@/lib/db'
import { SITE_URL } from '@/lib/util'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [biz, cats, counties, towns] = await Promise.all([
    q(`SELECT slug, updated_at FROM businesses WHERE published ORDER BY id LIMIT 45000`), getCategories(), getCounties(), getTowns(),
  ])
  return [
    ...['', '/categories', '/new-jersey', '/about', '/claim', '/contact'].map((p) => ({ url: SITE_URL + p })),
    ...cats.filter((c) => c.n).map((c) => ({ url: `${SITE_URL}/category/${c.slug}` })),
    ...[...counties, ...towns].filter((t) => t.n).map((t) => ({ url: `${SITE_URL}/new-jersey/${t.slug}` })),
    ...biz.map((b) => ({ url: `${SITE_URL}/business/${b.slug}`, lastModified: b.updated_at })),
  ]
}
