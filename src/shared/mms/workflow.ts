/**
 * Maker → Checker workflow for the demo. Every queue both roles touch lives here,
 * with one seed per key so it does not matter which role opens a screen first.
 * All data is synthetic; nothing calls a banking API or moves money.
 */
import { getValue, setValue, usePersistent } from './store'
import type { MerchantDoc } from './docTypes'
import { acquirersLabel, missingDocsFor, migrateForm, type LegacyPending, type ProductCode } from './onboarding'
import {
  MERCHANTS, RETURNED, APP_PENDING, APP_RETURNED, UPLOADED_FILES, TERMINALS, SOUNDBOXES, MDR_PROFILES, CAMPAIGNS,
  REFUND_TXNS, P2M_REJECTED,
  type Merchant, type ReturnedMerchant, type TerminalRow, type Soundbox, type MdrProfile, type Campaign, type P2M,
} from './data'

export const CHECKER_USER = 'test.checker'
export const MAKER_USER = 'test.maker'
export const ADMIN_USER = 'test.admin'

/* ---------- dates ---------- */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const p2 = (n: number) => String(n).padStart(2, '0')
export function today() { const d = new Date(); return `${p2(d.getDate())}-${MON[d.getMonth()]}-${d.getFullYear()}` }
export function nowStamp() { const d = new Date(); return `${today()} ${p2(d.getHours())}:${p2(d.getMinutes())}` }
const rid = (prefix: string) => `${prefix}-${Math.floor(100000 + Math.random() * 899999)}`

export type Decision = 'Approve' | 'Return' | 'Reject'
export type Result = { ok: boolean; message: string }
const fail = (message: string): Result => ({ ok: false, message })
const needsComment = (d: Decision | 'No', comment: string) => d !== 'Approve' && !comment.trim()

/* =====================================================================
   Merchants (portal + app) — Checker Pending / Checker Returned / Pay Pending
   ===================================================================== */

/** Same shape as the Maker's Add Merchant form. */
export type MerchantForm = {
  parent: string; scheme: string; merchantName: string; dba: string; nature: string; merchantType: string; ntnFlag: boolean; ntn: string
  cnic: string; cnicExpiry: string; ntnExpiry: string; contact: string; email: string; signatory: string; limitType: string
  payee: string; branch: string; iban: string; virtualIban: boolean; accountTitle: string
  revenue: string; city: string; settlement: string; midType: string; midValue: string; address: string; aliasType: string; legalEntity: string; status: string
  /** Extended onboarding fields (provisional — not confirmed against the source system). */
  existingCustomer?: boolean; cif?: string; registrationNo?: string; outlets?: string
  perTxnLimit?: string; dailyLimit?: string; monthlyLimit?: string; settlementAccount?: string
  docs?: MerchantDoc[]
  /** Nature Of Business as an SIC code (string, leading zeros kept) and its description. `nature` holds the display text; `legacyNature` keeps a pre-SIC description once one is replaced. */
  sicCode?: string; sicDescription?: string; legacyNature?: string
  /** Scheme-based onboarding: the acquiring schemes chosen (exact labels), the product code they resolve to, and the scheme-specific attribute values. */
  schemes?: string[]; productCode?: ProductCode; attrs?: Record<string, string>
  /** Migration of pre-scheme records: the original scheme string, and acceptance it implied without naming a scheme. */
  legacyScheme?: string; legacyPending?: LegacyPending
}

export type ReqStatus = 'Maker Pending' | 'Pending' | 'Approved' | 'Returned' | 'Rejected'
export type MerchantRequest = {
  id: string; mid: string; date: string; operation: 'Add' | 'Update' | 'Resubmit'
  source: 'portal' | 'app'; appRef?: string; channel?: string
  /** Which Checker queue it sits in: new submissions, or resubmissions after a return. */
  queue: 'pending' | 'returned'
  status: ReqStatus
  form: MerchantForm; risk: string[]; makerComment: string
  checkerComment?: string; decidedOn?: string; decidedBy?: string
  pay?: 'Pay Pending' | 'Pay Active'
  /** An edit of an existing merchant: the live record only changes when the Checker approves. */
  update?: boolean
}

export function formFromMerchant(m: Partial<Merchant>, i = 0): MerchantForm {
  return {
    parent: '', scheme: m.scheme ?? 'POS', merchantName: m.name ?? '', dba: m.dba ?? '', nature: m.nature ?? 'Retail', merchantType: m.type ?? 'SME',
    ntnFlag: !!m.ntn, ntn: m.ntn ?? '', cnic: m.cnic ?? '', cnicExpiry: i % 5 === 2 ? '2024-12-31' : '2029-08-14', ntnExpiry: '', contact: m.mobile ?? '', email: m.email ?? '',
    signatory: ['Ahmed Raza', 'Sana Tariq', 'Bilal Hussain', 'Ayesha Malik', 'Usman Farooq'][i % 5], limitType: m.limitType ?? 'Micro',
    payee: m.payee ?? m.name ?? '', branch: m.branch ?? '', iban: m.iban ?? '', virtualIban: false, accountTitle: (m.name ?? '').toUpperCase(),
    revenue: m.monthlyRevenue ?? String(650000 + (i % 7) * 175000), city: m.city ?? '', settlement: 'T+1', midType: 'System Generated', midValue: '',
    address: `Shop ${10 + i}, Main Boulevard, ${m.city ?? ''}`, aliasType: 'Mobile Number', // Seed records predate a stored legal entity; the synthetic value is derived once here for demo data only.
    legalEntity: m.legalEntity ?? (m.type === 'Corporate' ? 'Private Limited' : 'Sole Proprietor'), status: 'Active',
    ...(m.registrationNo ? { registrationNo: m.registrationNo } : {}),
    ...(m.sicCode ? { sicCode: m.sicCode, sicDescription: m.sicDescription } : {}),
    ...(m.schemes ? { schemes: m.schemes, productCode: m.productCode, attrs: m.attrs, legacyPending: m.legacyPending } : {}),
  }
}

export function riskFor(f: MerchantForm): string[] {
  const r: string[] = []
  const iso = new Date().toISOString().slice(0, 10)
  if (f.cnicExpiry && f.cnicExpiry < iso) r.push('CNIC expiry date is in the past — valid document required.')
  if (f.ntnFlag && !f.ntn.trim()) r.push('NTN flag is Yes but NTN number is missing.')
  if (Number(f.revenue) > 5000000) r.push('Expected monthly revenue above PKR 5,000,000 — enhanced due diligence required.')
  if (f.docs && missingDocsFor(f).length) r.push(`Mandatory documents missing: ${missingDocsFor(f).join(', ')}.`)
  if (f.accountTitle && f.merchantName && !f.accountTitle.toUpperCase().includes(f.merchantName.toUpperCase().split(' ')[0])) r.push('Account title does not appear to match the merchant name.')
  return r
}

const NEW_MERCHANTS: Merchant[] = [
  ['Hunza Dry Fruits', 'Islamabad'], ['Clifton Tailors', 'Karachi'], ['Swat Honey House', 'Peshawar'], ['Thar Solar Traders', 'Karachi'], ['Ravi Paper Mart', 'Lahore'],
].map(([dba, city], i) => ({
  mid: '', dba, name: `${dba} (Pvt) Ltd`, cnic: `42101-${String(3300100 + i * 7717).padStart(7, '0')}-${i + 2}`, ntn: i % 2 ? '' : `${5200300 + i * 91}-${i}`,
  iban: `PK00BAHL${String(1009000000 + i * 3456789).padStart(16, '0')}`, branch: String(1021 + i * 3).padStart(4, '0'),
  email: `${dba.toLowerCase().replace(/[^a-z]/g, '').slice(0, 10)}@example.pk`, mobile: `0333-${String(5100000 + i * 4321).padStart(7, '0')}`,
  city, nature: ['Grocery', 'Apparel', 'Grocery', 'Electronics', 'Retail'][i], type: i % 2 ? 'Individual' : 'SME', status: 'Pending Approval', created: '', terminals: 0, scheme: i % 2 ? 'QR' : 'QR + POS',
}))

