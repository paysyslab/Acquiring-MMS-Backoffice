/* Synthetic sample data for Sales Representative, Manual Clearing, Transaction Monitoring and Recovery. Fictional only. */
import { MERCHANTS, TERMINALS, CITIES } from './data'

const pad = (n: number, w: number) => String(n).padStart(w, '0')
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
export const day = (i: number) => `${pad(((i * 5) % 27) + 1, 2)}-${MON[i % 6]}-2025`
const time = (i: number) => `${pad(9 + (i % 11), 2)}:${pad((i * 13) % 60, 2)}`
const mask = (i: number) => `${['4', '5', '4', '6'][i % 4]}${pad(2211 + i * 7, 5).slice(0, 5)}******${pad(1000 + i * 271, 4).slice(-4)}`

/* ---------- Sales Representative ---------- */
export type Rep = {
  id: string; date: string; name: string; empId: string; contact: string; email: string; joining: string; city: string
  status: string; active: boolean; operation: 'Add' | 'Update'; approval: 'Pending' | 'Approved' | 'Rejected'; comment?: string
}
const REP_NAMES = ['Ahmed Raza', 'Sana Tariq', 'Bilal Hussain', 'Ayesha Malik', 'Usman Farooq', 'Hira Qureshi', 'Kamran Shah', 'Nida Javed', 'Faraz Iqbal', 'Maryam Aslam', 'Hamza Butt', 'Zara Siddiqui']
export const REPS: Rep[] = REP_NAMES.map((n, i) => ({
  id: `R${i + 1}`,
  date: day(i),
  name: n,
  empId: `BAHL-${pad(10230 + i * 17, 5)}`,
  contact: `0321-${pad(4000000 + i * 2213, 7)}`,
  email: `${n.toLowerCase().replace(/[^a-z]/g, '.')}@example.pk`,
  joining: `20${pad(18 + (i % 6), 2)}-${pad((i % 12) + 1, 2)}-${pad((i % 27) + 1, 2)}`,
  city: CITIES[i % CITIES.length],
  status: i % 5 === 3 ? 'Inactive' : 'Active',
  active: i % 5 !== 3,
  operation: 'Add',
  approval: 'Approved',
}))

/* ---------- Manual Clearing ---------- */
export type ClearingTxn = { mid: string; tid: string; date: string; name: string; dba: string; amount: number; rrn: string; stan: string; acqId: string; resp: string; auth: string }
export const CLEARING_TXNS: ClearingTxn[] = Array.from({ length: 18 }).map((_, i) => {
  const t = TERMINALS[(i * 2) % TERMINALS.length]
  const m = MERCHANTS.find((x) => x.mid === t.mid)!
  return {
    mid: t.mid, tid: t.tid, date: `${day(i)} ${time(i)}`, name: m.name, dba: m.dba, amount: 900 + ((i * 3517) % 52000),
    rrn: pad(504110000 + i * 337, 12), stan: pad(220140 + i * 29, 6), acqId: `ACQ${pad(7001 + (i % 3), 5)}`, resp: i % 4 === 1 ? '91' : '00', auth: pad(610200 + i * 41, 6),
  }
})
export type ReturnedClearing = ClearingTxn & { batch: string; reference: string; comments: string }
export const RETURNED_CLEARINGS: ReturnedClearing[] = CLEARING_TXNS.slice(3, 7).map((t, i) => ({
  ...t, batch: `CLB-${pad(3301 + i, 6)}`, reference: `MCR-${pad(9001 + i * 3, 6)}`,
  comments: ['Original transaction already cleared', 'RRN mismatch with switch record', 'Amount differs from host log', 'Terminal batch not closed'][i],
}))

