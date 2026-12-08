/**
 * Scheme-based merchant onboarding — a local, attribute-driven pipeline modelled on the
 * acquiring-mms frontend (merchant-onboarding/api-calls.js, useAcquirerChange,
 * processApiFields, useFieldFiltering, useStepNavigation).
 *
 * The backend attribute responses are NOT part of the source archive, so the three
 * configurations below (RAAST-QR, POS, all) are PROVISIONAL: they are assembled from
 * the fields this portal already captured, plus the conditional fields the frontend
 * source references (autoSettled, autoSettlementTime, occurence, intervalMinutes,
 * mdrType, mdrValue, legal-entity documents). They do not claim parity with the bank's
 * real per-product step counts or fields. Nothing here calls a network or bank API.
 */
import { CITIES } from './data'
import { findSic, sicLabel } from './sicCatalogue'
import { PAKISTAN_BANKS } from './banks'
import type { MerchantForm } from './workflow'
import type { MerchantDoc } from './docTypes'

/* =====================================================================
   Schemes and product code
   ===================================================================== */

/** The five acquiring schemes, labelled exactly as in the source multi-select. */
export const SCHEMES = ['RAAST-QR', 'Mastercard', 'VISA', 'PayPak', 'UPI'] as const
export type Scheme = (typeof SCHEMES)[number]
export const CARD_SCHEMES: string[] = ['Mastercard', 'VISA', 'PayPak', 'UPI']
export const isCardScheme = (s: string) => CARD_SCHEMES.includes(s)

export type ProductCode = 'RAAST-QR' | 'POS' | 'all'

/**
 * Mirrors getProductCodeFromAcquirers: only RAAST-QR → 'RAAST-QR'; card schemes only → 'POS';
 * RAAST-QR plus any card → 'all'; nothing selected → 'POS' (resolver default — the form
 * still refuses to continue until at least one scheme is chosen).
 */
export function getProductCodeFromAcquirers(selected: string[]): ProductCode {
  const qr = selected.includes('RAAST-QR')
  const card = selected.some(isCardScheme)
  if (qr && card) return 'all'
  if (qr) return 'RAAST-QR'
  return 'POS'
}

/** The attributes fetched before the Maker has picked anything (the source's initial fetch). */
export const INITIAL_PRODUCT_CODE: ProductCode = 'RAAST-QR'

/** Resolver that also honours unresolved legacy acceptance (see migration below). */
export function resolveProductCode(selected: string[], pending?: LegacyPending): ProductCode {
  const qr = selected.includes('RAAST-QR') || !!pending?.qr
  const card = selected.some(isCardScheme) || !!pending?.card
  if (qr && card) return 'all'
  if (qr) return 'RAAST-QR'
  return 'POS'
}

/* =====================================================================
   Legacy migration — POS / QR / QR + POS / MPOS / Soundbox strings
   ===================================================================== */

/** Acceptance a legacy record implies but whose scheme was never recorded. */
export type LegacyPending = { card?: boolean; qr?: boolean }

/**
 * Parse a legacy scheme string. "QR" maps to RAAST-QR (the same scheme). "POS" and "MPOS"
 * imply card acceptance but name no card brand, so NO brand is assigned — the record is
 * flagged as pending card brands instead. "Soundbox" implies QR acceptance without
 * naming the scheme, so it is flagged the same way.
 */
export function parseLegacyScheme(raw: string): { schemes: string[]; pending?: LegacyPending } {
  const tokens = (raw ?? '').split(/[+,/&]/).map((t) => t.trim()).filter(Boolean)
  const schemes: string[] = []
  let cardImplied = false
  let qrImplied = false
  for (const t of tokens) {
    const u = t.toUpperCase().replace(/\s+/g, '-')
    if (u === 'QR' || u === 'RAAST-QR' || u === 'RAAST') { if (!schemes.includes('RAAST-QR')) schemes.push('RAAST-QR'); continue }
    const brand = CARD_SCHEMES.find((c) => c.toUpperCase() === u)
    if (brand) { if (!schemes.includes(brand)) schemes.push(brand); continue }
    if (u === 'POS' || u === 'MPOS') cardImplied = true
    else if (u === 'SOUNDBOX') qrImplied = true
  }
  const pending: LegacyPending = {}
  if (cardImplied && !schemes.some(isCardScheme)) pending.card = true
  if (qrImplied && !schemes.includes('RAAST-QR')) pending.qr = true
  return { schemes, pending: pending.card || pending.qr ? pending : undefined }
}

/** Bring any stored form (old or new) to the scheme-aware shape without changing its data. */
export function migrateForm(form: MerchantForm): MerchantForm {
  if (Array.isArray(form.schemes)) {
    return { ...form, attrs: form.attrs ?? {}, productCode: form.productCode ?? (form.schemes.length || form.legacyPending ? resolveProductCode(form.schemes, form.legacyPending) : undefined) }
  }
  const { schemes, pending } = parseLegacyScheme(form.scheme ?? '')
  const out: MerchantForm = { ...form, schemes, attrs: form.attrs ?? {}, legacyScheme: form.scheme || undefined, legacyPending: pending }
  if (schemes.length || pending) out.productCode = resolveProductCode(schemes, pending)
  return out
}

/** The product code a stored form is reviewed under. */
export function effectiveProductCode(form: MerchantForm): ProductCode {
  const m = migrateForm(form)
  if ((m.schemes ?? []).length || m.legacyPending) return resolveProductCode(m.schemes ?? [], m.legacyPending)
  return m.productCode ?? INITIAL_PRODUCT_CODE
}

/** Display label for the Acquirers column: chosen schemes, or the legacy string with QR shown as RAAST-QR. */
export function acquirersLabel(x: { scheme?: string; schemes?: string[]; legacyPending?: LegacyPending }): string {
  const sel = x.schemes ?? []
  if (sel.length || x.legacyPending) {
    const parts = SCHEMES.filter((s) => sel.includes(s)) as string[]
    if (x.legacyPending?.card) parts.push('POS')
    if (x.legacyPending?.qr) parts.push('Soundbox')
    return parts.join(' + ')
  }
  return (x.scheme ?? '').replace(/(^|[^-\w])QR\b/g, '$1RAAST-QR')
}

