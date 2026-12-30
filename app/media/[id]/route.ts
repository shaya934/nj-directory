import { one } from '@/lib/db'

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const m = /^[0-9a-f-]{36}$/.test(id) ? await one(`SELECT mime, bytes FROM media WHERE id=$1`, [id]) : null
  if (!m) return new Response('Not found', { status: 404 })
  return new Response(new Uint8Array(m.bytes), {
    headers: { 'Content-Type': m.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'Content-Security-Policy': "default-src 'none'" },
  })
}
