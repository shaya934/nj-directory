import { ImageResponse } from 'next/og'
import { getBusiness } from '@/lib/data'
import { SITE_NAME } from '@/lib/util'

const COLORS: Record<string, string> = { navy: '#17335f', teal: '#0b6e69', slate: '#3f4f63', forest: '#245640', plum: '#573560', brick: '#7f3b2d' }

/** The picture shown when a page is shared by text, email or social media. */
export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const b = slug === '_site' ? null : await getBusiness(slug)
  if (slug !== '_site' && !b?.published) return new Response('Not found', { status: 404 })
  const title = b?.name ?? 'Discover Local Businesses Across New Jersey'
  const line = b ? [b.categories[0]?.name, b.town && `${b.town}, NJ`].filter(Boolean).join('  ·  ') : 'All 21 counties'
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: COLORS[b?.accent] ?? '#10264a', color: '#fff' }}>
        <div style={{ display: 'flex', fontSize: 30, color: '#8fd6cd' }}>{SITE_NAME}</div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: title.length > 34 ? 68 : 88, lineHeight: 1.08, letterSpacing: -2 }}>{title}</div>
          <div style={{ display: 'flex', fontSize: 36, marginTop: 28, color: '#d8e2ef' }}>{line}</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { 'Cache-Control': 'public, max-age=86400' } },
  )
}