/* =====================================================================
   Attribute schema — raw (backend-shaped) and normalised
   ===================================================================== */

/** `yesno` is a boolean shown as a Yes/No dropdown; `schemes` is the acquiring-scheme multi-select (rendered by the wizard, not stored in attrs). */
export type DataType = 'text' | 'email' | 'number' | 'date' | 'time' | 'select' | 'textarea' | 'boolean' | 'yesno' | 'schemes' | 'sic' | 'paymentMethods' | 'lookup' | 'attachment'
export type ValidatorKey = 'email' | 'cnic' | 'mobile' | 'phone' | 'iban' | 'ibanOrWallet' | 'cif' | 'min1' | 'positive' | 'nonNegative' | 'percent' | 'mdr' | 'interval' | 'alias'
  | 'pastDate' | 'issueDate' | 'expiryDate' | 'lat' | 'lon' | 'url'

/** Shape of one merchantAttributes entry as a backend would return it (both label spellings occur). */
export type RawAttribute = {
  fieldName: string
  displayField?: string
  displayName?: string
  dataType: DataType
  stepNo: number
  stepName: string
  displayOrder: number
  isDisplay: boolean
  isMandatory: boolean
  /** `parentField-expectedValue`; `|` separates alternative expected values (local extension). */
  attributePrefix?: string
  registrationData?: { fillerName: string }[]
  /* Local presentation hints — not part of the source contract. */
  placeholder?: string
  span?: 2
  validator?: ValidatorKey
  defaultValue?: string
  /** Shown only when one of these schemes is selected (local extension, provisional). */
  schemeScope?: string[]
  lockOnEdit?: boolean
  /** Shown but never edited by the Maker (e.g. a disabled default, or a fetched value). */
  readOnly?: boolean
  /** Value is filled by a (simulated) lookup on this other field, e.g. account title from the IBAN. */
  fetchFrom?: string
}

export type Attribute = {
  key: string; label: string; type: DataType; stepNo: number; stepName: string; order: number
  display: boolean; mandatory: boolean; parent?: { field: string; values: string[] }
  options?: string[]; placeholder?: string; span?: 2; validator?: ValidatorKey; defaultValue?: string
  schemeScope?: string[]; lockOnEdit?: boolean; readOnly?: boolean; fetchFrom?: string
}

/** processApiFields: normalise labels and options; split attachments from input fields. */
export function processApiFields(raw: RawAttribute[]): { fields: Attribute[]; attachments: Attribute[] } {
  const norm = raw.map<Attribute>((r) => {
    let parent: Attribute['parent']
    if (r.attributePrefix) {
      const at = r.attributePrefix.indexOf('-')
      if (at > 0) parent = { field: r.attributePrefix.slice(0, at), values: r.attributePrefix.slice(at + 1).split('|') }
    }
    return {
      key: r.fieldName, label: (r.displayName ?? r.displayField ?? r.fieldName).trim(), type: r.dataType, stepNo: r.stepNo, stepName: r.stepName,
      order: r.displayOrder, display: r.isDisplay, mandatory: r.isMandatory, parent,
      options: r.registrationData?.map((d) => d.fillerName), placeholder: r.placeholder, span: r.span, validator: r.validator,
      defaultValue: r.defaultValue, schemeScope: r.schemeScope, lockOnEdit: r.lockOnEdit, readOnly: r.readOnly, fetchFrom: r.fetchFrom,
    }
  })
  return { fields: norm.filter((a) => a.type !== 'attachment'), attachments: norm.filter((a) => a.type === 'attachment') }
}

/**
 * Local stand-in for the merchantAttributes fetch (productCode + aggregator). Returns a copy of
 * the provisional configuration. The aggregator is accepted for parity with the source but the
 * provisional configurations do not vary by it.
 */
export function fetchMerchantAttributes(productCode: ProductCode, _aggregator = 'BAHL Direct'): RawAttribute[] {
  return MERCHANT_ATTRIBUTES[productCode].map((a) => ({ ...a }))
}

/* =====================================================================
   Values — core MerchantForm keys and scheme attributes
   ===================================================================== */

const CORE_BOOLEAN = new Set(['ntnFlag', 'virtualIban', 'existingCustomer'])
export const CORE_KEYS = new Set([
  'parent', 'scheme', 'merchantName', 'dba', 'nature', 'merchantType', 'ntnFlag', 'ntn', 'cnic', 'cnicExpiry', 'ntnExpiry', 'contact', 'email', 'signatory', 'limitType',
  'payee', 'branch', 'iban', 'virtualIban', 'accountTitle', 'revenue', 'city', 'settlement', 'midType', 'midValue', 'address', 'aliasType', 'legalEntity', 'status',
  'existingCustomer', 'cif', 'registrationNo', 'outlets', 'perTxnLimit', 'dailyLimit', 'monthlyLimit', 'settlementAccount',
  'sicCode', 'sicDescription', 'legacyNature',
])

export function readValue(form: MerchantForm, key: string): string {
  if (key === 'schemes') return (form.schemes ?? []).join(', ')
  if (CORE_KEYS.has(key)) {
    const v = (form as unknown as Record<string, unknown>)[key]
    if (CORE_BOOLEAN.has(key)) return v ? 'true' : 'false'
    return v == null ? '' : String(v)
  }
  return form.attrs?.[key] ?? ''
}

export function writeValue(form: MerchantForm, key: string, value: string): MerchantForm {
  if (key === 'sicCode') {
    // Choosing an SIC code also records its description. The business description shown elsewhere
    // (`nature`) follows it; a pre-SIC description is kept once in `legacyNature` for audit.
    const e = findSic(value)
    const legacyNature = form.legacyNature ?? (!form.sicCode && form.nature ? form.nature : undefined)
    return { ...form, sicCode: e?.code ?? '', sicDescription: e?.description ?? '', nature: e ? sicLabel(e) : form.sicCode ? '' : form.nature, ...(legacyNature ? { legacyNature } : {}) }
  }
  if (CORE_KEYS.has(key)) return { ...form, [key]: CORE_BOOLEAN.has(key) ? value === 'true' : value }
  const attrs = { ...(form.attrs ?? {}) }
  if (value === '') delete attrs[key]
  else attrs[key] = value
  return { ...form, attrs }
}

