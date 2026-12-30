import { CLAIM_STATUS, OUTREACH_STATUS } from '@/lib/util'

export function ClaimBadge({ s }: { s: string }) {
  const tone = { verified: 'badge-teal', pending: 'badge-warn', rejected: 'badge-bad' }[s] ?? ''
  return <span className={'badge ' + tone}>{CLAIM_STATUS[s]}</span>
}
export function OutreachBadge({ s }: { s: string }) {
  const tone = { interested: 'badge-teal', won: 'badge-teal', follow_up: 'badge-warn', do_not_contact: 'badge-bad' }[s] ?? ''
  return <span className={'badge ' + tone}>{OUTREACH_STATUS[s]}</span>
}
export function Options({ map, all }: { map: Record<string, string>; all: string }) {
  return <><option value="">{all}</option>{Object.entries(map).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</>
}
