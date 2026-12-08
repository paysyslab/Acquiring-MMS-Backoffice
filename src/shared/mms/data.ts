/* Synthetic, fictional sample data for the demo. No real merchants, accounts or people. */

const DBAS = [
  'Saffron Kitchen', 'Ravi Textiles', 'Indus Mobile Hub', 'Green Leaf Pharmacy', 'Shalimar Sweets', 'Margalla Auto Parts',
  'Blue Lotus Salon', 'Crescent Bookstore', 'Karakoram Outfitters', 'Pearl Grocers', 'Chenab Electronics', 'Mehran Bakers',
  'Falcon Courier Point', 'Lyallpur Fabrics', 'Nimbus Coffee Bar', 'Tulip Florist', 'Sapphire Optics', 'Gulberg Fitness',
  'Anarkali Handicrafts', 'Kohinoor Jewellers', 'Orchid Dental Care', 'Polo Sports Store', 'Zaitoon Restaurant', 'Cedar Furniture',
]
const CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Faisalabad', 'Multan', 'Rawalpindi', 'Peshawar', 'Sialkot']
const NAMES = ['Ahmed Raza', 'Sana Tariq', 'Bilal Hussain', 'Ayesha Malik', 'Usman Farooq', 'Hira Qureshi', 'Kamran Shah', 'Nida Javed', 'Faraz Iqbal', 'Maryam Aslam', 'Hamza Butt', 'Zara Siddiqui']
const NATURE = ['Restaurant', 'Retail', 'Electronics', 'Pharmacy', 'Services', 'Apparel', 'Grocery', 'Automotive']

const pad = (n: number, w: number) => String(n).padStart(w, '0')
const day = (i: number) => `${pad(((i * 3) % 27) + 1, 2)}-${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'][i % 6]}-2025`

export type Merchant = {
  mid: string; dba: string; name: string; cnic: string; ntn: string; iban: string; branch: string; email: string; mobile: string
  city: string; nature: string; type: string; status: string; created: string; terminals: number; scheme: string
  payee?: string; payeeAddress?: string; monthlyRevenue?: string; limitType?: string
  /** Scheme-based onboarding (absent on records created before it — those keep only `scheme`). */
  legalEntity?: string; registrationNo?: string
  /** SIC code (string) and description; absent on pre-SIC records, which keep only `nature`. */
  sicCode?: string; sicDescription?: string
  schemes?: string[]; productCode?: 'RAAST-QR' | 'POS' | 'all'; attrs?: Record<string, string>; legacyPending?: { card?: boolean; qr?: boolean }
}
export const MERCHANTS: Merchant[] = DBAS.map((dba, i) => ({
  mid: `10${pad(4501 + i * 37, 7)}`,
  dba,
  name: `${dba} (Pvt) Ltd`,
  cnic: `35202-${pad(1100000 + i * 48213, 7)}-${(i % 9) + 1}`,
  ntn: `${pad(4100000 + i * 731, 7)}-${i % 9}`,
  iban: `PK00BAHL${pad(3100000000 + i * 1234567, 16)}`,
  branch: pad(101 + i * 7, 4),
  email: `${dba.toLowerCase().replace(/[^a-z]/g, '').slice(0, 10)}@example.pk`,
  mobile: `0300-${pad(1000000 + i * 31337, 7)}`,
  city: CITIES[i % CITIES.length],
  nature: NATURE[i % NATURE.length],
  type: i % 3 === 0 ? 'Corporate' : i % 3 === 1 ? 'SME' : 'Individual',
  status: i % 7 === 3 ? 'Inactive' : i % 9 === 5 ? 'Blocked' : 'Active',
  created: day(i),
  terminals: (i % 4) + 1,
  scheme: i % 2 ? 'QR + POS' : 'POS',
  payee: NAMES[i % NAMES.length], payeeAddress: CITIES[i % CITIES.length], monthlyRevenue: String(650000 + (i % 7) * 175000), limitType: 'Micro',
}))

export type TerminalRow = { tid: string; mid: string; dba: string; serial: string; model: string; status: string; location: string; type?: string
  /** Payment method and its method-specific fields (POS / Raast QR / Soundbox). */
  method?: string; qrType?: string; aliasType?: string; alias?: string; soundboxSerial?: string; language?: string }