/* =====================================================================
   useFieldFiltering — visibility, grouping by step, ordering
   ===================================================================== */

export function isVisible(a: Attribute, form: MerchantForm, byKey: Map<string, Attribute>, depth = 0): boolean {
  if (!a.display || depth > 8) return false
  if (a.schemeScope && !a.schemeScope.some((s) => (form.schemes ?? []).includes(s))) return false
  if (!a.parent) return true
  const p = byKey.get(a.parent.field)
  if (p && !isVisible(p, form, byKey, depth + 1)) return false
  return a.parent.values.includes(readValue(form, a.parent.field))
}

export const DOCS_STEP = 99
export type StepDef = { stepNo: number; name: string; fields: Attribute[]; documents?: Attribute[]; common: boolean }

/** The step a dependent field ultimately hangs off: the step of its first non-dependent ancestor. */
function anchorStep(a: Attribute, byKey: Map<string, Attribute>): number {
  let cur = a
  for (let i = 0; i < 8 && cur.parent; i++) {
    const p = byKey.get(cur.parent.field)
    if (!p) break
    cur = p
  }
  return cur.stepNo
}

/**
 * Group visible fields by stepNo, sort by displayOrder, and exclude any step made up only of
 * dependent fields whose parent chain starts on an earlier step — those fields are shown on
 * that earlier step instead. Visible attachments form the final Documents stage.
 */
export function buildSteps(fields: Attribute[], attachments: Attribute[], form: MerchantForm): StepDef[] {
  const byKey = new Map(fields.map((f) => [f.key, f]))
  const groups = new Map<number, Attribute[]>()
  for (const f of fields) {
    if (!isVisible(f, form, byKey)) continue
    groups.set(f.stepNo, [...(groups.get(f.stepNo) ?? []), f])
  }
  const order = [...groups.keys()].sort((a, b) => a - b)
  const hoisted = new Map<number, Attribute[]>()
  const kept: number[] = []
  for (const no of order) {
    const list = groups.get(no)!
    const onlyEarlierDependents = list.every((f) => f.parent && anchorStep(f, byKey) < no)
    if (onlyEarlierDependents) {
      for (const f of list) {
        const to = anchorStep(f, byKey)
        hoisted.set(to, [...(hoisted.get(to) ?? []), f])
      }
    } else kept.push(no)
  }
  const steps: StepDef[] = kept.map((no) => {
    const own = groups.get(no)!.slice().sort((a, b) => a.order - b.order)
    const extra = (hoisted.get(no) ?? []).slice().sort((a, b) => a.stepNo - b.stepNo || a.order - b.order)
    return { stepNo: no, name: own[0].stepName, fields: [...own, ...extra], common: no <= 3 }
  })
  const docs = visibleAttachments(attachments, form)
  if (docs.length) steps.push({ stepNo: DOCS_STEP, name: 'Documents', fields: [], documents: docs, common: true })
  return steps
}

export function visibleAttachments(attachments: Attribute[], form: MerchantForm): Attribute[] {
  const byKey = new Map<string, Attribute>()
  return attachments.filter((a) => isVisible(a, form, byKey)).sort((a, b) => a.order - b.order)
}

/** Everything the wizard and the Checker need for one form under one product code. */
export function pipelineFor(form: MerchantForm, productCode: ProductCode) {
  const { fields, attachments } = processApiFields(fetchMerchantAttributes(productCode))
  // Only the RAAST-QR steps are summarised by the Checker's base returned-review steps; every card step is scheme-specific.
  const steps = buildSteps(fields, attachments, form).map((s) => (productCode === 'RAAST-QR' ? s : { ...s, common: false }))
  const docs = visibleAttachments(attachments, form)
  return { fields, attachments, steps, docTypes: docs.map((d) => d.label), requiredDocs: docs.filter((d) => d.mandatory).map((d) => d.label) }
}

/* =====================================================================
   Reconcile — preserve compatible values, clear stale ones
   ===================================================================== */

/** Every input field any product configuration declares (computed lazily: the configurations are defined below). */
let allKeys: Set<string> | null = null
function allConfigKeys(): Set<string> {
  if (!allKeys) allKeys = new Set((['RAAST-QR', 'POS', 'all'] as ProductCode[]).flatMap((c) => MERCHANT_ATTRIBUTES[c].filter((a) => a.dataType !== 'attachment').map((a) => a.fieldName)))
  return allKeys
}

/**
 * Apply a product code to a form: keep every value the new configuration still uses, clear values
 * for fields it does not have, clear dependent fields whose condition no longer holds, fill defaults
 * for newly applicable empty fields, and drop documents of types that no longer apply.
 */
export function reconcile(form: MerchantForm, productCode: ProductCode): MerchantForm {
  const { fields, attachments } = processApiFields(fetchMerchantAttributes(productCode))
  const keys = new Set(fields.map((f) => f.key))
  let next: MerchantForm = { ...form, attrs: { ...(form.attrs ?? {}) } }
  for (const k of Object.keys(next.attrs!)) if (!keys.has(k)) delete next.attrs![k]
  for (const k of allConfigKeys()) if (CORE_KEYS.has(k) && !keys.has(k) && readValue(next, k) !== '' && readValue(next, k) !== 'false') next = writeValue(next, k, CORE_BOOLEAN.has(k) ? 'false' : '')
  const byKey = new Map(fields.map((f) => [f.key, f]))
  for (let pass = 0; pass < 4; pass++) {
    let changed = false
    for (const f of fields) {
      const vis = isVisible(f, next, byKey)
      const v = readValue(next, f.key)
      if (!vis && f.parent && v !== '' && !(CORE_BOOLEAN.has(f.key) && v === 'false')) { next = writeValue(next, f.key, CORE_BOOLEAN.has(f.key) ? 'false' : ''); changed = true }
      else if (!vis && f.schemeScope && v !== '') { next = writeValue(next, f.key, ''); changed = true }
      else if (vis && v === '' && f.defaultValue != null) { next = writeValue(next, f.key, f.defaultValue); changed = true }
    }
    if (!changed) break
  }
  // A product with no document stage leaves stored documents untouched rather than deleting them.
  if (next.docs?.length && attachments.length) {
    const allowed = new Set(visibleAttachments(attachments, next).map((d) => d.label))
    next = { ...next, docs: next.docs.filter((d: MerchantDoc) => allowed.has(d.type)) }
  }
  return next
}