function seedMerchantRequests(): MerchantRequest[] {
  const out: MerchantRequest[] = []
  NEW_MERCHANTS.forEach((m, i) => {
    const form = formFromMerchant(m, i)
    if (i === 1) form.revenue = '6200000'
    const id = `MRQ-${410200 + i * 37}`
    out.push({ id, mid: `Pending (${id})`, date: `${p2(3 + i * 4)}-May-2025`, operation: 'Add', source: 'portal', queue: 'pending', status: 'Pending', form, risk: riskFor(form), makerComment: 'New merchant onboarding — documents attached' })
  })
  MERCHANTS.slice(16, 20).forEach((m, i) => {
    const form = formFromMerchant(m, i + 16)
    out.push({ id: `MRQ-${409100 + i * 53}`, mid: m.mid, date: `${p2(6 + i * 5)}-Apr-2025`, operation: 'Update', update: true, source: 'portal', queue: 'pending', status: 'Pending', form, risk: riskFor(form), makerComment: ['IBAN and branch code updated', 'Business address changed', 'Contact number updated', 'Scheme changed to QR + POS'][i] })
  })
  MERCHANTS.slice(9, 12).forEach((m, i) => {
    const form = formFromMerchant(m, i + 9)
    out.push({ id: `MRQ-${408500 + i * 41}`, mid: m.mid, date: `${p2(12 + i * 3)}-May-2025`, operation: 'Resubmit', source: 'portal', queue: 'returned', status: 'Pending', form, risk: riskFor(form), makerComment: 'Corrected as per checker comments and resubmitted', checkerComment: ['IBAN title did not match legal name', 'Business address incomplete', 'Proprietor CNIC copy unclear'][i] })
  })
  MERCHANTS.slice(0, 3).forEach((m, i) => {
    out.push({ id: `MRQ-${407000 + i * 19}`, mid: m.mid, date: `${p2(20 + i)}-Mar-2025`, operation: 'Add', source: 'portal', queue: 'pending', status: 'Approved', form: formFromMerchant(m, i), risk: [], makerComment: 'New merchant onboarding', checkerComment: 'Verified', decidedBy: CHECKER_USER, decidedOn: `${p2(22 + i)}-Mar-2025`, pay: 'Pay Pending' })
  })
  APP_PENDING.forEach((a, i) => {
    const form = formFromMerchant(a, i + 12)
    out.push({ id: `MRQ-${406000 + i * 23}`, mid: a.mid, date: a.submitted, operation: 'Add', source: 'app', appRef: a.appRef, channel: a.channel, queue: 'pending', status: i < 4 ? 'Maker Pending' : 'Pending', form, risk: riskFor(form), makerComment: i < 4 ? '' : 'Application verified by maker' })
  })
  APP_RETURNED.forEach((a, i) => {
    const form = formFromMerchant(a, i + 4)
    out.push({ id: `MRQ-${405000 + i * 29}`, mid: a.mid, date: a.submitted, operation: i < 2 ? 'Add' : 'Resubmit', source: 'app', appRef: a.appRef, channel: a.channel, queue: 'returned', status: i < 2 ? 'Returned' : 'Pending', form, risk: riskFor(form), makerComment: i < 2 ? '' : 'Documents re-uploaded by merchant', checkerComment: a.comments, decidedBy: i < 2 ? CHECKER_USER : undefined })
  })
  return out
}

const K_REQ = 'merchant-requests'
const K_MERCHANTS = 'merchants'
const K_RETURNED = 'returned-merchants'
export type ReturnedRow = ReturnedMerchant & { reqId?: string; update?: boolean }

export const useMerchantRequests = () => usePersistent<MerchantRequest[]>(K_REQ, seedMerchantRequests)
export const useMerchants = () => usePersistent<Merchant[]>(K_MERCHANTS, MERCHANTS)
export const useReturnedMerchants = () => usePersistent<ReturnedRow[]>(K_RETURNED, RETURNED)

const setReqs = (fn: (l: MerchantRequest[]) => MerchantRequest[]) => setValue<MerchantRequest[]>(K_REQ, seedMerchantRequests, fn)
const setMerchants = (fn: (l: Merchant[]) => Merchant[]) => setValue<Merchant[]>(K_MERCHANTS, MERCHANTS, fn)
const setReturned = (fn: (l: ReturnedRow[]) => ReturnedRow[]) => setValue<ReturnedRow[]>(K_RETURNED, RETURNED, fn)

function merchantFromForm(form: MerchantForm, mid: string, status: string): Merchant {
  const f = migrateForm(form)
  return {
    mid, dba: f.dba, name: f.merchantName, cnic: f.cnic, ntn: f.ntn, iban: f.iban.toUpperCase(), branch: f.branch, email: f.email, mobile: f.contact,
    city: f.city, nature: f.nature, type: f.merchantType, legalEntity: f.legalEntity, registrationNo: f.registrationNo || undefined, sicCode: f.sicCode || undefined, sicDescription: f.sicDescription || undefined, status, created: today(), terminals: 0, payee: f.payee, payeeAddress: f.address, monthlyRevenue: f.revenue, limitType: f.limitType,
    // A legacy request approved without a new selection keeps its original scheme string.
    scheme: form.schemes ? acquirersLabel(f) : form.scheme,
    ...(form.schemes ? { schemes: f.schemes, productCode: f.productCode, attrs: f.attrs, legacyPending: f.legacyPending } : {}),
  }
}
function upsertMerchant(m: Merchant, oldMid?: string) {
  setMerchants((list) => {
    const at = list.findIndex((x) => x.mid === (oldMid ?? m.mid))
    if (at < 0) return [m, ...list]
    const next = list.slice()
    next[at] = { ...list[at], ...m, created: list[at].created, terminals: list[at].terminals }
    return next
  })
}
const setMerchantStatus = (mid: string, status: string) => setMerchants((l) => l.map((m) => (m.mid === mid ? { ...m, status } : m)))

/** Maker: Add Merchant submit → Checker Pending. */
export function submitMerchant(form: MerchantForm): string {
  const id = rid('MRQ')
  const mid = form.midType === 'Manual' && form.midValue ? form.midValue : `Pending (${id})`
  setReqs((l) => [{ id, mid, date: today(), operation: 'Add', source: 'portal', queue: 'pending', status: 'Pending', form, risk: riskFor(form), makerComment: 'Submitted from Add Merchant' }, ...l])
  upsertMerchant(merchantFromForm(form, mid, 'Pending Approval'))
  return id
}

/** Maker: View Merchants → Edit Merchant → update request to Checker Pending. The live record is unchanged until approval. */
export function submitMerchantUpdate(mid: string, form: MerchantForm, comment = ''): Result & { id?: string } {
  const m = getValue<Merchant[]>(K_MERCHANTS, MERCHANTS).find((x) => x.mid === mid)
  if (!m) return fail('Merchant not found.')
  if (pendingEditFor(mid)) return fail(`An edit request for MID ${mid} is already awaiting Checker approval.`)
  const id = rid('MRQ')
  setReqs((l) => [{ id, mid, date: today(), operation: 'Update', update: true, source: 'portal', queue: 'pending', status: 'Pending', form: { ...form, midType: 'Manual', midValue: mid }, risk: riskFor(form), makerComment: comment || 'Merchant details updated' }, ...l])
  return { ok: true, message: `Edit request ${id} for MID ${mid} sent to Checker Pending.`, id }
}

/** The open edit (update) request for a merchant, if any — pending with the Checker or returned to the Maker. */
export function pendingEditFor(mid: string): MerchantRequest | undefined {
  return getValue<MerchantRequest[]>(K_REQ, seedMerchantRequests).find((r) => r.mid === mid && r.source === 'portal' && r.status === 'Pending')
}

/** Maker: Returned Merchants → Resubmit → Checker Returned. */
export function resubmitMerchant(row: ReturnedRow, form: MerchantForm, reason = 'Corrected as per checker comments and resubmitted'): string {
  const existing = row.reqId ? getValue<MerchantRequest[]>(K_REQ, seedMerchantRequests).find((r) => r.id === row.reqId) : undefined
  const id = existing?.id ?? rid('MRQ')
  const update = !!(row.update || existing?.update)
  const req: MerchantRequest = {
    id, mid: row.mid, date: today(), operation: 'Resubmit', update, source: 'portal', queue: 'returned', status: 'Pending', form, risk: riskFor(form),
    makerComment: reason, checkerComment: row.comments,
  }
  setReqs((l) => (existing ? l.map((r) => (r.id === id ? req : r)) : [req, ...l]))
  setReturned((l) => l.filter((r) => r.mid !== row.mid))
  if (!update) upsertMerchant(merchantFromForm(form, row.mid, 'Pending Approval'))
  return id
}