export const TERMINALS: TerminalRow[] = MERCHANTS.flatMap((m, i) =>
  Array.from({ length: m.terminals }).map((_, j) => ({
    tid: `BH${pad(60010 + i * 10 + j, 6)}`,
    mid: m.mid,
    dba: m.dba,
    serial: `SN${pad(882100 + i * 13 + j, 8)}`,
    model: ['Verifone V200c', 'PAX A920', 'Ingenico Move/5000', 'PAX S90'][(i + j) % 4],
    status: (i + j) % 6 === 4 ? 'Inactive' : 'Active',
    location: m.city,
  })),
)

export type ReturnedMerchant = Merchant & { returnedBy: string; returnedOn: string; comments: string; risk: string[] }
const COMMENTS = [
  'CNIC expiry date is past. Please update with valid document.',
  'IBAN title does not match merchant legal name.',
  'Business address incomplete — add area and postal code.',
  'NTN flag set to Yes but NTN number missing.',
  'Expected monthly revenue inconsistent with nature of business.',
]
export const RETURNED: ReturnedMerchant[] = MERCHANTS.slice(2, 9).map((m, i) => ({
  ...m,
  status: 'Returned',
  returnedBy: `checker.0${(i % 3) + 1}`,
  returnedOn: day(i + 4),
  comments: COMMENTS[i % COMMENTS.length],
  risk: [COMMENTS[i % COMMENTS.length], i % 2 ? 'Sanction screening: name partially matched — confirm identity.' : 'Account title mismatch flagged by core banking.'],
}))

export const VERIFY_FAILED = MERCHANTS.slice(10, 16).map((m, i) => ({
  ...m,
  reason: ['NADRA verification timeout', 'IBAN validation failed', 'Title fetch failed', 'CNIC record not found', 'Core banking unavailable', 'Duplicate CNIC'][i],
  attempts: (i % 3) + 1,
  lastAttempt: day(i + 2) + ' 1' + (i % 9) + ':2' + i,
}))

export const APP_PENDING = MERCHANTS.slice(12, 20).map((m, i) => ({
  ...m,
  appRef: `APP-${pad(77310 + i * 17, 6)}`,
  submitted: day(i + 1),
  channel: i % 2 ? 'BAHL Digital App' : 'Merchant Portal',
  status: 'Pending',
}))
export const APP_RETURNED = MERCHANTS.slice(4, 8).map((m, i) => ({
  ...m,
  appRef: `APP-${pad(76100 + i * 23, 6)}`,
  submitted: day(i + 3),
  channel: 'BAHL Digital App',
  status: 'Returned',
  comments: COMMENTS[(i + 2) % COMMENTS.length],
}))

export type Mpos = { serial: string; mid: string; dba: string; status: string; imported: string; model: string; tid?: string; updatedOn?: string; reasonCode?: string }
const MPOS_STATUS = ['Active', 'Active', 'Inactive', 'Blocked', 'Inventory', 'Active', 'Inventory']
export const MPOS: Mpos[] = Array.from({ length: 22 }).map((_, i) => {
  const status = MPOS_STATUS[i % MPOS_STATUS.length]
  const m = MERCHANTS[i % MERCHANTS.length]
  return { serial: `MP${pad(510200 + i * 7, 8)}`, mid: status === 'Inventory' ? '—' : m.mid, dba: status === 'Inventory' ? '—' : m.dba, status, imported: day(i), tid: status === 'Inventory' ? '' : (TERMINALS.find(t => t.mid === m.mid)?.tid ?? ''), updatedOn: status === 'Inventory' ? '' : day(i+1), reasonCode: '000', model: i % 2 ? 'Sunmi P2 Mini' : 'PAX D190' }
})

export const UPLOADED_FILES = Array.from({ length: 14 }).map((_, i) => ({
  id: `F-${pad(3301 + i, 5)}`,
  file: `merchant_onboarding_batch_${pad(i + 1, 2)}.xlsx`,
  uploadedBy: 'test.maker',
  uploadedOn: day(i) + ` 1${i % 9}:0${i % 6}`,
  total: 20 + ((i * 7) % 40),
  success: 18 + ((i * 5) % 30),
  failed: i % 4,
  status: i % 5 === 2 ? 'Processing' : i % 6 === 4 ? 'Failed' : 'Completed',
}))