/** Values that `reconcile` would clear when moving to another product code — used to confirm a deselection. */
export function staleValues(form: MerchantForm, productCode: ProductCode, labelsFrom?: ProductCode): string[] {
  const after = reconcile(form, productCode)
  const source = processApiFields(fetchMerchantAttributes(labelsFrom ?? productCode)).fields
  const labels = new Map(source.map((f) => [f.key, f.label]))
  const out: string[] = []
  for (const [k, v] of Object.entries(form.attrs ?? {})) if (v && !(after.attrs ?? {})[k]) out.push(labels.get(k) ?? k)
  for (const k of allConfigKeys()) if (CORE_KEYS.has(k) && readValue(form, k) && readValue(form, k) !== 'false' && !readValue(after, k)) out.push(labels.get(k) ?? k)
  const docsLost = (form.docs ?? []).filter((d) => !(after.docs ?? []).some((x) => x.id === d.id))
  docsLost.forEach((d) => out.push(d.type))
  return out
}

/** Final shape sent to the Checker: reconciled values plus the scheme selection and product code. */
export function finalizeForm(form: MerchantForm, productCode: ProductCode): MerchantForm {
  const next = reconcile(form, productCode)
  const pending = next.legacyPending && (next.legacyPending.card || next.legacyPending.qr) ? next.legacyPending : undefined
  const schemes = SCHEMES.filter((s) => (next.schemes ?? []).includes(s)) as string[]
  return { ...next, schemes, legacyPending: pending, productCode, scheme: acquirersLabel({ schemes, legacyPending: pending }) }
}

/* =====================================================================
   Validation — only fields that apply
   ===================================================================== */

export function validateFields(list: Attribute[], form: MerchantForm): Record<string, string> {
  const e: Record<string, string> = {}
  for (const a of list) {
    const v = readValue(form, a.key).trim()
    if (a.type === 'boolean' || a.type === 'yesno' || a.type === 'schemes') continue
    if (a.type === 'sic') {
      if (!v) e[a.key] = form.nature && a.mandatory ? `“${form.nature}” is a pre-SIC business description — select an SIC code` : a.mandatory ? 'Select an SIC code' : ''
      else if (!findSic(v)) e[a.key] = `SIC code ${v} is not in the catalogue`
      if (!e[a.key]) delete e[a.key]
      continue
    }
    if (a.fetchFrom && !v) {
      if (readValue(form, a.fetchFrom).trim() && !check('ibanOrWallet', readValue(form, a.fetchFrom).trim(), form)) e[a.key] = `${a.label} has not been fetched for this account yet`
      continue
    }
    if (a.mandatory && !v) { e[a.key] = 'This field is required'; continue }
    // A stored value that is no longer an option (e.g. a legacy Merchant Type) is kept as is, but must be re-chosen to resubmit.
    if (v && a.type === 'select' && a.options && !a.options.includes(v)) { e[a.key] = `“${v}” is no longer a ${a.label} option — select a current one`; continue }
    if (v && a.validator) {
      const msg = check(a.validator, v, form)
      if (msg) e[a.key] = msg
    }
  }
  return e
}

function check(k: ValidatorKey, v: string, form: MerchantForm): string {
  switch (k) {
    case 'email': return /^\S+@\S+\.\S+$/.test(v) ? '' : 'Enter a valid email'
    case 'cnic': return /^\d{5}-\d{7}-\d$/.test(v) ? '' : 'CNIC must be 13 digits, format 00000-0000000-0'
    case 'mobile': return /^03\d{9}$/.test(v.replace(/[-\s]/g, '')) ? '' : 'Mobile number must be 11 digits starting with 03'
    case 'phone': return /^\d{7,15}$/.test(v.replace(/[-\s]/g, '')) ? '' : 'Telephone number must be 7–15 digits'
    case 'nonNegative': return v !== '' && Number(v) >= 0 ? '' : 'Must be 0 or more'
    case 'percent': return v !== '' && Number(v) >= 0 && Number(v) <= 100 ? '' : 'Must be a percentage between 0 and 100'
    case 'lat': return Number(v) >= -90 && Number(v) <= 90 && v.trim() !== '' ? '' : 'Latitude must be between -90 and 90'
    case 'lon': return Number(v) >= -180 && Number(v) <= 180 && v.trim() !== '' ? '' : 'Longitude must be between -180 and 180'
    case 'url': return /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(v) ? '' : 'Enter a valid website, e.g. www.example.pk'
    case 'pastDate': return v <= today() ? '' : 'Date cannot be in the future'
    case 'issueDate': {
      if (v > today()) return 'Issuance date cannot be in the future'
      const exp = readValue(form, 'cnicExpiry')
      return exp && v >= exp ? 'Issuance date must be before the expiry date' : ''
    }
    case 'expiryDate': {
      const iss = readValue(form, 'cnicIssuance')
      return iss && v <= iss ? 'Expiry date must be after the issuance date' : ''
    }
    case 'iban': return /^PK\d{2}[A-Z]{4}\d{16}$/.test(v.replace(/\s/g, '').toUpperCase()) ? '' : 'IBAN must be 24 characters, e.g. PK00BAHL0000000000000000'
    case 'ibanOrWallet': {
      const s = v.replace(/[\s-]/g, '').toUpperCase()
      return /^PK\d{2}[A-Z]{4}\d{16}$/.test(s) || /^03\d{9}$/.test(s) ? '' : 'Enter a 24-character IBAN (PK00BAHL…) or an 11-digit wallet number starting 03'
    }
    case 'cif': return /^\d{6,10}$/.test(v) ? '' : 'Enter the 6–10 digit customer ID (CIF)'
    case 'min1': return Number(v) >= 1 && Number.isInteger(Number(v)) ? '' : 'Must be a whole number of 1 or more'
    case 'positive': return Number(v) > 0 ? '' : 'Must be greater than 0'
    case 'interval': return Number(v) >= 5 && Number(v) <= 1440 ? '' : 'Interval must be between 5 and 1,440 minutes'
    case 'mdr': {
      const n = Number(v)
      if (readValue(form, 'mdrType') === 'Percentage') return n > 0 && n <= 5 ? '' : 'Percentage MDR must be above 0 and at most 5'
      return n >= 0 && n <= 10000 ? '' : 'Flat MDR must be between PKR 0 and 10,000'
    }
    case 'alias': {
      const t = readValue(form, 'aliasType')
      if (t === 'Mobile Number') return /^03\d{2}-?\d{7}$/.test(v) ? '' : 'Mobile alias format 03XX-XXXXXXX'
      if (t === 'CNIC') return /^\d{5}-\d{7}-\d$/.test(v) ? '' : 'CNIC alias format 00000-0000000-0'
      if (t === 'Email') return /^\S+@\S+\.\S+$/.test(v) ? '' : 'Enter a valid email alias'
      if (t === 'IBAN') return /^PK\d{2}[A-Z]{4}\d{16}$/.test(v.replace(/\s/g, '').toUpperCase()) ? '' : 'IBAN alias must be 24 characters'
      return ''
    }
  }
}

