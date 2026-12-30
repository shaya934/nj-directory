import 'server-only'
import { tx, type Query } from './db'

/** Hands a listing to the claimant. The row lock means only one claim can ever win. */
export async function approveClaim(claimId: number, how: string, adminId: number | null = null): Promise<string | null> {
  return tx(async (q: Query) => {
    const [c] = await q(`SELECT * FROM claims WHERE id=$1`, [claimId])
    if (!c) return 'That claim no longer exists.'
    const [b] = await q(`SELECT * FROM businesses WHERE id=$1 FOR UPDATE`, [c.business_id])
    if (b.claim_status === 'verified') return 'This listing already has a verified owner.'
    await q(`UPDATE claims SET status='approved', code=NULL, decided_at=now() WHERE id=$1`, [c.id])
    await q(`UPDATE claims SET status='rejected', code=NULL, decided_at=now() WHERE business_id=$1 AND id<>$2 AND status='pending'`, [b.id, c.id])
    await q(`UPDATE businesses SET owner_id=$2, claim_status='verified', updated_at=now() WHERE id=$1`, [b.id, c.user_id])
    await q(`INSERT INTO activities (business_id,user_id,type,body) VALUES ($1,$2,'system',$3)`, [b.id, adminId ?? c.user_id, `Ownership verified (${how}).`])
    return null
  })
}

export async function rejectClaim(claimId: number, adminId: number): Promise<string | null> {
  return tx(async (q: Query) => {
    const [c] = await q(`SELECT * FROM claims WHERE id=$1`, [claimId])
    if (!c || c.status !== 'pending') return 'That claim has already been decided.'
    const [b] = await q(`SELECT * FROM businesses WHERE id=$1 FOR UPDATE`, [c.business_id])
    await q(`UPDATE claims SET status='rejected', code=NULL, decided_at=now() WHERE id=$1`, [c.id])
    const [other] = await q(`SELECT 1 FROM claims WHERE business_id=$1 AND status='pending'`, [b.id])
    if (b.claim_status !== 'verified') await q(`UPDATE businesses SET claim_status=$2 WHERE id=$1`, [b.id, other ? 'pending' : 'rejected'])
    await q(`INSERT INTO activities (business_id,user_id,type,body) VALUES ($1,$2,'system','Ownership claim rejected.')`, [b.id, adminId])
    return null
  })
}