export type P2M = {
  id: string; batch: string; mid: string; tid: string; dba: string; payee: string; payeeIban: string; sender: string; senderAcc: string
  amount: number; mdr: number; fed: number; tax: number; net: number; msgId: string; paymentId: string; stan: string; rrn: string
  billerId: string; billNo: string; channel: string; status: string; date: string; message: string
  mcc?: string; salesTaxValue?: string; salesTaxAmount?: number; withholdingTaxValue?: string; transactionType?: string; billDueDate?: string
}
export const P2M_TXNS: P2M[] = Array.from({ length: 28 }).map((_, i) => {
  const m = MERCHANTS[i % MERCHANTS.length]
  const amount = 450 + ((i * 1733) % 48000)
  const mdr = Math.round(amount * 0.008 * 100) / 100
  const fed = Math.round(mdr * 0.16 * 100) / 100
  const tax = Math.round(amount * 0.001 * 100) / 100
  const status = i % 9 === 4 ? 'Rejected' : i % 7 === 2 ? 'Pending' : 'Accepted'
  return {
    id: `TXN${pad(9100450 + i * 113, 9)}`,
    batch: `B${pad(2025030 + Math.floor(i / 6), 8)}`,
    mid: m.mid, tid: TERMINALS[i % TERMINALS.length].tid, dba: m.dba, payee: m.name, payeeIban: m.iban,
    sender: NAMES[i % NAMES.length], senderAcc: `PK00${['HABB', 'MEZN', 'UNIL', 'ALFH', 'BAHL'][i % 5]}${pad(9000000 + i * 4111, 12)}`,
    amount, mdr, fed, tax, net: Math.round((amount - mdr - fed - tax) * 100) / 100,
    msgId: `MSG${pad(55001 + i * 9, 10)}`, paymentId: `PAY${pad(820001 + i * 31, 10)}`,
    stan: pad(100231 + i * 17, 6), rrn: pad(503112000 + i * 271, 12),
    billerId: i % 3 === 0 ? `BLR${pad(400 + i, 4)}` : '—', billNo: i % 3 === 0 ? `INV-${pad(7700 + i, 5)}` : '—',
    channel: ['Raast QR', 'Static QR', 'Dynamic QR'][i % 3], status, date: day(i) + ` ${pad(9 + (i % 10), 2)}:${pad((i * 7) % 60, 2)}`,
    message: status === 'Rejected' ? 'Beneficiary account inactive' : status === 'Pending' ? 'Awaiting settlement' : 'Processed successfully',
  }
})
export const P2M_REJECTED = P2M_TXNS.slice(0, 9).map((t, i) => ({ ...t, status: 'Rejected', message: ['Beneficiary account inactive', 'Invalid IBAN checksum', 'Timeout from Raast', 'Account title mismatch'][i % 4] }))

export const SETTLEMENTS = P2M_TXNS.slice(3, 15).map((t, i) => ({
  ...t,
  payerBic: ['HABBPKKA', 'MEZNPKKA', 'UNILPKKA', 'ALFHPKKA'][i % 4],
  mcc: ['5812', '5311', '5732', '5912', '7230'][i % 5],
  raastStatus: i % 3 === 0 ? 'ACSC' : i % 3 === 1 ? 'PNDG' : 'RJCT',
  rtpStatus: i % 2 ? 'Completed' : 'Initiated',
  accountTitle: t.payee.toUpperCase(),
  reference: `REF-${pad(1200 + i * 11, 6)}`,
  settlement: i % 4 === 1 ? 'Paid' : 'Pending',
}))

export type Soundbox = { serial: string; imei: string; brand: string; model: string; mid: string; dba: string; tid: string; status: string; added: string; battery: string; network: string; updatedOn?: string }
export const SOUNDBOXES: Soundbox[] = Array.from({ length: 16 }).map((_, i) => {
  const m = MERCHANTS[(i * 2) % MERCHANTS.length]
  const unassigned = i % 5 === 3
  return {
    serial: `SB${pad(730010 + i * 9, 8)}`, imei: `35${pad(812345600000 + i * 1371, 13)}`,
    brand: i % 2 ? 'Paysound' : 'VoiceBox', model: i % 2 ? 'PS-Q2' : 'VB-4G Lite',
    mid: unassigned ? '—' : m.mid, dba: unassigned ? '—' : m.dba, tid: unassigned ? '—' : TERMINALS[i].tid,
    status: unassigned ? 'Inventory' : i % 7 === 2 ? 'Inactive' : 'Active', added: day(i),
    battery: `${60 + ((i * 7) % 40)}%`, network: i % 3 ? '4G' : 'Wi-Fi',
  }
})