export const isValidValue = (k: ValidatorKey, v: string, form: MerchantForm) => !check(k, v, form)
const today = () => new Date().toISOString().slice(0, 10)

/**
 * Simulated account-title lookup — no bank API is called. A known demo IBAN returns that merchant's
 * name; any other valid IBAN or wallet returns the payee name. Upper-cased like a core-banking title.
 */
export function simulateAccountTitle(form: MerchantForm, known: { iban: string; name: string }[]): string {
  const acct = form.iban.replace(/[\s-]/g, '').toUpperCase()
  if (!isValidValue('ibanOrWallet', acct, form)) return ''
  const hit = known.find((m) => m.iban.toUpperCase() === acct)
  return (hit?.name || form.payee || form.merchantName || '').trim().toUpperCase()
}

/** "5411 – Grocery Stores" for an SIC-coded record; the stored description, marked, for a pre-SIC record. */
export function natureLabel(x: { sicCode?: string; sicDescription?: string; nature?: string }): string {
  if (x.sicCode) return `${x.sicCode} – ${x.sicDescription || findSic(x.sicCode)?.description || ''}`
  return x.nature ? `${x.nature} (no SIC code)` : ''
}

/** Mandatory documents for a stored form under its own product code (used by risk flags). */
export function requiredDocsFor(form: MerchantForm): string[] {
  const m = migrateForm(form)
  return pipelineFor(m, effectiveProductCode(m)).requiredDocs
}
export function missingDocsFor(form: MerchantForm): string[] {
  return requiredDocsFor(form).filter((t) => !(form.docs ?? []).some((d) => d.type === t))
}

/* =====================================================================
   Provisional configurations (per product code)
   ===================================================================== */

const opts = (xs: string[]) => xs.map((fillerName) => ({ fillerName }))
/** Merchant Type options on the source Add Merchant screen. Legal entity is a separate field. */
export const MERCHANT_TYPES = ['Utility', 'E-commerce', 'Biller', 'Proximity']
export const LEGAL_ENTITIES = ['Sole Proprietor', 'Partnership', 'Private Limited', 'Public Limited', 'NGO / Trust']
/** Legal entities registered with the SECP (incorporated companies). */
export const COMPANY_ENTITIES = ['Private Limited', 'Public Limited']
export const isCompany = (legalEntity?: string) => COMPANY_ENTITIES.includes(legalEntity ?? '')
/** RAAST-QR dropdowns: the first value is the default shown on the source screen; the rest are assumptions. */
export const QR_SETTLEMENT_TYPES = ['Instant', 'T+1', 'T+2', 'Weekly']
export const QR_ALIAS_TYPES = ['TILL_CODE', 'Mobile Number', 'CNIC', 'Email', 'IBAN']

const S1 = { stepNo: 1, stepName: 'Merchant Information' }
const S2 = { stepNo: 2, stepName: 'Account Information' }
const S3 = { stepNo: 3, stepName: 'Business Information' }
const show = { isDisplay: true }

const COMMON: RawAttribute[] = [
  // Step 1 follows the source Add Merchant screen, two columns, row by row.
  { ...S1, ...show, fieldName: 'parent', displayName: 'Parent Merchant', dataType: 'lookup', displayOrder: 1, isMandatory: false, placeholder: 'Parent Merchant' },
  { ...S1, ...show, fieldName: 'schemes', displayName: 'Scheme', dataType: 'schemes', displayOrder: 2, isMandatory: true, placeholder: 'Select Scheme' },
  { ...S1, ...show, fieldName: 'merchantName', displayName: 'Merchant Name', dataType: 'text', displayOrder: 3, isMandatory: true, placeholder: 'Merchant Name' },
  { ...S1, ...show, fieldName: 'dba', displayField: 'Doing Business As', dataType: 'text', displayOrder: 4, isMandatory: true, placeholder: 'Doing Business As' },
  // Nature Of Business is an SIC code (US SIC 1987, four-digit) chosen from a searchable catalogue. Distinct from MCC.
  { ...S1, ...show, fieldName: 'sicCode', displayName: 'Nature Of Business', dataType: 'sic', displayOrder: 5, isMandatory: true, placeholder: 'Search SIC code or industry' },
  { ...S1, ...show, fieldName: 'merchantType', displayName: 'Merchant Type', dataType: 'select', displayOrder: 6, isMandatory: true, registrationData: opts(MERCHANT_TYPES), placeholder: 'Select Merchant Type' },
  { ...S1, ...show, fieldName: 'ntnFlag', displayField: 'Is NTN?', dataType: 'yesno', displayOrder: 7, isMandatory: true },
  { ...S1, ...show, fieldName: 'cnic', displayName: 'CNIC', dataType: 'text', displayOrder: 8, isMandatory: true, validator: 'cnic', placeholder: '00000-0000000-0' },
  { ...S1, ...show, fieldName: 'cnicExpiry', displayName: 'Merchant CNIC/NTN Expiry Date', dataType: 'date', displayOrder: 9, isMandatory: true, placeholder: 'yyyy-mm-dd' },
  { ...S1, ...show, fieldName: 'contact', displayName: 'Contact Number', dataType: 'text', displayOrder: 10, isMandatory: true, validator: 'mobile', placeholder: '03XXXXXXXXX' },
  { ...S1, ...show, fieldName: 'email', displayName: 'Email Address', dataType: 'email', displayOrder: 11, isMandatory: false, validator: 'email', placeholder: 'Email Address' },
  { ...S1, ...show, fieldName: 'signatory', displayField: 'Name of Authorized Signatory / Proprietor', dataType: 'text', displayOrder: 12, isMandatory: true, placeholder: 'Name of Authorized Signatory / Proprietor' },
  { ...S1, ...show, fieldName: 'limitType', displayName: 'Limit Type', dataType: 'select', displayOrder: 13, isMandatory: true, registrationData: opts(['Micro', 'Small', 'Registered']), placeholder: 'Select Limit Type' },
  // Is NTN? = Yes keeps the existing conditional NTN identity field; it follows Limit Type so the source row order is unchanged.
  { ...S1, ...show, fieldName: 'ntn', displayName: 'NTN Number', dataType: 'text', displayOrder: 14, isMandatory: true, attributePrefix: 'ntnFlag-true', placeholder: '0000000-0' },
]