/** Maker bulk review: approve forwards to Checker; reject closes the returned request. */
export function bulkReviewReturnedMerchants(mids: string[], action: 'Approve' | 'Reject', reason: string): Result {
  if (!reason.trim()) return fail('Reason is required.')
  if (!mids.length) return fail('No pending merchants are available.')
  const rows = getValue<ReturnedRow[]>(K_RETURNED, RETURNED).filter(r => mids.includes(r.mid) && r.status === 'Returned')
  if (!rows.length) return fail('No eligible returned merchants remain.')
  const reqs = getValue<MerchantRequest[]>(K_REQ, seedMerchantRequests)
  for (const row of rows) {
    const request = row.reqId ? reqs.find(r => r.id === row.reqId) : undefined
    if (action === 'Approve') {
      resubmitMerchant(row, request?.form ?? formFromMerchant(row), reason.trim())
    } else {
      const id = request?.id ?? rid('MRQ')
      const closed: MerchantRequest = { id, mid: row.mid, date: today(), operation: request?.operation ?? 'Resubmit', update: row.update ?? request?.update, source: 'portal', queue: 'returned', status: 'Rejected', form: request?.form ?? formFromMerchant(row), risk: row.risk, makerComment: reason.trim(), checkerComment: row.comments }
      setReqs(l => request ? l.map(r => r.id === id ? closed : r) : [closed, ...l])
      setReturned(l => l.filter(r => r.mid !== row.mid))
      if (!closed.update) setMerchantStatus(row.mid, 'Rejected')
    }
  }
  return { ok: true, message: action === 'Approve' ? `${rows.length} merchant(s) submitted to Checker Returned.` : `${rows.length} returned merchant request(s) rejected.` }
}

/** Maker: edit an app merchant application that is still with the Maker (Maker Pending or Returned). */
export function updateAppForm(id: string, form: MerchantForm): Result {
  const r = getValue<MerchantRequest[]>(K_REQ, seedMerchantRequests).find((x) => x.id === id)
  if (!r || r.source !== 'app') return fail('Application not found.')
  if (r.status !== 'Maker Pending' && r.status !== 'Returned') return fail('This application cannot be edited while it is with the Checker or after it is closed.')
  setReqs((l) => l.map((x) => (x.id === id ? { ...x, form, risk: riskFor(form) } : x)))
  return { ok: true, message: `${r.appRef} details saved.` }
}

/** Maker: App Merchants → Maker Pending → Submit to Checker. */
export function forwardApp(id: string, comment: string): Result {
  const r = getValue<MerchantRequest[]>(K_REQ, seedMerchantRequests).find((x) => x.id === id)
  if (!r || r.status !== 'Maker Pending') return fail('This application was already submitted.')
  setReqs((l) => l.map((x) => (x.id === id ? { ...x, status: 'Pending', queue: 'pending', makerComment: comment || 'Application verified by maker', date: today() } : x)))
  return { ok: true, message: `${r.appRef} submitted to Checker App Pending.` }
}

/** Maker: App Merchants → Maker Returned Pending → Resubmit → Checker Returned App Merchants. */
export function resubmitApp(id: string, comment: string): Result {
  const r = getValue<MerchantRequest[]>(K_REQ, seedMerchantRequests).find((x) => x.id === id)
  if (!r || r.status !== 'Returned') return fail('Only returned applications can be resubmitted.')
  setReqs((l) => l.map((x) => (x.id === id ? { ...x, status: 'Pending', queue: 'returned', operation: 'Resubmit', makerComment: comment || 'Resubmitted after correction', date: today() } : x)))
  return { ok: true, message: `${r.appRef} resubmitted to Checker (Returned App Merchants).` }
}

/** Checker decision on one merchant request. Guards duplicates and requires comments for return/reject. */
export function decideMerchant(id: string, decision: Decision, comment: string): Result {
  const r = getValue<MerchantRequest[]>(K_REQ, seedMerchantRequests).find((x) => x.id === id)
  if (!r) return fail('Request not found.')
  if (r.status !== 'Pending') return fail(`${id} was already ${r.status.toLowerCase()} — no action taken.`)
  if (needsComment(decision, comment)) return fail('Comments are required to return or reject a request.')
  const status: ReqStatus = decision === 'Approve' ? 'Approved' : decision === 'Return' ? 'Returned' : 'Rejected'
  let mid = r.mid
  if (decision === 'Approve' && mid.startsWith('Pending')) mid = `10${Math.floor(10000000 + Math.random() * 89999999)}`
  setReqs((l) => l.map((x) => (x.id === id ? { ...x, mid, status, checkerComment: comment.trim() || 'Approved', decidedBy: CHECKER_USER, decidedOn: today(), pay: decision === 'Approve' && x.source === 'portal' && !x.update ? 'Pay Pending' : x.pay } : x)))
  if (decision === 'Approve') upsertMerchant(merchantFromForm(r.form, mid, r.update ? (r.form.status || 'Active') : 'Active'), r.mid)
  else {
    // An edit that is returned or rejected leaves the live merchant record untouched.
    if (!r.update) setMerchantStatus(r.mid, status)
    if (r.source === 'portal') {
      setReturned((l) => [{
        ...merchantFromForm(r.form, r.mid, status), returnedBy: CHECKER_USER, returnedOn: today(), comments: comment.trim(),
        risk: r.risk.length ? r.risk : [comment.trim()], reqId: r.id, update: r.update,
      }, ...l.filter((x) => x.mid !== r.mid)])
    }
  }
  const verb = decision === 'Approve' ? 'approved' : decision === 'Return' ? 'returned to Maker' : 'rejected'
  return { ok: true, message: `${r.form.dba || r.id} ${verb}.${decision === 'Approve' ? ` MID ${mid}.` : ''}` }
}

/** Bulk decision: applies to selected rows that are still pending and carry no risk flags. */
export function decideMerchants(ids: string[], decision: Decision, comment: string): Result {
  if (!ids.length) return fail('Select at least one record.')
  if (needsComment(decision, comment)) return fail('Reason is required to return or reject.')
  const all = getValue<MerchantRequest[]>(K_REQ, seedMerchantRequests)
  const eligible = all.filter((r) => ids.includes(r.id) && r.status === 'Pending' && r.risk.length === 0)
  const skipped = ids.length - eligible.length
  if (!eligible.length) return fail('None of the selected records are eligible — risk-flagged records must be reviewed individually.')
  eligible.forEach((r) => decideMerchant(r.id, decision, comment))
  const verb = decision === 'Approve' ? 'approved' : decision === 'Return' ? 'returned' : 'rejected'
  return { ok: true, message: `${eligible.length} record(s) ${verb}.${skipped ? ` ${skipped} skipped (risk-flagged or already processed).` : ''}` }
}

export function activatePay(id: string): Result {
  const r = getValue<MerchantRequest[]>(K_REQ, seedMerchantRequests).find((x) => x.id === id)
  if (!r || r.pay !== 'Pay Pending') return fail('Already activated.')
  setReqs((l) => l.map((x) => (x.id === id ? { ...x, pay: 'Pay Active' } : x)))
  return { ok: true, message: `Payout account for ${r.form.dba} marked active.` }
}

/* =====================================================================
   Bulk merchant files
   ===================================================================== */
export type FileReview = 'Pending' | 'Approved' | 'Rejected'
export type UploadedFile = (typeof UPLOADED_FILES)[number] & { review?: FileReview; reviewComment?: string; reviewedOn?: string; headers?: string[]; records?: { row: number; values: string[]; errors: string[] }[] }
const K_FILES = 'uploaded-files'
const seedFiles = (): UploadedFile[] => UPLOADED_FILES.map((f, i) => ({
  ...f,
  review: f.status !== 'Completed' ? undefined : i < 5 ? 'Pending' : i % 4 === 3 ? 'Rejected' : 'Approved',
  reviewComment: f.status === 'Completed' && i >= 5 && i % 4 === 3 ? 'Duplicate CNICs found against existing merchants' : undefined,
  reviewedOn: f.status === 'Completed' && i >= 5 ? f.uploadedOn.slice(0, 11) : undefined,
}))
export const useUploadedFiles = () => usePersistent<UploadedFile[]>(K_FILES, seedFiles)

export function decideFile(id: string, decision: 'Approve' | 'Reject', comment: string): Result {
  const f = getValue<UploadedFile[]>(K_FILES, seedFiles).find((x) => x.id === id)
  if (!f) return fail('File not found.')
  if (f.review !== 'Pending') return fail(`${f.file} was already ${String(f.review ?? 'processed').toLowerCase()}.`)
  if (decision === 'Reject' && !comment.trim()) return fail('Comment is required to reject a file.')
  setValue<UploadedFile[]>(K_FILES, seedFiles, (l) => l.map((x) => (x.id === id ? { ...x, review: decision === 'Approve' ? 'Approved' : 'Rejected', reviewComment: comment.trim() || 'Approved', reviewedOn: today() } : x)))
  return { ok: true, message: `${f.file} ${decision === 'Approve' ? 'approved' : 'rejected'}.` }
}

/* =====================================================================
   Bulk terminal batches
   ===================================================================== */
