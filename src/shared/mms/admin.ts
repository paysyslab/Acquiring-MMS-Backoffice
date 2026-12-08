/**
 * Configurable master-data modules (Aggregator, Limits, City/Region, Users, Roles, BIN, Sales Tax).
 * Field lists, validation rules and seed values are provisional — they are not confirmed against the source system.
 */
import { getValue, setValue, usePersistent } from './store'
import { MERCHANTS } from './data'
import { ADMIN_USER, CHECKER_USER, nowStamp, type Result } from './workflow'
import { useDisputes } from './disputes'

export type FieldDef = {
  key: string; label: string; type: 'text' | 'number' | 'select' | 'date' | 'email' | 'multi'
  options?: string[]; required?: boolean; pattern?: RegExp; patternMsg?: string; unique?: boolean; lockOnEdit?: boolean
  min?: number; max?: number; upper?: boolean
}
export type EntityKey = 'aggregator' | 'limit' | 'city' | 'user' | 'role' | 'bin' | 'tax'
export type EntityDef = {
  key: EntityKey; title: string; singular: string; idPrefix: string; fields: FieldDef[]; columns: string[]
  check?: (d: Data) => string | null; seed: Data[]
}
export type Data = Record<string, string>
export type AdminRecord = {
  id: string; data: Data; draft?: Data; state: 'Pending Approval' | 'Active' | 'Inactive' | 'Returned' | 'Rejected'
  reqOp?: 'Add' | 'Update'; reqStatus?: 'Pending' | 'Returned' | 'Rejected'; makerComment?: string; checkerComment?: string
  createdOn: string; updatedOn: string; history: { on: string; by: string; action: string; comment: string }[]
}