/**
 * RAAST-QR steps 2 and 3 — exact field order from the source KYC screens (two columns, row by row).
 * Labels follow the screens. Options beyond the screen defaults (Instant, TILL_CODE, No) are assumptions.
 */
const QR_STEPS: RawAttribute[] = [
  { ...S2, ...show, fieldName: 'payee', displayName: 'Payee’s Name / Merchant Cheque Beneficiary', dataType: 'text', displayOrder: 1, isMandatory: true, placeholder: 'Payee’s Name / Merchant Cheque Beneficiary' },
  { ...S2, ...show, fieldName: 'branch', displayName: 'Payee Branch Code', dataType: 'text', displayOrder: 2, isMandatory: true, placeholder: 'Payee Branch Code' },
  { ...S2, ...show, fieldName: 'iban', displayName: 'Iban Account Or Wallet Number', dataType: 'text', displayOrder: 3, isMandatory: true, validator: 'ibanOrWallet', placeholder: 'Iban Account Or Wallet Number' },
  { ...S2, ...show, fieldName: 'virtualIban', displayName: 'Is Virtual IBAN ?', dataType: 'yesno', displayOrder: 4, isMandatory: true, readOnly: true },
  { ...S2, ...show, fieldName: 'accountTitle', displayName: 'Account Title', dataType: 'text', displayOrder: 5, isMandatory: false, readOnly: true, fetchFrom: 'iban', placeholder: 'Account Title' },

  { ...S3, ...show, fieldName: 'revenue', displayName: 'Expected Monthly Revenue', dataType: 'number', displayOrder: 1, isMandatory: true, placeholder: 'Expected Monthly Revenue' },
  { ...S3, ...show, fieldName: 'city', displayName: 'City', dataType: 'select', displayOrder: 2, isMandatory: true, registrationData: opts(CITIES), placeholder: 'Select City' },
  { ...S3, ...show, fieldName: 'settlement', displayName: 'Settlement Type', dataType: 'select', displayOrder: 3, isMandatory: true, registrationData: opts(QR_SETTLEMENT_TYPES), defaultValue: 'Instant' },
  { ...S3, ...show, fieldName: 'mdrType', displayName: 'Mdr Type', dataType: 'select', displayOrder: 4, isMandatory: true, registrationData: opts(['Percentage', 'Flat']), placeholder: 'Select Mdr Type' },
  { ...S3, ...show, fieldName: 'mdrValue', displayName: 'Mdr Value', dataType: 'number', displayOrder: 5, isMandatory: true, validator: 'mdr', placeholder: 'Mdr Value' },
  { ...S3, ...show, fieldName: 'address', displayName: 'Business Address', dataType: 'text', displayOrder: 6, isMandatory: true, placeholder: 'Business Address' },
  { ...S3, ...show, fieldName: 'aliasType', displayName: 'Alias Type', dataType: 'select', displayOrder: 7, isMandatory: true, registrationData: opts(QR_ALIAS_TYPES), defaultValue: 'TILL_CODE' },
  { ...S3, ...show, fieldName: 'legalEntity', displayName: 'Legal Entity', dataType: 'select', displayOrder: 8, isMandatory: false, registrationData: opts(LEGAL_ENTITIES), placeholder: 'Select Legal Entity' },
  { ...S3, ...show, fieldName: 'status', displayName: 'Status', dataType: 'select', displayOrder: 9, isMandatory: true, registrationData: opts(['Active', 'Inactive']), defaultValue: 'Active' },
]

/*
 * Card schemes (Mastercard, VISA, PayPak, UPI → product code POS): the seven KYC steps from the source
 * screens, two columns, row by row. Step names are not shown on the screens and are descriptive labels.
 * Dropdown options other than the defaults shown on the screens are assumptions (see YES_NO etc. below).
 */
const P1 = { stepNo: 1, stepName: 'Slip Settings' }
const P2 = { stepNo: 2, stepName: 'Merchant Information' }
const P3 = { stepNo: 3, stepName: 'Business Information' }
const P4 = { stepNo: 4, stepName: 'KYC Information' }
const P5 = { stepNo: 5, stepName: 'Payee Information' }
const P6 = { stepNo: 6, stepName: 'Settlement' }
const P7 = { stepNo: 7, stepName: 'Additional Features' }
/** Backend-style step holding only auto-settlement dependents: excluded, shown on step 6 when enabled. */
const P8 = { stepNo: 20, stepName: 'Auto Settlement Schedule' }

const YES_NO = ['Yes', 'No']
export const GENDERS = ['Male', 'Female', 'Other']
export const PREMISES_STATUSES = ['Owned', 'Rented', 'Leased']
export const REGIONS = ['North', 'Central', 'South']
export const PAYMENT_MODES = ['IBFT', 'Funds Transfer', 'Cheque']
export const PAYMENT_METHODS = ['Chip & PIN (EMV)', 'Contactless (NFC)', 'Magnetic Stripe', 'Manual Key Entry', 'Pre-Authorization', 'Refund']