export type MdrSlab = { min: number; max: number; type: string; value: number; minCap?: number; maxCap?: number }
export type MdrProfile = {
  id: string; name: string; settlement: number; type: string; value: number; status: string; created: string; slabs: MdrSlab[]
  /** Workflow fields (Maker → Checker). */
  operation?: string; updated?: string; comment?: string; reason?: string
}
export const MDR_PROFILES: MdrProfile[] = [
  { id: 'MDR-001', name: 'Retail Standard', settlement: 0, type: 'Percentage', value: 1.25, status: 'Active', created: day(1), slabs: [{ min: 0, max: 50000, type: 'Percentage', value: 1.25 }, { min: 50001, max: 500000, type: 'Percentage', value: 1.0 }] },
  { id: 'MDR-002', name: 'QR Zero MDR', settlement: 0, type: 'Flat', value: 0, status: 'Active', created: day(2), slabs: [{ min: 0, max: 999999, type: 'Flat', value: 0 }] },
  { id: 'MDR-003', name: 'Corporate Tier', settlement: 1000000, type: 'Percentage', value: 0.85, status: 'Active', created: day(3), slabs: [{ min: 0, max: 100000, type: 'Percentage', value: 0.95 }, { min: 100001, max: 9999999, type: 'Percentage', value: 0.75 }] },
  { id: 'MDR-004', name: 'Fuel Stations', settlement: 0, type: 'Flat', value: 15, status: 'Inactive', created: day(4), slabs: [{ min: 0, max: 99999, type: 'Flat', value: 15 }] },
  { id: 'MDR-005', name: 'SME Promo', settlement: 250000, type: 'Percentage', value: 0.6, status: 'Pending', created: day(5), operation: 'Add', updated: day(6), comment: 'Promotional rate for SME segment', slabs: [{ min: 0, max: 250000, type: 'Percentage', value: 0.6, minCap: 5, maxCap: 1500 }] },
  { id: 'MDR-006', name: 'Pharmacy Reduced', settlement: 0, type: 'Percentage', value: 0.9, status: 'Pending', created: day(7), operation: 'Update', updated: day(8), comment: 'Revised slab 2 rate', slabs: [{ min: 0, max: 75000, type: 'Percentage', value: 0.9, minCap: 5, maxCap: 600 }, { min: 75001, max: 750000, type: 'Percentage', value: 0.7, minCap: 10, maxCap: 4000 }] },
]