const STATUS: FieldDef = { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'], required: true }
const MOBILE: Pick<FieldDef, 'pattern' | 'patternMsg'> = { pattern: /^03\d{2}-?\d{7}$/, patternMsg: 'Mobile must be 03XX-XXXXXXX' }
const EMAIL: Pick<FieldDef, 'pattern' | 'patternMsg'> = { pattern: /^\S+@\S+\.\S+$/, patternMsg: 'Enter a valid email' }
const PCT: Pick<FieldDef, 'min' | 'max'> = { min: 0, max: 100 }
const OPS_MODULES = ['Merchant Management', 'App Merchants', 'Bulk Operations', 'Terminal Management', 'QR Operations', 'Soundbox Management', 'MDR Management', 'Discount Management', 'Refund & Shortcharge', 'Void Transaction', 'Sales Representative', 'Manual Clearing', 'Transaction Monitoring', 'Recovery']
const ADMIN_MODULES = ['Aggregator Management', 'Limit Management', 'City/Region Management', 'User Management', 'Role Management', 'BIN Management', 'Sales Tax Rate Management', 'POS Dispute Management']
const MODULES = [...OPS_MODULES, ...ADMIN_MODULES]
const PROVINCES = ['Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Islamabad Capital Territory', 'Gilgit-Baltistan', 'Azad Jammu & Kashmir']
const n = (v: string) => Number(v)

export const ENTITIES: Record<EntityKey, EntityDef> = {
  aggregator: {
    key: 'aggregator', title: 'Aggregator Management', singular: 'Aggregator', idPrefix: 'AGG',
    fields: [
      { key: 'code', label: 'Aggregator Code', type: 'text', required: true, unique: true, lockOnEdit: true, upper: true, pattern: /^[A-Z0-9]{3,10}$/, patternMsg: '3–10 letters or digits' },
      { key: 'name', label: 'Aggregator Name', type: 'text', required: true, unique: true },
      { key: 'contact', label: 'Contact Person', type: 'text', required: true },
      { key: 'email', label: 'Email', type: 'email', required: true, ...EMAIL },
      { key: 'mobile', label: 'Mobile Number', type: 'text', required: true, ...MOBILE },
      { key: 'iban', label: 'Settlement IBAN', type: 'text', required: true, upper: true, pattern: /^PK\d{2}[A-Z]{4}\d{16}$/, patternMsg: 'IBAN must be 24 characters, e.g. PK00BAHL0000000000000000' },
      { key: 'commission', label: 'Commission (%)', type: 'number', required: true, ...PCT },
      STATUS,
    ],
    columns: ['code', 'name', 'contact', 'mobile', 'commission', 'status'],
    seed: [
      { code: 'PAYFAST', name: 'PayFast Aggregation', contact: 'Imran Qadir', email: 'ops@payfast.example.pk', mobile: '0321-4400112', iban: 'PK00BAHL0001000200030004', commission: '0.35', status: 'Active' },
      { code: 'SAFEPAY', name: 'Safepay Collections', contact: 'Rabia Nasir', email: 'merchant@safepay.example.pk', mobile: '0333-5512090', iban: 'PK00BAHL0009000800070006', commission: '0.40', status: 'Active' },
    ],
  },
  limit: {
    key: 'limit', title: 'Limit Management', singular: 'Merchant Limit', idPrefix: 'LMT',
    fields: [
      { key: 'mid', label: 'MID', type: 'text', required: true, unique: true, lockOnEdit: true, pattern: /^\d{8,15}$/, patternMsg: 'MID must be 8–15 digits' },
      { key: 'profile', label: 'Limit Profile', type: 'select', options: ['Standard', 'Enhanced', 'Custom'], required: true },
      { key: 'perTxn', label: 'Per Transaction Limit (PKR)', type: 'number', required: true, min: 1 },
      { key: 'daily', label: 'Daily Limit (PKR)', type: 'number', required: true, min: 1 },
      { key: 'monthly', label: 'Monthly Limit (PKR)', type: 'number', required: true, min: 1 },
      { key: 'from', label: 'Effective From', type: 'date', required: true },
      STATUS,
    ],
    columns: ['mid', 'profile', 'perTxn', 'daily', 'monthly', 'from', 'status'],
    check: (d) => !MERCHANTS.some((m) => m.mid === d.mid) && !getValue<{ mid: string }[]>('merchants', MERCHANTS).some((m) => m.mid === d.mid) ? 'MID does not match an existing merchant'
      : n(d.perTxn) > n(d.daily) ? 'Daily limit must be at least the per-transaction limit' : n(d.daily) > n(d.monthly) ? 'Monthly limit must be at least the daily limit' : null,
    seed: MERCHANTS.slice(0, 3).map((m, i) => ({ mid: m.mid, profile: ['Standard', 'Enhanced', 'Custom'][i], perTxn: String(100000 * (i + 1)), daily: String(500000 * (i + 1)), monthly: String(5000000 * (i + 1)), from: '2025-01-01', status: 'Active' })),
  },
  city: {
    key: 'city', title: 'City/Region Management', singular: 'City/Region', idPrefix: 'CTY',
    fields: [
      { key: 'code', label: 'City Code', type: 'text', required: true, unique: true, lockOnEdit: true, upper: true, pattern: /^[A-Z]{3}$/, patternMsg: 'City code must be 3 letters' },
      { key: 'city', label: 'City Name', type: 'text', required: true, unique: true },
      { key: 'region', label: 'Region', type: 'select', options: ['North', 'South', 'Central', 'East', 'West'], required: true },
      { key: 'province', label: 'Province', type: 'select', options: PROVINCES, required: true },
      STATUS,
    ],
    columns: ['code', 'city', 'region', 'province', 'status'],
    seed: [['KHI', 'Karachi', 'South', 'Sindh'], ['LHE', 'Lahore', 'Central', 'Punjab'], ['ISB', 'Islamabad', 'North', 'Islamabad Capital Territory'], ['PEW', 'Peshawar', 'North', 'Khyber Pakhtunkhwa']].map(([code, city, region, province]) => ({ code, city, region, province, status: 'Active' })),
  },
  user: {
    key: 'user', title: 'User Management', singular: 'User', idPrefix: 'USR',
    fields: [
      { key: 'username', label: 'Username', type: 'text', required: true, unique: true, lockOnEdit: true, pattern: /^[a-z][a-z0-9.]{3,19}$/, patternMsg: '4–20 lowercase letters, digits or dots' },
      { key: 'fullName', label: 'Full Name', type: 'text', required: true },
      { key: 'email', label: 'Email', type: 'email', required: true, unique: true, ...EMAIL },
      { key: 'mobile', label: 'Mobile Number', type: 'text', required: true, ...MOBILE },
      { key: 'branch', label: 'Branch Code', type: 'text', required: true, pattern: /^\d{4}$/, patternMsg: 'Branch code must be 4 digits' },
      { key: 'role', label: 'Role', type: 'select', options: ['Admin', 'Maker', 'Checker', 'Viewer'], required: true },
      STATUS,
    ],
    columns: ['username', 'fullName', 'email', 'branch', 'role', 'status'],
    seed: [
      { username: 'test.maker', fullName: 'Maker User', email: 'maker@bahl.example.pk', mobile: '0300-1112223', branch: '1021', role: 'Maker', status: 'Active' },
      { username: 'test.checker', fullName: 'Checker User', email: 'checker@bahl.example.pk', mobile: '0300-4445556', branch: '1021', role: 'Checker', status: 'Active' },
      { username: 'test.admin', fullName: 'Admin User', email: 'admin@bahl.example.pk', mobile: '0300-7778889', branch: '1021', role: 'Admin', status: 'Active' },
    ],
  },
  role: {
    key: 'role', title: 'Role Management', singular: 'Role', idPrefix: 'ROL',
    fields: [
      { key: 'name', label: 'Role Name', type: 'text', required: true, unique: true, lockOnEdit: true },
      { key: 'description', label: 'Description', type: 'text', required: true },
      { key: 'permissions', label: 'Module Permissions', type: 'multi', options: MODULES, required: true },
      STATUS,
    ],
    columns: ['name', 'description', 'permissions', 'status'],
    seed: [
      { name: 'Admin', description: 'Maintains master data and disputes for approval', permissions: ADMIN_MODULES.join('|'), status: 'Active' },
      { name: 'Maker', description: 'Initiates requests for approval', permissions: OPS_MODULES.join('|'), status: 'Active' },
      { name: 'Checker', description: 'Reviews and authorises requests', permissions: MODULES.join('|'), status: 'Active' },
      { name: 'Viewer', description: 'Read-only access to reports', permissions: 'Transaction Monitoring', status: 'Active' },
    ],
  },
  bin: {
    key: 'bin', title: 'BIN Management', singular: 'BIN', idPrefix: 'BIN',
    fields: [
      { key: 'bin', label: 'BIN', type: 'text', required: true, unique: true, lockOnEdit: true, pattern: /^\d{6,8}$/, patternMsg: 'BIN must be 6–8 digits' },
      { key: 'issuer', label: 'Issuing Bank', type: 'text', required: true },
      { key: 'scheme', label: 'Card Scheme', type: 'select', options: ['Visa', 'Mastercard', 'UnionPay', 'PayPak'], required: true },
      { key: 'cardType', label: 'Card Type', type: 'select', options: ['Debit', 'Credit', 'Prepaid'], required: true },
      { key: 'region', label: 'Domestic / International', type: 'select', options: ['Domestic', 'International'], required: true },
      STATUS,
    ],
    columns: ['bin', 'issuer', 'scheme', 'cardType', 'region', 'status'],
    seed: [
      { bin: '45670001', issuer: 'Bank AL Habib Limited', scheme: 'Visa', cardType: 'Debit', region: 'Domestic', status: 'Active' },
      { bin: '52234400', issuer: 'Bank AL Habib Limited', scheme: 'Mastercard', cardType: 'Credit', region: 'Domestic', status: 'Active' },
      { bin: '62012300', issuer: 'Bank AL Habib Limited', scheme: 'UnionPay', cardType: 'Debit', region: 'Domestic', status: 'Inactive' },
    ],
  },
  tax: {
    key: 'tax', title: 'Sales Tax Rate Management', singular: 'Sales Tax Rate', idPrefix: 'TAX',
    fields: [
      { key: 'province', label: 'Province / Authority', type: 'select', options: [...PROVINCES, 'Federal (FBR)'], required: true },
      { key: 'taxType', label: 'Tax Type', type: 'select', options: ['Sales Tax on Services', 'Federal Excise Duty', 'Withholding Tax'], required: true },
      { key: 'rate', label: 'Rate (%)', type: 'number', required: true, ...PCT },
      { key: 'from', label: 'Effective From', type: 'date', required: true },
      { key: 'to', label: 'Effective To', type: 'date' },
      STATUS,
    ],
    columns: ['province', 'taxType', 'rate', 'from', 'to', 'status'],
    check: (d) => (d.to && d.from && d.to < d.from ? 'Effective To must be on or after Effective From' : null),
    seed: [
      { province: 'Punjab', taxType: 'Sales Tax on Services', rate: '16', from: '2024-07-01', to: '', status: 'Active' },
      { province: 'Sindh', taxType: 'Sales Tax on Services', rate: '15', from: '2024-07-01', to: '', status: 'Active' },
      { province: 'Federal (FBR)', taxType: 'Federal Excise Duty', rate: '16', from: '2024-07-01', to: '', status: 'Active' },
    ],
  },
}

const key = (e: EntityKey) => `admin-${e}`
const seedOf = (e: EntityKey) => (): AdminRecord[] => ENTITIES[e].seed.map((data, i) => ({
  id: `${ENTITIES[e].idPrefix}-${String(1001 + i)}`, data, state: data.status === 'Inactive' ? 'Inactive' : 'Active', createdOn: '01-Jan-2025 10:00', updatedOn: '01-Jan-2025 10:00', history: [],
}))
export const useAdminRecords = (e: EntityKey) => usePersistent<AdminRecord[]>(key(e), seedOf(e))
const all = (e: EntityKey) => getValue<AdminRecord[]>(key(e), seedOf(e))
const save = (e: EntityKey, fn: (l: AdminRecord[]) => AdminRecord[]) => setValue<AdminRecord[]>(key(e), seedOf(e), fn)
const fail = (message: string): Result => ({ ok: false, message })

/** Field-level validation; returns errors by field key plus an optional form-level message. */
export function validate(e: EntityKey, d: Data, selfId?: string): Record<string, string> {
  const def = ENTITIES[e]
  const errs: Record<string, string> = {}
  for (const f of def.fields) {
    const v = (d[f.key] ?? '').trim()
    if (!v) { if (f.required) errs[f.key] = `${f.label} is required`; continue }
    if (f.pattern && !f.pattern.test(f.upper ? v.toUpperCase() : v)) errs[f.key] = f.patternMsg ?? 'Invalid value'
    if (f.type === 'number') {
      if (isNaN(Number(v))) errs[f.key] = 'Must be a number'
      else if (f.min != null && Number(v) < f.min) errs[f.key] = `Must be at least ${f.min}`
      else if (f.max != null && Number(v) > f.max) errs[f.key] = `Must be at most ${f.max}`
    }
    if (f.unique && !errs[f.key]) {
      const clash = all(e).find((r) => r.id !== selfId && r.state !== 'Rejected' && [r.data, r.draft].some((x) => x && (x[f.key] ?? '').toLowerCase() === v.toLowerCase()))
      if (clash) errs[f.key] = `${f.label} already exists (${clash.id})`
    }
  }
  if (!Object.keys(errs).length && def.check) { const m = def.check(d); if (m) errs._form = m }
  return errs
}

const clean = (e: EntityKey, d: Data): Data => Object.fromEntries(ENTITIES[e].fields.map((f) => [f.key, f.upper ? (d[f.key] ?? '').trim().toUpperCase() : (d[f.key] ?? '').trim()]))

export function createRecord(e: EntityKey, d: Data, comment: string): Result & { id?: string } {
  const errs = validate(e, d)
  if (Object.keys(errs).length) return fail(errs._form ?? 'Fix the highlighted fields.')
  const data = clean(e, d)
  const id = `${ENTITIES[e].idPrefix}-${String(2000 + all(e).length + Math.floor(Math.random() * 90))}`
  save(e, (l) => [{ id, data, draft: data, state: 'Pending Approval', reqOp: 'Add', reqStatus: 'Pending', makerComment: comment, createdOn: nowStamp(), updatedOn: nowStamp(), history: [{ on: nowStamp(), by: ADMIN_USER, action: 'Created', comment }] }, ...l])
  return { ok: true, message: `${ENTITIES[e].singular} ${id} sent for Checker approval.`, id }
}

export function updateRecord(e: EntityKey, id: string, d: Data, comment: string): Result {
  const r = all(e).find((x) => x.id === id)
  if (!r) return fail('Record not found.')
  if (r.reqStatus === 'Pending') return fail('A request for this record is already awaiting Checker approval.')
  const errs = validate(e, d, id)
  if (Object.keys(errs).length) return fail(errs._form ?? 'Fix the highlighted fields.')
  const data = clean(e, d)
  if (r.reqStatus !== 'Returned' && JSON.stringify(data) === JSON.stringify(r.data)) return fail('No changes to submit.')
  const op = r.reqStatus === 'Returned' ? r.reqOp! : 'Update'
  save(e, (l) => l.map((x) => (x.id === id ? { ...x, draft: data, reqOp: op, reqStatus: 'Pending', makerComment: comment, state: op === 'Add' ? 'Pending Approval' : x.state, updatedOn: nowStamp(), history: [{ on: nowStamp(), by: ADMIN_USER, action: r.reqStatus === 'Returned' ? 'Resubmitted' : 'Update requested', comment }, ...x.history] } : x)))
  return { ok: true, message: `${ENTITIES[e].singular} ${id} ${r.reqStatus === 'Returned' ? 'resubmitted' : 'update sent'} for Checker approval.` }
}

export function decideRecord(e: EntityKey, id: string, decision: 'Approve' | 'Return' | 'Reject', comment: string): Result {
  const r = all(e).find((x) => x.id === id)
  if (!r) return fail('Record not found.')
  if (r.reqStatus !== 'Pending') return fail(`${id} is not awaiting approval.`)
  if (decision !== 'Approve' && !comment.trim()) return fail('Comments are required to return or reject.')
  const entry = { on: nowStamp(), by: CHECKER_USER, action: decision === 'Approve' ? 'Approved' : decision === 'Return' ? 'Returned' : 'Rejected', comment: comment.trim() }
  save(e, (l) => l.map((x) => {
    if (x.id !== id) return x
    if (decision === 'Approve') { const data = x.draft ?? x.data; return { ...x, data, draft: undefined, state: data.status === 'Inactive' ? 'Inactive' : 'Active', reqOp: undefined, reqStatus: undefined, checkerComment: comment.trim() || 'Approved', updatedOn: nowStamp(), history: [entry, ...x.history] } }
    if (decision === 'Return') return { ...x, reqStatus: 'Returned', state: x.reqOp === 'Add' ? 'Returned' : x.state, checkerComment: comment.trim(), updatedOn: nowStamp(), history: [entry, ...x.history] }
    return { ...x, reqStatus: 'Rejected', state: x.reqOp === 'Add' ? 'Rejected' : x.state, checkerComment: comment.trim(), updatedOn: nowStamp(), history: [entry, ...x.history] }
  }))
  return { ok: true, message: `${ENTITIES[e].singular} ${id} ${entry.action.toLowerCase()}${decision === 'Approve' ? '' : ' to the Admin'}.` }
}

const ENTITY_KEYS: EntityKey[] = ['aggregator', 'limit', 'city', 'user', 'role', 'bin', 'tax']

/** Admin dashboard counts: requests awaiting the Checker, and requests returned to the Admin for correction. */
export function useAdminCounts(): { tiles: Record<string, number>; awaiting: number; returned: number } {
  const lists = ENTITY_KEYS.map((e) => [e, useAdminRecords(e)[0]] as const)
  const [disputes] = useDisputes()
  const tiles: Record<string, number> = {}
  let awaiting = 0
  let returned = 0
  for (const [e, l] of lists) {
    const pend = l.filter((r) => r.reqStatus === 'Pending').length
    const ret = l.filter((r) => r.reqStatus === 'Returned').length
    tiles[`${e}-view`] = pend
    tiles[`${e}-returned`] = ret
    awaiting += pend
    returned += ret
  }
  const dPend = disputes.filter((c) => c.pending).length
  const dRet = disputes.filter((c) => c.stage === 'Returned' && !c.pending).length
  tiles['dispute-returned'] = dRet
  awaiting += dPend
  returned += dRet
  return { tiles, awaiting, returned }
}