export type TerminalBatch = { id: string; file: string; rows: number; uploadedOn: string; status: string; comment?: string; terminals?: TerminalRow[] }
const K_BATCH = 'bulk-terminal-history'
const seedBatches = (): TerminalBatch[] => [{
  id: 'BT-6998', file: 'terminals_batch_may.xlsx', rows: 4, uploadedOn: '28-May-2025', status: 'Pending Approval',
  terminals: TERMINALS.slice(10, 14).map((t, i) => ({ ...t, tid: `BH69${900 + i}`, serial: `SN86${String(10200 + i)}`, status: 'Pending Approval' })),
}]
export const useTerminalBatches = () => usePersistent<TerminalBatch[]>(K_BATCH, seedBatches)
export function submitTerminalBatch(file: string, terminals: TerminalRow[]): string {
  const id = `BT-${7001 + Math.floor(Math.random() * 900)}`
  setValue<TerminalBatch[]>(K_BATCH, seedBatches, (l) => [{ id, file, rows: terminals.length, uploadedOn: today(), status: 'Pending Approval', terminals }, ...l])
  return id
}
export function decideBatch(id: string, decision: 'Approve' | 'Reject', comment: string): Result {
  const b = getValue<TerminalBatch[]>(K_BATCH, seedBatches).find((x) => x.id === id)
  if (!b) return fail('Batch not found.')
  if (b.status !== 'Pending Approval') return fail(`${b.id} was already ${b.status.toLowerCase()}.`)
  if (decision === 'Reject' && !comment.trim()) return fail('Comment is required to reject a batch.')
  setValue<TerminalBatch[]>(K_BATCH, seedBatches, (l) => l.map((x) => (x.id === id ? { ...x, status: decision === 'Approve' ? 'Approved' : 'Rejected', comment: comment.trim() || 'Approved' } : x)))
  if (decision === 'Approve' && b.terminals) setTerminals((l) => [...l, ...b.terminals!.filter((t) => !l.some((x) => x.tid === t.tid)).map((t) => ({ ...t, status: 'Active' }))])
  return { ok: true, message: `Batch ${b.id} (${b.rows} terminals) ${decision === 'Approve' ? 'approved — terminals activated' : 'rejected'}.` }
}

/* =====================================================================
   Terminals
   ===================================================================== */
export type TerminalRequest = { id: string; tid: string; date: string; operation: 'Add' | 'Resubmit' | 'Update'; comment: string; status: 'Pending' | 'Approved' | 'Returned' | 'Rejected'; checkerComment?: string; changes?: Partial<TerminalRow> }
export type ReturnedTerminal = TerminalRow & { comments: string; decision?: string; changes?: Partial<TerminalRow> }
const K_TERM = 'terminals'
const K_TREQ = 'terminal-requests'
const K_TRET = 'returned-terminals'
const PENDING_TERMINALS: TerminalRow[] = [3, 7, 12, 15].map((mi, i) => {
  const m = MERCHANTS[mi]
  return { tid: `BH${String(70100 + i * 7).padStart(6, '0')}`, mid: m.mid, dba: m.dba, serial: `SN${String(884300 + i * 11).padStart(8, '0')}`, model: ['PAX A920', 'Verifone V200c', 'PAX S90', 'Ingenico Move/5000'][i], status: 'Pending Approval', location: m.city }
})
const seedTerminals = (): TerminalRow[] => [...TERMINALS, ...PENDING_TERMINALS]
const seedTReq = (): TerminalRequest[] => PENDING_TERMINALS.map((t, i) => ({ id: `TRQ-${520100 + i * 13}`, tid: t.tid, date: `${p2(9 + i * 4)}-May-2025`, operation: 'Add', comment: ['Second counter terminal', 'Replacement for faulty device', 'New outlet', 'Seasonal stall'][i], status: 'Pending' }))
const seedTRet = (): ReturnedTerminal[] => TERMINALS.slice(4, 9).map((t, i) => ({ ...t, comments: ['Serial number mismatch with inventory', 'Location not matching merchant address', 'Duplicate terminal request', 'Device model not allowed for scheme', 'Missing site survey'][i] }))
export const useTerminals = () => usePersistent<TerminalRow[]>(K_TERM, seedTerminals)
export const useTerminalRequests = () => usePersistent<TerminalRequest[]>(K_TREQ, seedTReq)
export const useReturnedTerminals = () => usePersistent<ReturnedTerminal[]>(K_TRET, seedTRet)
const setTerminals = (fn: (l: TerminalRow[]) => TerminalRow[]) => setValue<TerminalRow[]>(K_TERM, seedTerminals, fn)

/** Maker: Add Terminal → Checker Review Terminal. */
export function submitTerminal(t: TerminalRow, comment = 'New terminal request') {
  setTerminals((l) => [...l, t])
  setValue<TerminalRequest[]>(K_TREQ, seedTReq, (l) => [{ id: rid('TRQ'), tid: t.tid, date: today(), operation: 'Add', comment, status: 'Pending' }, ...l])
}
/** Maker: update an existing terminal → Checker Review Terminal. The terminal changes only on approval. */
export function submitTerminalUpdate(tid: string, changes: Partial<TerminalRow>, comment: string): Result {
  const t = getValue<TerminalRow[]>(K_TERM, seedTerminals).find((x) => x.tid === tid)
  if (!t) return fail('Terminal not found.')
  if (t.status !== 'Active' && t.status !== 'Inactive') return fail(`Terminal ${tid} is ${t.status} and cannot be updated.`)
  if (getValue<TerminalRequest[]>(K_TREQ, seedTReq).some((r) => r.tid === tid && r.status === 'Pending')) return fail(`An update for ${tid} is already awaiting Checker approval.`)
  const diff = Object.fromEntries(Object.entries(changes).filter(([k, v]) => (t as Record<string, unknown>)[k] !== v)) as Partial<TerminalRow>
  if (!Object.keys(diff).length) return fail('No changes to submit.')
  setValue<TerminalRequest[]>(K_TREQ, seedTReq, (l) => [{ id: rid('TRQ'), tid, date: today(), operation: 'Update', comment: comment || 'Terminal details updated', status: 'Pending', changes: diff }, ...l])
  return { ok: true, message: `Update for terminal ${tid} sent to Checker Review Terminal.` }
}

/** Maker: Returned Terminals → resubmit → Checker Review Terminal. */
export function resubmitTerminal(t: ReturnedTerminal, comment: string) {
  setValue<ReturnedTerminal[]>(K_TRET, seedTRet, (l) => l.filter((x) => x.tid !== t.tid))
  if (t.changes) {
    setValue<TerminalRequest[]>(K_TREQ, seedTReq, (l) => [{ id: rid('TRQ'), tid: t.tid, date: today(), operation: 'Update', comment: comment || 'Update resubmitted', status: 'Pending', changes: t.changes }, ...l])
    return
  }
  setTerminals((l) => (l.some((x) => x.tid === t.tid) ? l.map((x) => (x.tid === t.tid ? { ...x, status: 'Pending Approval' } : x)) : [...l, { ...t, status: 'Pending Approval' }]))
  setValue<TerminalRequest[]>(K_TREQ, seedTReq, (l) => [{ id: rid('TRQ'), tid: t.tid, date: today(), operation: 'Resubmit', comment: comment || 'Corrected and resubmitted', status: 'Pending' }, ...l.filter((x) => !(x.tid === t.tid && x.status === 'Pending'))])
}
export function decideTerminal(id: string, decision: Decision, comment: string): Result {
  const r = getValue<TerminalRequest[]>(K_TREQ, seedTReq).find((x) => x.id === id)
  if (!r) return fail('Request not found.')
  if (r.status !== 'Pending') return fail(`${id} was already ${r.status.toLowerCase()}.`)
  if (needsComment(decision, comment)) return fail('Comments are required to return or reject.')
  const status = decision === 'Approve' ? 'Approved' : decision === 'Return' ? 'Returned' : 'Rejected'
  setValue<TerminalRequest[]>(K_TREQ, seedTReq, (l) => l.map((x) => (x.id === id ? { ...x, status, checkerComment: comment.trim() || 'Approved' } : x)))
  if (r.changes) {
    // Update request: the live terminal changes only when approved.
    if (decision === 'Approve') setTerminals((l) => l.map((t) => (t.tid === r.tid ? { ...t, ...r.changes } : t)))
    else {
      const t = getValue<TerminalRow[]>(K_TERM, seedTerminals).find((x) => x.tid === r.tid)
      if (t) setValue<ReturnedTerminal[]>(K_TRET, seedTRet, (l) => [{ ...t, comments: comment.trim(), decision: status, changes: decision === 'Return' ? r.changes : undefined }, ...l.filter((x) => x.tid !== t.tid)])
    }
    return { ok: true, message: `Update for terminal ${r.tid} ${decision === 'Approve' ? 'approved and applied' : decision === 'Return' ? 'returned to Maker' : 'rejected'}.` }
  }
  setTerminals((l) => l.map((t) => (t.tid === r.tid ? { ...t, status: decision === 'Approve' ? 'Active' : status } : t)))
  if (decision !== 'Approve') {
    const t = getValue<TerminalRow[]>(K_TERM, seedTerminals).find((x) => x.tid === r.tid)
    if (t) setValue<ReturnedTerminal[]>(K_TRET, seedTRet, (l) => [{ ...t, comments: comment.trim(), decision: status }, ...l.filter((x) => x.tid !== t.tid)])
  }
  return { ok: true, message: `Terminal ${r.tid} ${decision === 'Approve' ? 'approved and activated' : decision === 'Return' ? 'returned to Maker' : 'rejected'}.` }
}