export type Campaign = {
  code: string; name: string; cardType: string; category: string; maxDiscount: number; budget: number; days: string[]; status: string
  startTime: string; endTime: string; validFrom: string; validTo: string; slabs: { min: number; max: number; pct: number }[]; tagged: string[]
  /** Workflow fields (Maker → Checker). */
  created?: string; operation?: string; comment?: string; checkerComment?: string; scheme?: string; desiredStatus?: string
}
export const CAMPAIGNS: Campaign[] = [
  { code: 'CMP-RMZ25', name: 'Ramzan Dining Offer', cardType: 'Chip Only', category: '5812 — Eating places and restaurants', maxDiscount: 2000, budget: 1500000, days: ['Fri', 'Sat', 'Sun'], status: 'Active', startTime: '18:00', endTime: '23:59', validFrom: '2025-03-01', validTo: '2025-03-31', slabs: [{ min: 1000, max: 5000, pct: 10 }, { min: 5001, max: 20000, pct: 15 }], tagged: [MERCHANTS[0].mid, MERCHANTS[10].mid, MERCHANTS[22].mid] },
  { code: 'CMP-BTS01', name: 'Back to School', cardType: 'NFC Only', category: '5311 — Department stores', maxDiscount: 1500, budget: 800000, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], status: 'Active', startTime: '09:00', endTime: '21:00', validFrom: '2025-04-01', validTo: '2025-04-30', slabs: [{ min: 2000, max: 15000, pct: 8 }], tagged: [MERCHANTS[7].mid, MERCHANTS[13].mid] },
  { code: 'CMP-WKD10', name: 'Weekend Grocery 10%', cardType: 'All', category: '5411 — Grocery stores and supermarkets', maxDiscount: 1000, budget: 500000, days: ['Sat', 'Sun'], status: 'Inactive', startTime: '00:00', endTime: '23:59', validFrom: '2025-01-15', validTo: '2025-02-15', slabs: [{ min: 500, max: 10000, pct: 10 }], tagged: [MERCHANTS[9].mid] },
  { code: 'CMP-FIT12', name: 'Fitness Month', cardType: 'Chip Only', category: '7941 — Commercial sports, athletic fields, and sports clubs', maxDiscount: 3000, budget: 300000, days: ['Mon', 'Wed', 'Fri'], status: 'Pending', startTime: '06:00', endTime: '22:00', validFrom: '2025-05-01', validTo: '2025-05-31', slabs: [{ min: 3000, max: 30000, pct: 12 }], tagged: [], created: '18-Apr-2025', operation: 'Add', comment: 'New fitness category campaign' },
  { code: 'CMP-EID25', name: 'Eid Apparel Offer', cardType: 'All', category: '5651 — Family clothing stores', maxDiscount: 2500, budget: 1200000, days: ['Thu', 'Fri', 'Sat', 'Sun'], status: 'Pending', startTime: '10:00', endTime: '23:00', validFrom: '2025-06-01', validTo: '2025-06-20', slabs: [{ min: 2000, max: 10000, pct: 10 }, { min: 10001, max: 40000, pct: 15 }], tagged: [], created: '22-May-2025', operation: 'Add', comment: 'Seasonal campaign, budget approved by Cards' },
]

export const VOIDABLE = Array.from({ length: 12 }).map((_, i) => {
  const t = TERMINALS[(i * 3) % TERMINALS.length]
  return {
    auth: pad(400120 + i * 37, 6), mid: t.mid, dba: t.dba, tid: t.tid, invoice: pad(1200 + i * 3, 6), card: `4${pad(1234 + i, 4)} **** **** ${pad(1000 + i * 77, 4)}`,
    amount: 1200 + ((i * 2311) % 38000), date: day(i) + ` ${pad(10 + (i % 9), 2)}:${pad((i * 13) % 60, 2)}`, rrn: pad(503998000 + i * 91, 12),
  }
})
export const VOID_REQUESTS = VOIDABLE.slice(0, 6).map((v, i) => ({ ...v, reqId: `VD-${pad(5501 + i, 5)}`, status: i % 3 === 0 ? 'Approved' : i % 3 === 1 ? 'Pending' : 'Rejected', reason: i % 3 === 2 ? 'Transaction already settled' : '' }))

export const REFUND_TXNS = VOIDABLE.slice(2, 10).map((v, i) => ({ ...v, type: i % 2 ? 'Shortcharge' : 'Refund', refundAmount: Math.round(v.amount * (i % 2 ? 0.1 : 1)) }))

export const REPRESENTATIVES = NAMES.slice(0, 8).map((n, i) => ({
  code: `SR-${pad(210 + i, 4)}`, name: n, cnic: `35201-${pad(2200000 + i * 5113, 7)}-${i + 1}`, mobile: `0321-${pad(4000000 + i * 2213, 7)}`, region: CITIES[i % CITIES.length], branch: pad(101 + i * 9, 4), status: i % 4 === 2 ? 'Pending' : 'Active', merchants: 3 + ((i * 5) % 17),
}))

const MONTHS: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' }
/** True when a sample date like "07-Mar-2025 10:12" falls within ISO from/to (either may be blank). */
export function inRange(sample: string, from: string, to: string) {
  const m = /^(\d{2})-([A-Za-z]{3})-(\d{4})/.exec(sample)
  if (!m) return !from && !to
  const iso = `${m[3]}-${MONTHS[m[2]] ?? '01'}-${m[1]}`
  return (!from || iso >= from) && (!to || iso <= to)
}

export const fmtPKR = (n: number) => n.toLocaleString('en-PK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export { CITIES, NAMES, NATURE }
