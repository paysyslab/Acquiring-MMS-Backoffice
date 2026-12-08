/* Synthetic records for merchant administration screens (AML, SoftPOS, portal access). Fictional only. */
import { MERCHANTS } from './data'

const pad = (n: number, w: number) => String(n).padStart(w, '0')
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
const day = (i: number) => `${pad(((i * 7) % 27) + 1, 2)}-${MON[i % 6]}-2025`

export type AmlRecord = {
  id: string; mid: string; name: string; dba: string; cnic: string; screenedOn: string; list: string; score: number
  result: 'Clear' | 'Potential Match' | 'True Match'; caseStatus: 'Closed' | 'Open' | 'Escalated'; reviewer: string; matchedName: string; remarks: string
}
const LISTS = ['UN Consolidated', 'NACTA Proscribed', 'Internal Watchlist', 'OFAC SDN']
export const AML_RECORDS: AmlRecord[] = MERCHANTS.map((m, i) => {
  const result = i % 7 === 3 ? 'True Match' : i % 4 === 1 ? 'Potential Match' : 'Clear'
  return {
    id: `AML-${pad(70100 + i * 13, 6)}`, mid: m.mid, name: m.name, dba: m.dba, cnic: m.cnic, screenedOn: day(i), list: LISTS[i % LISTS.length],
    score: result === 'Clear' ? 10 + (i % 20) : result === 'Potential Match' ? 62 + (i % 15) : 91 + (i % 8), result,
    caseStatus: result === 'Clear' ? 'Closed' : result === 'True Match' ? 'Escalated' : i % 2 ? 'Open' : 'Closed',
    reviewer: result === 'Clear' ? 'Auto-screening' : 'compliance.officer', matchedName: result === 'Clear' ? '—' : `${m.name.split(' ')[0]} ${['Traders', 'Enterprises', 'Holdings'][i % 3]}`,
    remarks: result === 'Clear' ? 'No match above threshold' : result === 'True Match' ? 'Escalated to Compliance — account on hold' : 'Name similarity; identity documents compared',
  }
})

export type SoftposRow = { mid: string; name: string; dba: string; mobile: string; deviceId: string; app: string; lastTxn: string; inactiveDays: number; status: 'Inactive' | 'Reactivated' | 'Reminder Sent' }
export const SOFTPOS_INACTIVE: SoftposRow[] = MERCHANTS.filter((_, i) => i % 3 === 1).map((m, i) => ({
  mid: m.mid, name: m.name, dba: m.dba, mobile: m.mobile, deviceId: `SP-${pad(410020 + i * 37, 8)}`, app: `BAHL SoftPOS ${i % 2 ? '2.4.1' : '2.3.9'}`,
  lastTxn: day(i + 1), inactiveDays: 31 + i * 9, status: 'Inactive',
}))

export type PortalState = { portal: 'Enabled' | 'Disabled'; locked: boolean; linked: boolean; twofaResetOn?: string; log: { on: string; by: string; action: string; reason: string }[] }
export const defaultPortal = (i: number): PortalState => ({ portal: i % 6 === 5 ? 'Disabled' : 'Enabled', locked: i % 8 === 6, linked: true, log: [] })
