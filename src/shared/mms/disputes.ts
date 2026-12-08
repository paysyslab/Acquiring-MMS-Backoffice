/**
 * POS Dispute Management workflow (provisional — stages, reason codes and rules are not confirmed against the source system).
 * Inquiry → Retrieval → Dispute (Checker approval) → Refund (Checker approval) or Resolved; a returned dispute can be resubmitted.
 */
import { getValue, setValue, usePersistent } from './store'
import { VOIDABLE } from './data'
import { CHECKER_USER, ADMIN_USER, nowStamp, type Result } from './workflow'

export type PosTxn = (typeof VOIDABLE)[number]
export const POS_TXNS: PosTxn[] = VOIDABLE
export type Stage = 'Inquiry' | 'Retrieval' | 'Disputed' | 'Returned' | 'Refunded' | 'Resolved'
export type DisputeCase = {
  id: string; txn: PosTxn; stage: Stage; pending?: 'Dispute' | 'Refund'
  reason: string; disputeAmount?: number; refundAmount?: number; checkerComment?: string
  opened: string; updated: string; history: { on: string; by: string; action: string; comment: string }[]
}
export const REASON_CODES = ['Goods or services not received', 'Duplicate processing', 'Incorrect amount', 'Cancelled transaction', 'Card holder does not recognise', 'Fraud — card not present']

const K = 'pos-disputes'
const seed = (): DisputeCase[] => [
  { id: 'DSP-40011', txn: VOIDABLE[6], stage: 'Inquiry', reason: 'Card holder does not recognise', opened: '02-Jun-2025 10:12', updated: '02-Jun-2025 10:12', history: [{ on: '02-Jun-2025 10:12', by: ADMIN_USER, action: 'Inquiry raised', comment: 'Issuer inquiry received' }] },
  { id: 'DSP-40012', txn: VOIDABLE[7], stage: 'Retrieval', reason: 'Incorrect amount', opened: '28-May-2025 15:40', updated: '30-May-2025 09:05', history: [{ on: '30-May-2025 09:05', by: ADMIN_USER, action: 'Retrieval requested', comment: 'Charge slip requested from merchant' }, { on: '28-May-2025 15:40', by: ADMIN_USER, action: 'Inquiry raised', comment: 'Customer claims PKR 1,200 overcharge' }] },
  { id: 'DSP-40013', txn: VOIDABLE[8], stage: 'Disputed', reason: 'Duplicate processing', disputeAmount: VOIDABLE[8].amount, opened: '20-May-2025 11:00', updated: '24-May-2025 16:20', history: [{ on: '24-May-2025 16:20', by: CHECKER_USER, action: 'Dispute approved', comment: 'Duplicate confirmed in switch logs' }] },
  { id: 'DSP-40014', txn: VOIDABLE[9], stage: 'Resolved', reason: 'Goods or services not received', opened: '10-May-2025 12:30', updated: '15-May-2025 10:00', history: [{ on: '15-May-2025 10:00', by: ADMIN_USER, action: 'Resolved', comment: 'Merchant provided delivery proof' }] },
]
export const useDisputes = () => usePersistent<DisputeCase[]>(K, seed)
const all = () => getValue<DisputeCase[]>(K, seed)
const fail = (message: string): Result => ({ ok: false, message })
const log = (by: string, action: string, comment: string) => ({ on: nowStamp(), by, action, comment })
const patch = (id: string, fn: (c: DisputeCase) => DisputeCase) => setValue<DisputeCase[]>(K, seed, (l) => l.map((c) => (c.id === id ? fn(c) : c)))
const open = (c: DisputeCase) => c.stage !== 'Resolved' && c.stage !== 'Refunded'
const get = (id: string) => all().find((c) => c.id === id)

export function openCaseFor(rrn: string) { return all().find((c) => c.txn.rrn === rrn && open(c)) }

export function raiseInquiry(rrn: string, reason: string, comment: string): Result {
  const txn = POS_TXNS.find((t) => t.rrn === rrn)
  if (!txn) return fail('Transaction not found.')
  if (!reason) return fail('Select a reason code.')
  const existing = openCaseFor(rrn)
  if (existing) return fail(`Case ${existing.id} is already open for RRN ${rrn}.`)
  const id = `DSP-${40100 + all().length + Math.floor(Math.random() * 800)}`
  setValue<DisputeCase[]>(K, seed, (l) => [{ id, txn, stage: 'Inquiry', reason, opened: nowStamp(), updated: nowStamp(), history: [log(ADMIN_USER, 'Inquiry raised', comment.trim())] }, ...l])
  return { ok: true, message: `Inquiry ${id} raised for RRN ${rrn}. See Inquiries.` }
}