/* ---------- Transaction Monitoring ---------- */
export type PosTxn = {
  id: string; mid: string; tid: string; name: string; dba: string; auth: string; rrn: string; stan: string; amount: number; card: string; date: string
  state: string; channel: string; method: string; acqId: string; resp: string; respDesc: string; batch: string; settlement: string; settleDate: string
}
const STATES = ['Approved', 'Approved', 'Declined', 'Approved', 'Reversed', 'Voided', 'Approved', 'Declined']
const DESC: Record<string, [string, string]> = { Approved: ['00', 'Approved'], Declined: ['51', 'Insufficient funds'], Reversed: ['00', 'Reversal processed'], Voided: ['00', 'Void processed'] }
export const POS_TXNS: PosTxn[] = Array.from({ length: 32 }).map((_, i) => {
  const t = TERMINALS[(i * 3) % TERMINALS.length]
  const m = MERCHANTS.find((x) => x.mid === t.mid)!
  const state = STATES[i % STATES.length]
  return {
    id: `PTX${pad(7700100 + i * 61, 9)}`, mid: t.mid, tid: t.tid, name: m.name, dba: m.dba, auth: pad(330100 + i * 23, 6), rrn: pad(505220000 + i * 419, 12),
    stan: pad(118300 + i * 37, 6), amount: 650 + ((i * 2719) % 64000), card: mask(i), date: `${day(i)} ${time(i)}`, state,
    channel: i % 3 === 0 ? 'Contactless' : i % 3 === 1 ? 'Chip' : 'Magstripe', method: i % 2 ? 'Debit Card' : 'Credit Card', acqId: `ACQ${pad(7001 + (i % 3), 5)}`,
    resp: DESC[state][0], respDesc: DESC[state][1], batch: `BT${pad(4401 + Math.floor(i / 5), 6)}`,
    settlement: state === 'Approved' ? (i % 4 === 0 ? 'Unsettled' : 'Settled') : 'Not Applicable', settleDate: state === 'Approved' && i % 4 !== 0 ? day(i + 1) : '—',
  }
})
export const REJECTED_POS = POS_TXNS.filter((t) => t.state === 'Declined').concat(
  POS_TXNS.slice(0, 4).map((t, i) => ({ ...t, id: `${t.id}R`, state: 'Declined', resp: ['05', '14', '54', '61'][i], respDesc: ['Do not honour', 'Invalid card number', 'Expired card', 'Exceeds withdrawal limit'][i] })),
)

/* ---------- Recovery ---------- */
export type RecoveryMerchant = { mid: string; name: string; dba: string; city: string; iban: string; bank: string; beneficiary: string; mcc: string; email: string }
const MCC: Record<string, string> = { Restaurant: '5812', Retail: '5311', Electronics: '5732', Pharmacy: '5912', Services: '7299', Apparel: '5651', Grocery: '5411', Automotive: '5533' }
export const RECOVERY_MERCHANTS: RecoveryMerchant[] = MERCHANTS.map((m) => ({
  mid: m.mid, name: m.name, dba: m.dba, city: m.city, iban: m.iban, bank: 'Bank AL Habib Limited', beneficiary: m.name.toUpperCase(), mcc: MCC[m.nature] ?? '5999', email: m.email,
}))

export type Recovery = {
  id: string; mid: string; name: string; dba: string; bank: string; beneficiary: string; iban: string; amount: number; settled: number; reason: string; comment: string
  requester: string; created: string; updated: string; recoveryDate: string; status: 'Pending' | 'Awaiting Approval' | 'Completed'; operation: string; reference: string; proposed?: number; checkerComment?: string
}
export const REASONS = ['Chargeback', 'Excess Settlement', 'MDR Adjustment', 'Duplicate Settlement', 'Other']
export const RECOVERIES: Recovery[] = RECOVERY_MERCHANTS.slice(2, 8).map((m, i) => ({
  id: `RCV-${pad(5101 + i, 6)}`, mid: m.mid, name: m.name, dba: m.dba, bank: m.bank, beneficiary: m.beneficiary, iban: m.iban,
  amount: 2500 + i * 1375, settled: i < 3 ? 2500 + i * 1375 : 0, reason: REASONS[i % 4], comment: 'Excess settlement adjustment',
  requester: 'test.maker', created: day(i), updated: day(i + 1), recoveryDate: i < 3 ? day(i + 2) : '—',
  status: i < 3 ? 'Completed' : 'Pending', operation: 'Initiated', reference: `REF-${pad(88010 + i * 7, 6)}`,
}))

export type AuditRow = { date: string; batch: string; recoveryId: string; mid: string; thirdParty: string; rrn: string; msgId: string; total: number; pending: number; status: string; reference: string }
export const AUDIT: AuditRow[] = RECOVERIES.filter((r) => r.status === 'Completed').map((r, i) => ({
  date: r.recoveryDate, batch: `RB-${pad(2201 + i, 6)}`, recoveryId: r.id, mid: r.mid, thirdParty: `TP${pad(710001 + i * 9, 8)}`, rrn: pad(506330000 + i * 211, 12),
  msgId: `MSG${pad(91001 + i * 13, 10)}`, total: r.settled, pending: 0, status: 'Recovered', reference: r.reference,
}))