/* =====================================================================
   Soundbox devices
   ===================================================================== */
export type SoundboxRequest = { id: string; serial: string; imei: string; model: string; type: string; description: string; date: string; status: 'Pending' | 'Approved' | 'Rejected'; comment?: string }
const K_SB = 'soundboxes'
const K_SBREQ = 'soundbox-requests'
const PENDING_SB: Soundbox[] = [0, 1, 2].map((i) => ({ serial: `SB${String(731500 + i * 7).padStart(8, '0')}`, imei: `35${String(812399900000 + i * 1777).padStart(13, '0')}`, brand: i % 2 ? 'Paysound' : 'VoiceBox', model: i % 2 ? 'PS-Q2' : 'VB-4G Lite', mid: '—', dba: '—', tid: '—', status: 'Pending Approval', added: `${p2(14 + i)}-May-2025`, battery: '—', network: '—' }))
const seedSb = (): Soundbox[] => [...PENDING_SB, ...SOUNDBOXES]
const seedSbReq = (): SoundboxRequest[] => PENDING_SB.map((d, i) => ({ id: `SBR-${300100 + i * 9}`, serial: d.serial, imei: d.imei, model: d.model, type: i === 2 ? 'Bulk Upload' : 'Add Device', description: i === 2 ? 'Inventory import — soundbox_batch_14.xlsx' : 'Single device added to inventory', date: d.added, status: 'Pending' }))
export const useSoundboxes = () => usePersistent<Soundbox[]>(K_SB, seedSb)
export const useSoundboxRequests = () => usePersistent<SoundboxRequest[]>(K_SBREQ, seedSbReq)
export function submitSoundboxes(devices: Soundbox[], type: string, description: string) {
  setValue<Soundbox[]>(K_SB, seedSb, (l) => [...devices.map((d) => ({ ...d, status: 'Pending Approval' })), ...l])
  setValue<SoundboxRequest[]>(K_SBREQ, seedSbReq, (l) => [...devices.map((d) => ({ id: rid('SBR'), serial: d.serial, imei: d.imei, model: d.model, type, description, date: today(), status: 'Pending' as const })), ...l])
}
export function decideSoundboxes(ids: string[], decision: 'Approve' | 'Reject', comment: string): Result {
  if (!ids.length) return fail('Select at least one device request.')
  if (decision === 'Reject' && !comment.trim()) return fail('Reason is required to reject.')
  const reqs = getValue<SoundboxRequest[]>(K_SBREQ, seedSbReq).filter((r) => ids.includes(r.id) && r.status === 'Pending')
  if (!reqs.length) return fail('Selected requests were already processed.')
  const serials = reqs.map((r) => r.serial)
  setValue<SoundboxRequest[]>(K_SBREQ, seedSbReq, (l) => l.map((x) => (reqs.some((r) => r.id === x.id) ? { ...x, status: decision === 'Approve' ? 'Approved' : 'Rejected', comment: comment.trim() } : x)))
  setValue<Soundbox[]>(K_SB, seedSb, (l) => l.map((d) => (serials.includes(d.serial) ? { ...d, status: decision === 'Approve' ? 'Inventory' : 'Rejected', updatedOn: nowStamp() } : d)))
  return { ok: true, message: `${reqs.length} device request(s) ${decision === 'Approve' ? 'approved — moved to inventory' : 'rejected'}.${ids.length - reqs.length ? ` ${ids.length - reqs.length} skipped (already processed).` : ''}` }
}

/* =====================================================================
   MDR profiles
   ===================================================================== */
const K_MDR = 'mdr-profiles'
export const useMdrProfiles = () => usePersistent<MdrProfile[]>(K_MDR, MDR_PROFILES)
export function decideMdr(id: string, decision: 'Approve' | 'Reject', reason: string): Result {
  const p = getValue<MdrProfile[]>(K_MDR, MDR_PROFILES).find((x) => x.id === id)
  if (!p) return fail('Profile not found.')
  if (p.status !== 'Pending') return fail(`${p.name} was already ${p.status.toLowerCase()}.`)
  if (decision === 'Reject' && !reason.trim()) return fail('Reason is required to reject.')
  setValue<MdrProfile[]>(K_MDR, MDR_PROFILES, (l) => l.map((x) => (x.id === id ? { ...x, status: decision === 'Approve' ? 'Active' : 'Rejected', reason: reason.trim(), updated: today() } : x)))
  return { ok: true, message: `MDR profile "${p.name}" ${decision === 'Approve' ? 'approved' : 'rejected and sent to Returned MDR'}.` }
}

/* =====================================================================
   Campaigns
   ===================================================================== */
const K_CMP = 'campaigns'
export const useCampaigns = () => usePersistent<Campaign[]>(K_CMP, CAMPAIGNS)
export function decideCampaign(code: string, approve: boolean, comment: string): Result {
  const c = getValue<Campaign[]>(K_CMP, CAMPAIGNS).find((x) => x.code === code)
  if (!c) return fail('Campaign not found.')
  if (c.status !== 'Pending') return fail(`${code} was already ${c.status.toLowerCase()}.`)
  if (!approve && !comment.trim()) return fail('Comment is required when not approving.')
  setValue<Campaign[]>(K_CMP, CAMPAIGNS, (l) => l.map((x) => (x.code === code ? { ...x, status: approve ? (x.desiredStatus ?? 'Active') : 'Returned', checkerComment: comment.trim() || 'Approved' } : x)))
  return { ok: true, message: `Campaign ${code} ${approve ? 'approved and activated' : 'returned to Maker'}.` }
}

/* =====================================================================
   Refund / Shortcharge
   ===================================================================== */
type RefundTxn = (typeof REFUND_TXNS)[number]
export type RefundRequest = { id: string; rrn: string; mid: string; name: string; tid: string; stan: string; date: string; amount: number; type: string; initiated: string; status: 'Pending' | 'Approved' | 'Returned'; comment: string }
export type RefundReturned = RefundTxn & { type: string; refundAmount: number; comments: string }
const K_REF = 'refund-queue'
const K_REFRET = 'refund-returned'
const stanOf = (rrn: string) => rrn.slice(-6)
const nameOf = (mid: string) => MERCHANTS.find((m) => m.mid === mid)?.name ?? '—'
const seedRefunds = (): RefundRequest[] => REFUND_TXNS.slice(0, 2).map((t, i) => ({ id: `RFQ-${610100 + i * 7}`, rrn: t.rrn, mid: t.mid, name: nameOf(t.mid), tid: t.tid, stan: stanOf(t.rrn), date: t.date, amount: i ? Math.round(t.amount * 0.1) : t.amount, type: i ? 'Shortcharge' : 'Refund', initiated: '30-May-2025', status: 'Pending', comment: i ? 'Customer overcharged at POS' : 'Goods returned by customer' }))
const seedRefRet = (): RefundReturned[] => REFUND_TXNS.slice(5, 7).map((t, i) => ({ ...t, comments: i ? 'Shortcharge amount not supported by evidence' : 'Duplicate refund request' }))
export const useRefundQueue = () => usePersistent<RefundRequest[]>(K_REF, seedRefunds)
export const useRefundReturned = () => usePersistent<RefundReturned[]>(K_REFRET, seedRefRet)
export function submitRefund(t: RefundTxn, type: string, amount: number, comment = '') {
  setValue<RefundRequest[]>(K_REF, seedRefunds, (l) => [{ id: rid('RFQ'), rrn: t.rrn, mid: t.mid, name: nameOf(t.mid), tid: t.tid, stan: stanOf(t.rrn), date: t.date, amount, type, initiated: today(), status: 'Pending', comment: comment || `${type} initiated by Maker` }, ...l])
}
export function decideRefund(id: string, decision: 'Approve' | 'Return', comment: string): Result {
  const r = getValue<RefundRequest[]>(K_REF, seedRefunds).find((x) => x.id === id)
  if (!r) return fail('Request not found.')
  if (r.status !== 'Pending') return fail(`${id} was already ${r.status.toLowerCase()}.`)
  if (decision === 'Return' && !comment.trim()) return fail('Comment is required to return.')
  setValue<RefundRequest[]>(K_REF, seedRefunds, (l) => l.map((x) => (x.id === id ? { ...x, status: decision === 'Approve' ? 'Approved' : 'Returned', comment: comment.trim() || x.comment } : x)))
  if (decision === 'Return') {
    const t = REFUND_TXNS.find((x) => x.rrn === r.rrn)
    if (t) setValue<RefundReturned[]>(K_REFRET, seedRefRet, (l) => [{ ...t, type: r.type, refundAmount: r.amount, comments: comment.trim() }, ...l.filter((x) => x.rrn !== r.rrn)])
  }
  return { ok: true, message: `${r.type} for RRN ${r.rrn} ${decision === 'Approve' ? 'approved' : 'returned to Maker'}.` }
}