let order = 0
const at = (step: { stepNo: number; stepName: string }, fieldName: string, displayName: string, dataType: DataType, isMandatory: boolean, more: Partial<RawAttribute> = {}): RawAttribute =>
  ({ ...step, ...show, fieldName, displayName, dataType, displayOrder: ++order, isMandatory, placeholder: dataType === 'select' ? `Select ${displayName}` : displayName, ...more })

const partner = (n: number): RawAttribute[] => [
  at(P4, `partner${n}Name`, `Name of Proprietor / Partner / Director (${n})`, 'text', false),
  at(P4, `partner${n}Cnic`, `CNIC of Proprietor / Partner / Director (${n})`, 'text', false, { validator: 'cnic', placeholder: '00000-0000000-0' }),
  at(P4, `partner${n}Mobile`, `Mobile Number of Proprietor / Partner / Director (${n})`, 'text', false, { validator: 'mobile', placeholder: '03XXXXXXXXX' }),
]

const CARD_KYC: RawAttribute[] = [
  // Step 1
  at(P1, 'enableMerchantSlip', 'Enable Merchant Slip', 'yesno', true, { defaultValue: 'true' }),
  at(P1, 'enableCustomerSlip', 'Enable Customer Slip', 'yesno', true, { defaultValue: 'true' }),
  // Step 2
  at(P2, 'parent', 'Parent Merchant', 'lookup', false),
  at(P2, 'schemes', 'Scheme', 'schemes', true, { placeholder: 'Select Scheme' }),
  at(P2, 'merchantName', 'Merchant Name', 'text', true),
  at(P2, 'gender', 'Gender', 'select', false, { registrationData: opts(GENDERS) }),
  at(P2, 'dob', 'Date Of Birth', 'date', false, { validator: 'pastDate' }),
  at(P2, 'placeOfBirth', 'Place Of Birth', 'text', false),
  at(P2, 'fatherName', 'Father Name', 'text', false),
  at(P2, 'maidenName', 'Maiden Name', 'text', false),
  at(P2, 'dba', 'Doing Business As', 'text', true),
  at(P2, 'establishedSince', 'Established Since', 'date', false, { validator: 'pastDate' }),
  at(P2, 'website', 'Website', 'text', false, { validator: 'url' }),
  at(P2, 'premisesStatus', 'Premises Status', 'select', false, { registrationData: opts(PREMISES_STATUSES) }),
  at(P2, 'merchantSpecificData', 'Merchant Specific Data', 'text', false),
  at(P2, 'residentialAddress', 'Residential Address', 'text', true),
  at(P2, 'address', 'Business Address', 'text', true),
  at(P2, 'region', 'Region', 'select', false, { registrationData: opts(REGIONS) }),
  at(P2, 'city', 'City', 'select', true, { registrationData: opts(CITIES) }),
  at(P2, 'contact', 'Contact Number', 'text', true, { validator: 'mobile', placeholder: '03XXXXXXXXX' }),
  at(P2, 'email', 'Email Address', 'email', false, { validator: 'email' }),
  at(P2, 'rmCellNumber', 'Rm Cell Number', 'text', false, { validator: 'mobile', placeholder: '03XXXXXXXXX' }),
  // Step 3
  at(P3, 'outlets', 'Number Of Outlets', 'number', false, { validator: 'min1' }),
  at(P3, 'tills', 'Number Of Tills', 'number', false, { validator: 'min1' }),
  at(P3, 'tidReq', 'TId Req', 'number', false, { validator: 'min1' }),
  at(P3, 'psoZeroMdr', 'Is PSO Merchant For 0 MDR ?', 'select', false, { registrationData: opts(YES_NO) }),
  at(P3, 'latitude', 'Geographical Coordinates (Latitude)', 'number', true, { validator: 'lat', placeholder: 'e.g. 24.8607' }),
  at(P3, 'longitude', 'Geographical Coordinates (Longitude)', 'number', true, { validator: 'lon', placeholder: 'e.g. 67.0011' }),
  at(P3, 'keyMerchant', 'Key Merchant', 'select', false, { registrationData: opts(YES_NO) }),
  at(P3, 'salesOfficerCode', 'Sales Officer Code', 'text', false),
  at(P3, 'sicCode', 'Nature Of Business', 'sic', true, { placeholder: 'Search SIC code or industry' }),
  at(P3, 'otherNature', 'Other Nature Of Business', 'text', false),
  at(P3, 'legalEntity', 'Legal Entity', 'select', false, { registrationData: opts(LEGAL_ENTITIES) }),
  at(P3, 'otherLegalEntity', 'Other Legal Entity', 'text', false),
  at(P3, 'ntn', 'National Tax Number', 'text', false),
  at(P3, 'dailyTurnover', 'Daily Turnover', 'number', true, { validator: 'positive' }),
  at(P3, 'manualKeyedIn', 'Manual Kayed In', 'yesno', true, { defaultValue: 'false' }),
  at(P3, 'deviation', 'Deviation', 'text', false),
  at(P3, 'relationship', 'Any Relationship as Merchant Establishment', 'text', false),
  // Step 4
  at(P4, 'ntnFlag', 'Is NTN?', 'yesno', true),
  at(P4, 'signatory', 'Name of Authorized Signatory / Proprietor', 'text', true),
  at(P4, 'cnic', 'CNIC', 'text', true, { validator: 'cnic', placeholder: '00000-0000000-0' }),
  at(P4, 'cnicIssuance', 'Cnic Issuance Date', 'date', true, { validator: 'issueDate' }),
  at(P4, 'cnicExpiry', 'Merchant CNIC/NTN Expiry Date', 'date', true, { validator: 'expiryDate' }),
  at(P4, 'signatoryNumber', 'Authorized Signatory / Proprietor / Partner / Director Number', 'text', true, { validator: 'mobile', placeholder: '03XXXXXXXXX' }),
  at(P4, 'smsNotification', 'SMS Notification', 'select', true, { registrationData: opts(YES_NO) }),
  ...partner(1), ...partner(2), ...partner(3), ...partner(4),
  at(P4, 'otherSignatory', 'Other Signatory', 'text', false),
  at(P4, 'otherSignatoryCnic', 'Other Signatory Cnic', 'text', false, { validator: 'cnic', placeholder: '00000-0000000-0' }),
  at(P4, 'otherSignatoryMobile', 'Other Signatory Mobile Number', 'text', false, { validator: 'mobile', placeholder: '03XXXXXXXXX' }),
  at(P4, 'contactPersonName', 'Contact Person Name', 'text', true),
  at(P4, 'contactPersonNumber', 'Contact Person Number', 'text', true, { validator: 'mobile', placeholder: '03XXXXXXXXX' }),
  at(P4, 'altMobileSms', 'Contact Person Alternate Mobile SMS Notification', 'select', true, { registrationData: opts(YES_NO) }),
  at(P4, 'altMobileNumber', 'Contact Person Alternate Mobile Number', 'text', false, { validator: 'mobile', placeholder: '03XXXXXXXXX' }),
  at(P4, 'altMobileSmsRequired', 'Contact Person Alternate Mobile Sms Notification Required', 'select', false, { registrationData: opts(YES_NO) }),
  // Step 5
  at(P5, 'payee', 'Payee\u2019s Name / Merchant Cheque Beneficiary', 'text', true),
  at(P5, 'bankName', 'Bank Name', 'select', true, { registrationData: opts(PAKISTAN_BANKS) }),
  at(P5, 'payeeBranch', 'Payee Branch', 'text', false),
  at(P5, 'branch', 'Payee Branch Code', 'text', true),
  at(P5, 'accountNumber', 'Account Number', 'text', false),
  at(P5, 'iban', 'Iban Account Or Wallet Number', 'text', true, { validator: 'ibanOrWallet' }),
  at(P5, 'paymentMode', 'Payee Payment Mode', 'select', true, { registrationData: opts(PAYMENT_MODES) }),
  at(P5, 'payeeAddress', 'Payee\u2019s Address', 'text', true),
  at(P5, 'payeeTelephone', 'Payee Telephone', 'text', false, { validator: 'phone' }),
  at(P5, 'ibftDirectCredit', 'IBFT Direct Credit', 'select', false, { registrationData: opts(YES_NO) }),
  at(P5, 'centralPay', 'Central Pay', 'select', false, { registrationData: opts(YES_NO) }),
  at(P5, 'appUsername', 'Merchant App Authorized Username', 'text', false),
  at(P5, 'appMobile', 'Merchant App Authorized Mobile Number', 'text', false, { validator: 'mobile', placeholder: '03XXXXXXXXX' }),
  // Step 6 — auto settlement; the schedule appears only when enabled (source autoSettled logic).
  at(P6, 'autoSettled', 'Enable Auto Settlement', 'yesno', false, { defaultValue: 'false' }),
  at(P8, 'autoSettlementTime', 'Auto Settlement Time', 'time', true, { attributePrefix: 'autoSettled-true' }),
  at(P8, 'occurence', 'Occurrence', 'select', true, { attributePrefix: 'autoSettled-true', registrationData: opts(['Daily', 'Hourly', 'Interval']) }),
  at(P8, 'intervalMinutes', 'Interval (minutes)', 'number', true, { attributePrefix: 'occurence-Interval', validator: 'interval' }),
  // Step 7
  at(P7, 'enableAdditionalFeatures', 'Enable Additional Features', 'yesno', true, { defaultValue: 'false' }),
  at(P7, 'splitMdr', 'Split MDR', 'yesno', true, { defaultValue: 'false' }),
  at(P7, 'defaultMdr', 'Default MDR (DEF) %', 'number', true, { validator: 'percent' }),
  at(P7, 'intlAllowed', 'International Transaction Allowed', 'select', true, { registrationData: opts(YES_NO) }),
  at(P7, 'hoMdr', 'Head Office MDR (DEF) %', 'number', true, { validator: 'percent', defaultValue: '0' }),
  at(P7, 'bankCommission', 'Bank Commission', 'number', true, { validator: 'nonNegative', defaultValue: '0.1' }),
  at(P7, 'trxAmountLimit', 'Trx Amount Limit', 'number', false, { validator: 'positive' }),
  at(P7, 'leadDetails', 'Lead Details', 'text', false),
  at(P7, 'status', 'Status', 'select', true, { registrationData: opts(['Active', 'Inactive']), defaultValue: 'Active' }),
  at(P7, 'leadReference', 'Lead Reference', 'text', false),
  at(P7, 'paymentMethods', 'Payment Methods', 'paymentMethods', true, { span: 2, registrationData: opts(PAYMENT_METHODS) }),
]

