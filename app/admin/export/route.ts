import { requireAdmin } from '@/lib/auth'
import { SELECT_BUSINESS } from '@/lib/data'
import { q } from '@/lib/db'
import { CLAIM_STATUS, OUTREACH_STATUS, SERVICES, SITE_URL } from '@/lib/util'

function cell(v: unknown) {
  let s = v == null ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s // stops spreadsheets from running a cell as a formula
  return `"${s.replace(/"/g, '""')}"`
}

export async function GET() {
  await requireAdmin()
  const rows = await q(`SELECT x.*, u.name owner_name, u.email owner_email,
      (SELECT string_agg(service, ',') FROM service_interests s WHERE s.business_id=x.id) interests,
      (SELECT max(created_at) FROM activities a WHERE a.business_id=x.id AND a.type<>'system') last_contact
    FROM (${SELECT_BUSINESS}) x LEFT JOIN users u ON u.id=x.owner_id ORDER BY x.name`)
  const head = ['Business', 'Phone', 'Email', 'Website', 'Contact person', 'Address', 'Town', 'County', 'ZIP', 'Categories', 'Listing', 'Claim status', 'Outreach status', 'Follow up', 'Last contact', 'Owner', 'Owner email', 'Interested in', 'Listing URL', 'Claim URL']
  const body = rows.map((b) => [
    b.name, b.phone, b.email, b.website, b.contact_person, b.address, b.town, b.county, b.zip,
    b.categories.map((c: { name: string }) => c.name).join('; '), b.published ? 'Published' : 'Draft',
    CLAIM_STATUS[b.claim_status], OUTREACH_STATUS[b.outreach_status], b.follow_up,
    b.last_contact ? new Date(b.last_contact).toISOString().slice(0, 10) : '', b.owner_name, b.owner_email,
    (b.interests ?? '').split(',').map((k: string) => SERVICES.find((s) => s.key === k)?.name).filter(Boolean).join('; '),
    `${SITE_URL}/business/${b.slug}`, `${SITE_URL}/claim/${b.claim_code}`,
  ])
  const csv = '\ufeff' + [head, ...body].map((r) => r.map(cell).join(',')).join('\r\n')
  return new Response(csv, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="businesses.csv"', 'Cache-Control': 'no-store' },
  })
}