export function requestRetrieval(id: string, comment: string): Result {
  const c = get(id)
  if (!c || c.stage !== 'Inquiry') return fail('Only inquiries can move to retrieval.')
  patch(id, (x) => ({ ...x, stage: 'Retrieval', updated: nowStamp(), history: [log(ADMIN_USER, 'Retrieval requested', comment.trim()), ...x.history] }))
  return { ok: true, message: `${id} moved to Retrievals.` }
}

export function raiseDispute(id: string, amount: number, reason: string, comment: string): Result {
  const c = get(id)
  if (!c || (c.stage !== 'Retrieval' && c.stage !== 'Returned')) return fail('A dispute can be raised from a retrieval or a returned case.')
  if (c.pending) return fail(`${id} is already awaiting Checker approval.`)
  if (!(amount > 0) || amount > c.txn.amount) return fail(`Dispute amount must be between 1 and ${c.txn.amount.toLocaleString('en-PK')}.`)
  if (!comment.trim()) return fail('Comments are required to raise a dispute.')
  patch(id, (x) => ({ ...x, stage: 'Retrieval', pending: 'Dispute', reason: reason || x.reason, disputeAmount: amount, updated: nowStamp(), history: [log(ADMIN_USER, x.stage === 'Returned' ? 'Dispute resubmitted' : 'Dispute raised', comment.trim()), ...x.history] }))
  return { ok: true, message: `Dispute for ${id} sent to Dispute Checker Pending.` }
}

export function proposeRefund(id: string, amount: number, comment: string): Result {
  const c = get(id)
  if (!c || c.stage !== 'Disputed') return fail('Only disputed cases can be refunded.')
  if (c.pending) return fail(`${id} is already awaiting Checker approval.`)
  const max = c.disputeAmount ?? c.txn.amount
  if (!(amount > 0) || amount > max) return fail(`Refund amount must be between 1 and ${max.toLocaleString('en-PK')}.`)
  if (!comment.trim()) return fail('Comments are required to propose a refund.')
  patch(id, (x) => ({ ...x, pending: 'Refund', refundAmount: amount, updated: nowStamp(), history: [log(ADMIN_USER, 'Refund proposed', comment.trim()), ...x.history] }))
  return { ok: true, message: `Refund for ${id} sent to Dispute Checker Pending.` }
}

export function resolveCase(id: string, comment: string): Result {
  const c = get(id)
  if (!c || !open(c)) return fail('This case is already closed.')
  if (c.pending) return fail(`${id} is awaiting Checker approval and cannot be resolved now.`)
  if (!comment.trim()) return fail('A resolution comment is required.')
  patch(id, (x) => ({ ...x, stage: 'Resolved', updated: nowStamp(), history: [log(ADMIN_USER, 'Resolved', comment.trim()), ...x.history] }))
  return { ok: true, message: `${id} resolved.` }
}

export function decideDispute(id: string, decision: 'Approve' | 'Return', comment: string): Result {
  const c = get(id)
  if (!c || !c.pending) return fail(`${id} is not awaiting approval.`)
  if (decision === 'Return' && !comment.trim()) return fail('Comments are required to return a request.')
  const what = c.pending
  patch(id, (x) => {
    const entry = log(CHECKER_USER, `${what} ${decision === 'Approve' ? 'approved' : 'returned'}`, comment.trim())
    if (what === 'Dispute') return { ...x, pending: undefined, stage: decision === 'Approve' ? 'Disputed' : 'Returned', checkerComment: comment.trim() || undefined, updated: nowStamp(), history: [entry, ...x.history] }
    return { ...x, pending: undefined, stage: decision === 'Approve' ? 'Refunded' : 'Disputed', refundAmount: decision === 'Approve' ? x.refundAmount : undefined, checkerComment: comment.trim() || undefined, updated: nowStamp(), history: [entry, ...x.history] }
  })
  return { ok: true, message: `${what} for ${id} ${decision === 'Approve' ? 'approved' : 'returned to Admin'}.` }
}