/*
 * RAAST-QR + card(s) (product code `all`): the seven card steps carry every field the two configurations share,
 * once. The RAAST-QR fields the card steps do not have are appended as two further steps. The source does not
 * give the combined order, so this order is PROVISIONAL: RAAST-QR step 1–2 fields, then step 3 fields, in
 * their standalone order.
 */
const CARD_KEYS = new Set(CARD_KYC.map((a) => a.fieldName))
const M8 = { stepNo: 8, stepName: 'RAAST-QR Merchant & Account' }
const M9 = { stepNo: 9, stepName: 'RAAST-QR Business' }
const QR_ONLY: RawAttribute[] = [...COMMON, ...QR_STEPS]
  .filter((a) => !CARD_KEYS.has(a.fieldName))
  .map((a, i) => ({ ...a, ...(a.stepNo <= 2 ? M8 : M9), displayOrder: i + 1 }))

/** Provisional merchantAttributes per product code. */
export const MERCHANT_ATTRIBUTES: Record<ProductCode, RawAttribute[]> = {
  // Exactly three steps: Merchant Information, then the source RAAST-QR KYC steps 2 and 3. No document stage.
  'RAAST-QR': [...COMMON, ...QR_STEPS],
  // Seven KYC steps for any one or more card schemes (Mastercard, VISA, PayPak, UPI). No document stage.
  POS: CARD_KYC,
  // Nine steps: the seven card steps, then the RAAST-QR-only fields.
  all: [...CARD_KYC, ...QR_ONLY],
}
