/**
 * Local spreadsheet parsing and validation for bulk uploads. Runs entirely in the browser.
 * Expected headers come from the supplied template workbooks themselves; row rules are
 * inferred from header names and are provisional (not confirmed against the source system).
 */
import * as XLSX from 'xlsx'
import { templateFiles } from './templateFiles'

export type BulkRecord = { row: number; values: string[]; errors: string[] }
export type BulkResult = { fileName: string; headers: string[]; expected: string[]; headerErrors: string[]; records: BulkRecord[] }

const norm = (s: string) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')

export function templateHeaders(template: string): string[] {
  const b64 = templateFiles[template]
  if (!b64) return []
  const wb = XLSX.read(b64, { type: 'base64' })
  const rows = XLSX.utils.sheet_to_json<string[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' })
  return (rows[0] ?? []).map((h) => String(h).trim()).filter(Boolean)
}

export async function readSheet(file: File): Promise<{ headers: string[]; rows: string[][] }> {
  const buf = await file.arrayBuffer()
  const wb = XLSX.read(buf, { type: 'array', raw: false })
  const sheet = wb.Sheets[wb.SheetNames[0]]
  if (!sheet) return { headers: [], rows: [] }
  const all = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '', raw: false })
  const headers = (all[0] ?? []).map((h) => String(h).trim())
  const rows = all.slice(1).map((r) => headers.map((_, i) => String((r as unknown[])[i] ?? '').trim())).filter((r) => r.some((v) => v !== ''))
  return { headers, rows }
}

type Rule = { test: RegExp; required?: boolean; check?: (v: string, key: string) => string | null }
const digits = (v: string) => v.replace(/\D/g, '')
const RULES: Rule[] = [
  { test: /cnic/, required: true, check: (v, key) => (/^\d{13}$/.test(digits(v)) || (key.includes('ntn') && /^\d{7,9}$/.test(digits(v))) ? null : key.includes('ntn') ? 'CNIC must be 13 digits or NTN 7–9 digits' : 'CNIC must be 13 digits') },
  { test: /iban/, required: true, check: (v) => (/^PK\d{2}[A-Z]{4}\d{16}$/.test(v.replace(/\s/g, '').toUpperCase()) ? null : 'IBAN must be 24 characters, e.g. PK00BAHL0000000000000000') },
  { test: /mobile|contactnumber|phone/, required: true, check: (v) => (/^(03\d{9}|923\d{9})$/.test(digits(v)) ? null : 'Mobile must be 03XXXXXXXXX or 923XXXXXXXXX') },
  { test: /email/, check: (v) => (/^\S+@\S+\.\S+$/.test(v) ? null : 'Email is not valid') },
  { test: /imei/, required: true, check: (v) => (/^\d{15}$/.test(digits(v)) && digits(v).length === v.replace(/\s/g, '').length ? null : 'IMEI must be 15 digits') },
  { test: /^(source)?mid$/, required: true, check: (v) => (/^\d{8,15}$/.test(v) ? null : 'MID must be 8–15 digits') },
  { test: /^tid$/, required: true, check: (v) => (/^[A-Za-z0-9]{6,10}$/.test(v) ? null : 'TID must be 6–10 letters or digits') },
  { test: /serial/, required: true, check: (v) => (/^[A-Za-z0-9-]{4,20}$/.test(v) ? null : 'Serial number must be 4–20 letters or digits') },
  { test: /expectedrevenue|feevalue|gstvalue|latitude|longitude/, check: (v) => (isNaN(Number(v)) ? 'Must be a number' : null) },
  { test: /^name$|merchantname|shopname|devicemodel|brandname|^city$/, required: true },
]

/** Validates a parsed sheet against the template's headers, row rules, duplicates in the file, and existing records. */
export function validateSheet(
  fileName: string, expected: string[], parsed: { headers: string[]; rows: string[][] },
  exists?: (header: string, value: string) => boolean,
): BulkResult {
  const headerErrors: string[] = []
  const have = parsed.headers.map(norm)
  const missing = expected.filter((h) => !have.includes(norm(h)))
  const extra = parsed.headers.filter((h) => h && !expected.map(norm).includes(norm(h)))
  if (!parsed.headers.length) headerErrors.push('The file has no header row.')
  if (missing.length) headerErrors.push(`Missing column(s): ${missing.join(', ')}`)
  if (extra.length) headerErrors.push(`Unexpected column(s): ${extra.join(', ')}`)
  if (!parsed.rows.length) headerErrors.push('The file has no data rows.')

  const seen: Record<string, Set<string>> = {}
  const records = parsed.rows.map((values, i) => {
    const errors: string[] = []
    parsed.headers.forEach((h, c) => {
      const key = norm(h)
      const v = values[c] ?? ''
      const rule = RULES.find((r) => r.test.test(key))
      if (!rule) return
      if (!v) { if (rule.required) errors.push(`${h} is required`); return }
      const msg = rule.check?.(v, key)
      if (msg) errors.push(`${h}: ${msg}`)
      if (/serial|imei|^tid$/.test(key)) {
        seen[key] ??= new Set()
        if (seen[key].has(v.toUpperCase())) errors.push(`${h} ${v} is duplicated in this file`)
        seen[key].add(v.toUpperCase())
        if (exists?.(key, v)) errors.push(`${h} ${v} already exists`)
      }
    })
    return { row: i + 2, values, errors }
  })
  return { fileName, headers: parsed.headers, expected, headerErrors, records }
}

export function valueOf(result: Pick<BulkResult, 'headers'>, rec: BulkRecord, ...names: string[]) {
  const idx = result.headers.findIndex((h) => names.some((n) => norm(h) === norm(n) || norm(h).includes(norm(n))))
  return idx >= 0 ? rec.values[idx] ?? '' : ''
}
