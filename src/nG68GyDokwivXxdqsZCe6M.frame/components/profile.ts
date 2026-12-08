import type { MerchantRequest } from '../../shared/mms/workflow'
import { isCompany } from '../../shared/mms/onboarding'

/**
 * Extended merchant profile for the 7-step Checker Returned review. The Maker's form holds the
 * core fields; the rest are derived deterministically from them for the demo (synthetic values).
 */
export function profileOf(req: MerchantRequest) {
  const f = req.form
  const h = [...req.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 7)
  const pick = <T,>(xs: T[], k = 0) => xs[(h + k) % xs.length]
  const first = f.signatory.split(' ')[0] || 'Ahmed'
  const last = f.signatory.split(' ').slice(1).join(' ') || 'Raza'
  const province = PROVINCE[f.city] ?? 'Punjab'
  const acct = f.iban.replace(/\s/g, '').slice(-14)
  const revenue = Number(f.revenue || 0)
  // Company-only details follow the legal entity, not the Merchant Type.
  const company = isCompany(f.legalEntity)
  return {
    title: pick(['Mr.', 'Ms.', 'Mrs.']),
    dob: `19${70 + (h % 25)}-${String((h % 12) + 1).padStart(2, '0')}-${String((h % 27) + 1).padStart(2, '0')}`,
    placeOfBirth: f.city || 'Lahore',
    fatherName: `${pick(['Muhammad', 'Abdul', 'Ghulam', 'Syed'], 1)} ${last}`,
    motherName: `${pick(['Shazia', 'Rubina', 'Nasreen', 'Farzana'], 2)} ${last}`,
    establishmentDate: `20${String(5 + (h % 18)).padStart(2, '0')}-0${(h % 9) + 1}-15`,
    province,
    location: `${pick(['Main Market', 'Saddar', 'Mall Road', 'Blue Area', 'Gulberg III'], 3)}, ${f.city}`,
    residentialAddress: `House ${(h % 300) + 12}, Street ${(h % 40) + 3}, ${pick(['DHA Phase 5', 'Model Town', 'Gulshan-e-Iqbal', 'F-10/2', 'Johar Town'], 4)}, ${f.city}`,
    region: REGION[province] ?? 'Central',
    fax: `042-${String(35700000 + h * 13).slice(0, 8)}`,
    outlets: (h % 4) + 1,
    annualRevenue: revenue * 12,
    businessType: f.legalEntity || 'Sole Proprietor',
    registrationNo: f.registrationNo || (company ? `SECP-${String(10000 + h * 7).slice(0, 6)}` : 'N/A'),
    mcc: MCC[f.nature] ?? '5999',
    classification: revenue > 3000000 ? 'Large Merchant' : revenue > 1000000 ? 'Medium Merchant' : 'Small Merchant',
    kycStatus: req.risk.length ? 'Enhanced Due Diligence' : 'Simplified Due Diligence',
    riskProfile: req.risk.length ? 'High' : pick(['Low', 'Medium'], 5),
    proprietors: [
      { name: f.signatory || `${first} ${last}`, cnic: f.cnic, expiry: f.cnicExpiry, share: f.legalEntity === 'Partnership' ? 60 : 100, mobile: f.contact, role: f.legalEntity === 'Partnership' ? 'Partner' : 'Proprietor' },
      ...(f.legalEntity === 'Partnership' || company
        ? [{ name: `${pick(['Fahad', 'Saima', 'Imran', 'Rabia'], 6)} ${last}`, cnic: `35202-${String(4400000 + h * 17).slice(0, 7)}-${(h % 9) + 1}`, expiry: '2030-03-31', share: 40, mobile: `0301-${String(2200000 + h * 41).slice(0, 7)}`, role: 'Partner' }]
        : []),
    ],
    otherSignatory: company ? `${pick(['Kashif', 'Nadia', 'Tariq'], 7)} ${last}` : '',
    otherSignatoryContact: company ? `0322-${String(7100000 + h * 29).slice(0, 7)}` : '',
    bankName: f.iban.toUpperCase().includes('BAHL') ? 'Bank AL Habib Limited' : 'Bank AL Habib Limited',
    accountNumber: acct,
    virtualIbanNo: f.virtualIban ? `PK00BAHLV${acct.slice(-15)}` : '',
    payeeMobile: f.contact,
    settlementFrequency: f.settlement === 'Weekly' ? 'Weekly' : 'Daily',
    settlementMode: 'IBFT to own account',
    perTxnLimit: revenue > 3000000 ? 500000 : 200000,
    dailyLimit: revenue > 3000000 ? 2500000 : 1000000,
    monthlyLimit: Math.max(revenue * 2, 2000000),
    cutoff: '18:00',
    reserve: req.risk.length ? 5 : 0,
  }
}

const PROVINCE: Record<string, string> = { Lahore: 'Punjab', Faisalabad: 'Punjab', Multan: 'Punjab', Rawalpindi: 'Punjab', Sialkot: 'Punjab', Karachi: 'Sindh', Islamabad: 'Islamabad Capital Territory', Peshawar: 'Khyber Pakhtunkhwa' }
const REGION: Record<string, string> = { Punjab: 'Central', Sindh: 'South', 'Islamabad Capital Territory': 'North', 'Khyber Pakhtunkhwa': 'North' }
const MCC: Record<string, string> = { Restaurant: '5812 — Eating places', Retail: '5311 — Department stores', Electronics: '5732 — Electronics', Pharmacy: '5912 — Drug stores', Services: '7299 — Misc. services', Apparel: '5651 — Clothing', Grocery: '5411 — Grocery stores', Automotive: '5533 — Auto parts' }