/* =====================================================================
   P2M rejected transaction retries
   ===================================================================== */
export type P2MRetry = P2M & { retryOn: string; retryStatus: 'Pending' | 'Approved' | 'Rejected'; checkerComment?: string }
const K_P2M = 'p2m-rejected'
const K_P2MQ = 'p2m-retry-queue'
export const useP2MRejected = () => usePersistent<P2M[]>(K_P2M, P2M_REJECTED)
export const useP2MRetryQueue = () => usePersistent<P2MRetry[]>(K_P2MQ, [])
export function submitP2MRetry(ids: string[]) {
  const list = getValue<P2M[]>(K_P2M, P2M_REJECTED)
  const picked = list.filter((t) => ids.includes(t.id))
  setValue<P2M[]>(K_P2M, P2M_REJECTED, (l) => l.filter((t) => !ids.includes(t.id)))
  setValue<P2MRetry[]>(K_P2MQ, [], (l) => [...picked.map((t) => ({ ...t, retryOn: today(), retryStatus: 'Pending' as const })), ...l])
}
export function decideP2M(ids: string[], decision: 'Approve' | 'Reject', comment: string): Result {
  if (!ids.length) return fail('Select at least one transaction.')
  if (decision === 'Reject' && !comment.trim()) return fail('Comment is required to reject.')
  const q = getValue<P2MRetry[]>(K_P2MQ, []).filter((t) => ids.includes(t.id) && t.retryStatus === 'Pending')
  if (!q.length) return fail('Selected transactions were already processed.')
  setValue<P2MRetry[]>(K_P2MQ, [], (l) => l.map((t) => (q.some((x) => x.id === t.id) ? { ...t, retryStatus: decision === 'Approve' ? 'Approved' : 'Rejected', checkerComment: comment.trim() } : t)))
  if (decision === 'Reject') setValue<P2M[]>(K_P2M, P2M_REJECTED, (l) => [...q.map((t) => ({ ...t, message: `Retry rejected by checker: ${comment.trim()}` })), ...l])
  return { ok: true, message: `${q.length} transaction retry request(s) ${decision === 'Approve' ? 'approved for retry' : 'rejected and returned to Maker'}.` }
}

/* =====================================================================
   Dashboard counts
   ===================================================================== */
export function useCheckerCounts(): Record<string, number> {
  const [reqs] = useMerchantRequests()
  const [files] = useUploadedFiles()
  const [batches] = useTerminalBatches()
  const [treq] = useTerminalRequests()
  const [p2m] = useP2MRetryQueue()
  const [sb] = useSoundboxRequests()
  const [mdr] = useMdrProfiles()
  const [cmp] = useCampaigns()
  const [ref] = useRefundQueue()
  const [voids] = useVoidRequests()
  const [repsP] = useRepsPending()
  const [clb] = useClearingBatches()
  const [recs] = useRecoveries()
  const adminCounts = useAdminPendingCounts()
  const [disputes] = useDisputes()
  const q = (source: 'portal' | 'app', queue: 'pending' | 'returned') => reqs.filter((r) => r.source === source && r.queue === queue && r.status === 'Pending').length
  return {
    'checker-pending': q('portal', 'pending'),
    'checker-returned': q('portal', 'returned'),
    'pay-pending': reqs.filter((r) => r.pay === 'Pay Pending').length,
    'returned-app-merchants': q('app', 'returned'),
    'checker-app-pending': q('app', 'pending'),
    'review-merchant-files': files.filter((f) => f.review === 'Pending').length,
    'rejected-merchant-files': files.filter((f) => f.review === 'Rejected').length,
    'bulk-terminal-pending': batches.filter((b) => b.status === 'Pending Approval').length,
    'checker-review-terminal': treq.filter((r) => r.status === 'Pending').length,
    'checker-p2m-rejected': p2m.filter((t) => t.retryStatus === 'Pending').length,
    'soundbox-pending': sb.filter((r) => r.status === 'Pending').length,
    'mdr-inbox': mdr.filter((p) => p.status === 'Pending').length,
    'campaign-pending': cmp.filter((c) => c.status === 'Pending').length,
    'refund-pending': ref.filter((r) => r.status === 'Pending').length,
    'void-pending': voids.filter((r) => r.status === 'Pending').length,
    'rep-checker-pending': repsP.filter((r) => r.approval === 'Pending').length,
    'clearing-pending': clb.filter((b) => b.status === 'Pending').length,
    'recovery-pending': recs.filter((r) => r.status === 'Awaiting Approval').length,
    'checker-recovery-audit': 0,
    ...Object.fromEntries((['aggregator', 'limit', 'city', 'user', 'role', 'bin', 'tax'] as const).map((e) => [`${e}-checker`, adminCounts[e]])),
    'dispute-checker': disputes.filter((c) => c.pending).length,
  }
}

/* =====================================================================
   Merchant administration — portal access, AML records, SoftPOS inactive
   (provisional rules: actions apply immediately with a mandatory reason and audit trail)
   ===================================================================== */
import { AML_RECORDS, SOFTPOS_INACTIVE, defaultPortal, type AmlRecord, type SoftposRow, type PortalState } from './data3'
export type { AmlRecord, SoftposRow, PortalState }
const K_PORTAL = 'merchant-portal'
const seedPortal = (): Record<string, PortalState> => Object.fromEntries(MERCHANTS.map((m, i) => [m.mid, defaultPortal(i)]))
export const usePortalStates = () => usePersistent<Record<string, PortalState>>(K_PORTAL, seedPortal)
export type PortalAction = 'Enable Portal' | 'Disable Portal' | 'Lock' | 'Unlock' | 'Reset 2FA' | 'Delink' | 'Relink'
export function portalOf(map: Record<string, PortalState>, mid: string): PortalState { return map[mid] ?? { portal: 'Enabled', locked: false, linked: true, log: [] } }
export function applyPortalAction(mid: string, action: PortalAction, reason: string, by = MAKER_USER): Result {
  if (!reason.trim()) return fail('A reason is required for this action.')
  const cur = portalOf(getValue<Record<string, PortalState>>(K_PORTAL, seedPortal), mid)
  const invalid =
    (action === 'Enable Portal' && cur.portal === 'Enabled') || (action === 'Disable Portal' && cur.portal === 'Disabled') ||
    (action === 'Lock' && cur.locked) || (action === 'Unlock' && !cur.locked) || (action === 'Delink' && !cur.linked) || (action === 'Relink' && cur.linked) ||
    (action === 'Reset 2FA' && cur.portal === 'Disabled')
  if (invalid) return fail(`${action} is not available in the current state.`)
  const next: PortalState = {
    ...cur,
    portal: action === 'Enable Portal' ? 'Enabled' : action === 'Disable Portal' ? 'Disabled' : cur.portal,
    locked: action === 'Lock' ? true : action === 'Unlock' ? false : cur.locked,
    linked: action === 'Delink' ? false : action === 'Relink' ? true : cur.linked,
    twofaResetOn: action === 'Reset 2FA' ? nowStamp() : cur.twofaResetOn,
    log: [{ on: nowStamp(), by, action, reason: reason.trim() }, ...cur.log],
  }
  setValue<Record<string, PortalState>>(K_PORTAL, seedPortal, (m) => ({ ...m, [mid]: next }))
  return { ok: true, message: `${action} applied to MID ${mid}.` }
}
export const AML = AML_RECORDS
const K_SOFTPOS = 'softpos-inactive'
export const useSoftposInactive = () => usePersistent<SoftposRow[]>(K_SOFTPOS, SOFTPOS_INACTIVE)
export function softposAction(mids: string[], action: 'Reactivate' | 'Send Reminder', reason: string): Result {
  if (!mids.length) return fail('Select at least one merchant.')
  if (action === 'Reactivate' && !reason.trim()) return fail('A reason is required to reactivate.')
  const rows = getValue<SoftposRow[]>(K_SOFTPOS, SOFTPOS_INACTIVE).filter((r) => mids.includes(r.mid) && r.status !== 'Reactivated')
  if (!rows.length) return fail('Selected merchants are already reactivated.')
  setValue<SoftposRow[]>(K_SOFTPOS, SOFTPOS_INACTIVE, (l) => l.map((r) => (rows.some((x) => x.mid === r.mid) ? { ...r, status: action === 'Reactivate' ? 'Reactivated' : 'Reminder Sent' } : r)))
  return { ok: true, message: `${rows.length} merchant(s): ${action === 'Reactivate' ? 'SoftPOS reactivated' : 'reminder sent'}.` }
}

