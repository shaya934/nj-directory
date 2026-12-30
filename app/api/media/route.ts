import { NextResponse, type NextRequest } from 'next/server'
import { getUser } from '@/lib/auth'
import { one, q } from '@/lib/db'

const MAX_BYTES = 3.5 * 1024 * 1024
const MAX_PHOTOS = 20

/** Trust the file's own signature, not the name or type the browser reports. */
function sniff(b: Buffer) {
  if (b.length > 12) {
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg'
    if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
    if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp'
  }
  return null
}

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })

function sameOrigin(req: NextRequest) {
  const o = req.headers.get('origin')
  return !!o && URL.canParse(o) && new URL(o).host === (req.headers.get('x-forwarded-host') || req.headers.get('host'))
}

async function canEdit(businessId: number) {
  const user = await getUser()
  if (!user || !Number.isInteger(businessId)) return false
  const b = await one(`SELECT owner_id, claim_status FROM businesses WHERE id=$1`, [businessId])
  return !!b && (user.role === 'admin' || (b.owner_id === user.id && b.claim_status === 'verified'))
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail('Not allowed.', 403)
  if (Number(req.headers.get('content-length')) > MAX_BYTES + 10_000) return fail('That image is too large.', 413)
  const fd = await req.formData().catch(() => null)
  const id = Number(fd?.get('business')), kind = String(fd?.get('kind')), file = fd?.get('file')
  if (!(await canEdit(id))) return fail('Not allowed.', 403)
  if (!['logo', 'cover', 'photo'].includes(kind) || !(file instanceof File)) return fail('Choose an image.')
  if (file.size > MAX_BYTES) return fail('That image is too large.', 413)
  const bytes = Buffer.from(await file.arrayBuffer())
  const mime = sniff(bytes)
  if (!mime) return fail('Use a JPG, PNG or WebP image.')
  if (kind === 'photo') {
    const c = await one(`SELECT count(*)::int n FROM media WHERE business_id=$1 AND kind='photo'`, [id])
    if (c!.n >= MAX_PHOTOS) return fail(`A listing can have up to ${MAX_PHOTOS} photos.`)
  }
  const m = await one(`INSERT INTO media (business_id,kind,mime,bytes) VALUES ($1,$2,$3,$4) RETURNING id`, [id, kind, mime, bytes])
  if (kind !== 'photo') await q(`DELETE FROM media WHERE business_id=$1 AND kind=$2 AND id<>$3`, [id, kind, m!.id])
  return NextResponse.json({ id: m!.id })
}

export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return fail('Not allowed.', 403)
  const mid = req.nextUrl.searchParams.get('id') ?? ''
  if (!/^[0-9a-f-]{36}$/.test(mid)) return fail('Not found.', 404)
  const m = await one(`SELECT business_id FROM media WHERE id=$1`, [mid])
  if (!m || !(await canEdit(m.business_id))) return fail('Not allowed.', 403)
  await q(`DELETE FROM media WHERE id=$1`, [mid])
  return NextResponse.json({ ok: true })
}
