import { allow, clientIp, getUser } from '@/lib/auth'
import { one, q } from '@/lib/db'

const done = () => new Response(null, { status: 204 })

/** Counts page views and button clicks, once per visitor every 30 minutes. */
export async function POST(req: Request) {
  const { id, event } = await req.json().catch(() => ({}))
  if (!Number.isInteger(id) || !['view', 'phone', 'website', 'directions'].includes(event)) return done()
  if (/bot|crawl|spider|preview|headless/i.test(req.headers.get('user-agent') ?? 'bot')) return done()
  const b = await one(`SELECT owner_id FROM businesses WHERE id=$1 AND published`, [id])
  const user = await getUser()
  if (!b || user?.role === 'admin' || (user && user.id === b.owner_id)) return done()
  if (!(await allow(`track:${await clientIp()}:${id}:${event}`, 1, 30))) return done()
  await q(
    `INSERT INTO stats (business_id,day,event,n) VALUES ($1,(now() AT TIME ZONE 'America/New_York')::date,$2,1)
     ON CONFLICT (business_id,day,event) DO UPDATE SET n=stats.n+1`, [id, event])
  return done()
}