/* =====================================================================
   MPOS files and devices (provisional processing rules)
   ===================================================================== */
import { MPOS, type Mpos } from './data'
import type { BulkResult } from './bulk'
export type MposFile = {
  id: string; kind: 'Inventory' | 'Tagging' | 'Corporate Terminal'; file: string; uploadedOn: string; uploadedBy: string
  total: number; success: number; failed: number; status: 'Processed' | 'Partially Processed'; headers: string[]; records: { row: number; values: string[]; errors: string[] }[]
}
const K_MPOSF = 'mpos-files'
const K_MPOS = 'mpos'
const seedMposFiles = (): MposFile[] => [{
  id: 'MF-30018', kind: 'Inventory', file: 'mpos_inventory_may.xlsx', uploadedOn: '27-May-2025 11:20', uploadedBy: MAKER_USER, total: 3, success: 2, failed: 1, status: 'Partially Processed',
  headers: ['mpos serial number'], records: [{ row: 2, values: ['4042200711'], errors: [] }, { row: 3, values: ['4042200712'], errors: [] }, { row: 4, values: ['40-'], errors: ['mpos serial number: Serial number must be 4–20 letters or digits'] }],
}]
export const useMposFiles = () => usePersistent<MposFile[]>(K_MPOSF, seedMposFiles)
export const useMposDevices = () => usePersistent<Mpos[]>(K_MPOS, MPOS)
export const mposExists = (serial: string) => getValue<Mpos[]>(K_MPOS, MPOS).some((d) => d.serial.toUpperCase() === serial.toUpperCase())
export function recordMposFile(kind: MposFile['kind'], r: BulkResult): MposFile {
  const failed = r.records.filter((x) => x.errors.length).length
  const entry: MposFile = { id: `MF-${30100 + Math.floor(Math.random() * 9000)}`, kind, file: r.fileName, uploadedOn: nowStamp(), uploadedBy: MAKER_USER, total: r.records.length, success: r.records.length - failed, failed, status: failed ? 'Partially Processed' : 'Processed', headers: r.headers, records: r.records }
  setValue<MposFile[]>(K_MPOSF, seedMposFiles, (l) => [entry, ...l])
  return entry
}
export function addMposDevices(serials: string[], model: string) {
  setValue<Mpos[]>(K_MPOS, MPOS, (l) => [...serials.map((s) => ({ serial: s.toUpperCase(), model, mid: '—', dba: '—', status: 'Inventory', imported: today() })), ...l])
}
/** Tag devices (serial → TID/MID). Returns which serials could not be tagged and why. */
export function tagMposDevices(pairs: { serial: string; tid: string; mid?: string }[]): { tagged: number; skipped: string[] } {
  const devices = getValue<Mpos[]>(K_MPOS, MPOS)
  const skipped: string[] = []
  const seen = new Set<string>()
  const terminals = getValue<TerminalRow[]>(K_TERM, seedTerminals)
  const merchants = getValue<Merchant[]>(K_MERCHANTS, MERCHANTS)
  const ok = pairs.filter((p) => {
    const d = devices.find((x) => x.serial.toUpperCase() === p.serial.toUpperCase())
    if (!d) { skipped.push(`${p.serial}: not in MPOS inventory`); return false }
    if (seen.has(p.serial.toUpperCase())) { skipped.push(`${p.serial}: duplicate device in file`); return false }
    seen.add(p.serial.toUpperCase())
    if (p.mid && (!merchants.some(m => m.mid === p.mid && m.status === 'Active') || !terminals.some(t => t.tid === p.tid && t.mid === p.mid && t.status === 'Active'))) { skipped.push(`${p.serial}: terminal is not active or does not belong to selected merchant`); return false }
    if (d.status !== 'Inventory') { skipped.push(`${p.serial}: already ${d.status.toLowerCase()}`); return false }
    return true
  })
  setValue<Mpos[]>(K_MPOS, MPOS, (l) => l.map((d) => { const p = ok.find((x) => x.serial.toUpperCase() === d.serial.toUpperCase()); return p ? { ...d, mid: p.mid ?? terminals.find(t => t.tid === p.tid)?.mid ?? `TID ${p.tid}`, tid: p.tid, dba: merchants.find(m => m.mid === p.mid)?.dba ?? 'Tagged', status: 'Active', updatedOn: nowStamp(), reasonCode: '000' } : d }))
  return { tagged: ok.length, skipped }
}
export type MposOp = 'Block' | 'Unblock' | 'Deactivate' | 'Activate' | 'Untag'
export function mposDeviceAction(serial: string, op: MposOp, reason: string): Result {
  if (!reason.trim()) return fail('A reason is required.')
  const d = getValue<Mpos[]>(K_MPOS, MPOS).find((x) => x.serial === serial)
  if (!d) return fail('Device not found.')
  const allowed: Record<MposOp, boolean> = {
    Block: d.status !== 'Blocked' && d.status !== 'Inventory', Unblock: d.status === 'Blocked', Deactivate: d.status === 'Active',
    Activate: d.status === 'Inactive', Untag: d.status !== 'Inventory',
  }
  if (!allowed[op]) return fail(`${op} is not available for a device that is ${d.status}.`)
  const status = op === 'Block' ? 'Blocked' : op === 'Deactivate' ? 'Inactive' : op === 'Untag' ? 'Inventory' : 'Active'
  setValue<Mpos[]>(K_MPOS, MPOS, (l) => l.map((x) => (x.serial === serial ? { ...x, status, updatedOn: nowStamp(), reasonCode: '000', ...(op === 'Untag' ? { mid: '—', dba: '—', tid: '' } : {}) } : x)))
  return { ok: true, message: `Device ${serial}: ${op.toLowerCase()} applied.` }
}

/* Soundbox device-level actions (provisional) */
export type SoundboxOp = 'Assign' | 'Unassign' | 'Deactivate' | 'Activate' | 'Mark Faulty'
export function soundboxAction(serial: string, op: SoundboxOp, input: { mid?: string; reason: string }): Result {
  if (!input.reason.trim()) return fail('A reason is required.')
  const d = getValue<Soundbox[]>(K_SB, seedSb).find((x) => x.serial === serial)
  if (!d) return fail('Device not found.')
  const allowed: Record<SoundboxOp, boolean> = { Assign: d.status === 'Inventory', Unassign: d.status === 'Active' || d.status === 'Inactive', Deactivate: d.status === 'Active', Activate: d.status === 'Inactive', 'Mark Faulty': d.status !== 'Pending Approval' && d.status !== 'Faulty' }
  if (!allowed[op]) return fail(`${op} is not available for a device that is ${d.status}.`)
  let patch: Partial<Soundbox> = {}
  if (op === 'Assign') {
    const m = getValue<Merchant[]>(K_MERCHANTS, MERCHANTS).find((x) => x.mid === (input.mid ?? '').trim())
    if (!m) return fail('Enter the MID of an existing merchant.')
    if (m.status !== 'Active') return fail(`Merchant ${m.mid} is ${m.status}; only Active merchants can be assigned a soundbox.`)
    const t = getValue<TerminalRow[]>(K_TERM, seedTerminals).find((x) => x.mid === m.mid && x.status === 'Active')
    patch = { mid: m.mid, dba: m.dba, tid: t?.tid ?? '—', status: 'Active' }
  } else if (op === 'Unassign') patch = { mid: '—', dba: '—', tid: '—', status: 'Inventory' }
  else patch = { status: op === 'Deactivate' ? 'Inactive' : op === 'Activate' ? 'Active' : 'Faulty' }
  setValue<Soundbox[]>(K_SB, seedSb, (l) => l.map((x) => (x.serial === serial ? { ...x, ...patch, updatedOn: nowStamp() } : x)))
  return { ok: true, message: `Soundbox ${serial}: ${op.toLowerCase()} applied.` }
}
export const soundboxExists = (key: string, v: string) => getValue<Soundbox[]>(K_SB, seedSb).some((d) => (/imei/.test(key) ? d.imei === v.trim() : d.serial.toUpperCase() === v.trim().toUpperCase()))

/* =====================================================================
   Checker reviews for Void, Sales Representative, Manual Clearing, Recovery
   ===================================================================== */
import { VOID_REQUESTS } from './data'
import { REPS, CLEARING_TXNS, RETURNED_CLEARINGS, RECOVERIES, AUDIT, type Rep, type ClearingTxn, type ReturnedClearing, type Recovery, type AuditRow } from './data2'
export type VoidReq = (typeof VOID_REQUESTS)[number] & { checkerComment?: string }
export const useVoidRequests = () => usePersistent<VoidReq[]>('void-requests', VOID_REQUESTS)
export function decideVoid(reqId: string, decision: 'Approve' | 'Reject', comment: string): Result {
  const r = getValue<VoidReq[]>('void-requests', VOID_REQUESTS).find((x) => x.reqId === reqId)
  if (!r) return fail('Request not found.')
  if (r.status !== 'Pending') return fail(`${reqId} was already ${r.status.toLowerCase()}.`)
  if (decision === 'Reject' && !comment.trim()) return fail('A rejection reason is required.')
  setValue<VoidReq[]>('void-requests', VOID_REQUESTS, (l) => l.map((x) => (x.reqId === reqId ? { ...x, status: decision === 'Approve' ? 'Approved' : 'Rejected', reason: decision === 'Reject' ? comment.trim() : '', checkerComment: comment.trim() || 'Approved' } : x)))
  return { ok: true, message: `Void ${reqId} ${decision === 'Approve' ? 'approved' : 'rejected'}.` }
}

export const useRepsPending = () => usePersistent<Rep[]>('reps-pending', [])
export const useReps = () => usePersistent<Rep[]>('reps', REPS)
export function decideRep(id: string, decision: 'Approve' | 'Reject', comment: string): Result {
  const r = getValue<Rep[]>('reps-pending', []).find((x) => x.id === id)
  if (!r) return fail('Request not found.')
  if (r.approval !== 'Pending') return fail(`This request was already ${r.approval.toLowerCase()}.`)
  if (decision === 'Reject' && !comment.trim()) return fail('A rejection reason is required.')
  setValue<Rep[]>('reps-pending', [], (l) => l.map((x) => (x.id === id ? { ...x, approval: decision === 'Approve' ? 'Approved' : 'Rejected', comment: comment.trim() } : x)))
  if (decision === 'Approve') {
    setValue<Rep[]>('reps', REPS, (l) => {
      const at = l.findIndex((x) => x.empId === r.empId)
      const rec: Rep = { ...r, id: at >= 0 ? l[at].id : `R${Date.now()}`, approval: 'Approved' }
      return at >= 0 ? l.map((x, i) => (i === at ? rec : x)) : [rec, ...l]
    })
  }
  return { ok: true, message: `Representative ${r.name} ${r.operation === 'Add' ? 'addition' : 'update'} ${decision === 'Approve' ? 'approved' : 'rejected'}.` }
}

export type ClearingBatch = { batch: string; date: string; rrns: string[]; status: 'Pending' | 'Settled' | 'Returned'; comment?: string; reference?: string }
const K_CLB = 'clearing-batches'
export const useClearingBatches = () => usePersistent<ClearingBatch[]>(K_CLB, [])
export function submitClearing(rrns: string[]): string {
  const batch = `CLB-${String(Date.now()).slice(-6)}`
  setValue<ClearingBatch[]>(K_CLB, [], (l) => [{ batch, date: nowStamp(), rrns, status: 'Pending' }, ...l])
  setValue<string[]>('cleared-rrns', [], (l) => [...l, ...rrns])
  return batch
}
export function decideClearing(batch: string, decision: 'Approve' | 'Return', comment: string): Result {
  const b = getValue<ClearingBatch[]>(K_CLB, []).find((x) => x.batch === batch)
  if (!b) return fail('Batch not found.')
  if (b.status !== 'Pending') return fail(`${batch} was already ${b.status.toLowerCase()}.`)
  if (decision === 'Return' && !comment.trim()) return fail('Comments are required to return a clearing.')
  setValue<ClearingBatch[]>(K_CLB, [], (l) => l.map((x) => (x.batch === batch ? { ...x, status: decision === 'Approve' ? 'Settled' : 'Returned', comment: comment.trim(), reference: `MCR-${String(Date.now()).slice(-6)}` } : x)))
  if (decision === 'Return') setValue<string[]>('cleared-rrns', [], (l) => l.filter((r) => !b.rrns.includes(r)))
  return { ok: true, message: `Clearing ${batch} (${b.rrns.length} txn) ${decision === 'Approve' ? 'approved and settled' : 'returned to Maker'}.` }
}
export function returnedClearingRows(batches: ClearingBatch[]): ReturnedClearing[] {
  const own = batches.filter((b) => b.status === 'Returned').flatMap((b) => b.rrns.map((rrn) => {
    const t = CLEARING_TXNS.find((x) => x.rrn === rrn) as ClearingTxn
    return { ...t, batch: b.batch, reference: b.reference ?? '—', comments: b.comment ?? '' }
  }))
  return [...own, ...RETURNED_CLEARINGS]
}
export { CLEARING_TXNS }

export const useRecoveries = () => usePersistent<Recovery[]>('recoveries', RECOVERIES)
export const useRecoveryAudit = () => usePersistent<AuditRow[]>('recovery-audit', AUDIT)
export function submitRecovery(id: string, amount: number, comment: string): Result {
  const r = getValue<Recovery[]>('recoveries', RECOVERIES).find((x) => x.id === id)
  if (!r || r.status !== 'Pending') return fail('This recovery is not pending.')
  setValue<Recovery[]>('recoveries', RECOVERIES, (l) => l.map((x) => (x.id === id ? { ...x, status: 'Awaiting Approval', proposed: amount, comment, updated: today(), operation: 'Submitted' } : x)))
  return { ok: true, message: `Recovery ${id} of PKR ${amount.toLocaleString('en-PK')} sent for Checker approval.` }
}
export function decideRecovery(id: string, decision: 'Approve' | 'Reject', comment: string): Result {
  const r = getValue<Recovery[]>('recoveries', RECOVERIES).find((x) => x.id === id)
  if (!r) return fail('Recovery not found.')
  if (r.status !== 'Awaiting Approval') return fail(`${id} is not awaiting approval.`)
  if (decision === 'Reject' && !comment.trim()) return fail('A rejection reason is required.')
  const amount = r.proposed ?? r.amount
  if (decision === 'Approve') {
    setValue<Recovery[]>('recoveries', RECOVERIES, (l) => l.map((x) => (x.id === id ? { ...x, status: 'Completed', settled: amount, updated: today(), recoveryDate: today(), operation: 'Recovered', checkerComment: comment.trim() || 'Approved' } : x)))
    const stamp = String(Date.now())
    setValue<AuditRow[]>('recovery-audit', AUDIT, (l) => [{ date: today(), batch: `RB-${stamp.slice(-6)}`, recoveryId: id, mid: r.mid, thirdParty: `TP${stamp.slice(-8)}`, rrn: stamp.slice(-12), msgId: `MSG${stamp.slice(-10)}`, total: amount, pending: Math.max(0, r.amount - amount), status: 'Recovered', reference: r.reference }, ...l])
  } else {
    setValue<Recovery[]>('recoveries', RECOVERIES, (l) => l.map((x) => (x.id === id ? { ...x, status: 'Pending', operation: 'Returned', checkerComment: comment.trim(), updated: today() } : x)))
  }
  return { ok: true, message: `Recovery ${id} ${decision === 'Approve' ? `approved — PKR ${amount.toLocaleString('en-PK')} recovered` : 'returned to Maker'}.` }
}

import { useAdminRecords } from './admin'
import { useDisputes } from './disputes'
function useAdminPendingCounts() {
  const pend = (l: { reqStatus?: string }[]) => l.filter((r) => r.reqStatus === 'Pending').length
  const [a] = useAdminRecords('aggregator'); const [l] = useAdminRecords('limit'); const [c] = useAdminRecords('city'); const [u] = useAdminRecords('user')
  const [r] = useAdminRecords('role'); const [b] = useAdminRecords('bin'); const [t] = useAdminRecords('tax')
  return { aggregator: pend(a), limit: pend(l), city: pend(c), user: pend(u), role: pend(r), bin: pend(b), tax: pend(t) }
}
