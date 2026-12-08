import React, { useMemo, useState } from 'react'
import { Download, Loader2, ShieldCheck } from 'lucide-react'
import { Button, DataTable, Notice, Status, UploadZone, downloadCsv } from './ui'
import { readSheet, templateHeaders, validateSheet, type BulkResult } from './bulk'
import { requestWorkbook } from './templateDownloads'

type Props = {
  /** Supplied template file name; its first row defines the expected columns. */
  template: string
  /** Returns true when a value already exists in the portal (duplicate serials, IMEIs, TIDs). */
  exists?: (header: string, value: string) => boolean
  /** Called with the validated file; returns the confirmation message. */
  onSubmit: (result: BulkResult) => string
  submitLabel?: string
  compact?: boolean
  templateLabel?: string
}

/** Upload → parse locally → validate headers and rows → preview → submit valid rows / download failed rows. */
export function BulkUpload({ template, exists, onSubmit, submitLabel = 'Submit Valid Records', compact, templateLabel }: Props) {
  const expected = useMemo(() => templateHeaders(template), [template])
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<BulkResult | null>(null)
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null)
  const valid = result?.records.filter((r) => !r.errors.length) ?? []
  const invalid = result?.records.filter((r) => r.errors.length) ?? []
  const blocked = !!result?.headerErrors.length

  const reset = () => { setFile(null); setResult(null); setNotice(null) }
  const validate = async () => {
    if (!file) return
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) return setNotice({ tone: 'error', text: 'Only .xlsx, .xls or .csv files are accepted.' })
    if (file.size > 5 * 1024 * 1024) return setNotice({ tone: 'error', text: 'File is larger than 5 MB.' })
    setBusy(true); setNotice(null)
    try {
      const parsed = await readSheet(file)
      const res = validateSheet(file.name, expected, parsed, exists)
      setResult(res)
      if (res.headerErrors.length) setNotice({ tone: 'error', text: 'The file does not match the template. Fix the columns and upload again.' })
    } catch {
      setNotice({ tone: 'error', text: `${file.name} could not be read as a spreadsheet.` })
    } finally { setBusy(false) }
  }
  const downloadFailed = () => {
    if (!result || !invalid.length) return
    downloadCsv(`${result.fileName.replace(/\.(xlsx|xls|csv)$/i, '')}_failed_records.csv`, ['Row', ...result.headers, 'Errors'], invalid.map((r) => [r.row, ...r.values, r.errors.join('; ')]))
    setNotice({ tone: 'info', text: `${invalid.length} failed record(s) downloaded.` })
  }
  const submit = () => {
    if (!result || blocked || !valid.length) return
    const msg = onSubmit(result)
    reset(); setNotice({ tone: 'success', text: msg })
  }

  return (
    <div className="flex flex-col gap-3">
      <UploadZone compact={compact} fileName={file?.name} onFile={(_n, f) => { if (f) { setFile(f); setResult(null); setNotice(null) } }}
        onTemplate={() => setNotice({ tone: 'info', text: requestWorkbook(template) })} />
      {templateLabel && <span className="-mt-1 text-[10.5px] text-muted">{templateLabel}</span>}
      <p className="text-[10.5px] text-muted">Expected columns: {expected.join(' · ')}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="ghost" onClick={reset}>Reset</Button>
        <Button variant="outline" disabled={!file || busy} onClick={validate}>{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}Validate &amp; Preview</Button>
        <Button disabled={!result || blocked || !valid.length} onClick={submit}>{submitLabel}{result && !blocked ? ` (${valid.length})` : ''}</Button>
      </div>
      {notice && <Notice tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Notice>}
      {result && (
        <section className="flex flex-col gap-2">
          {result.headerErrors.length > 0 && (
            <ul role="alert" className="list-disc rounded-sm border border-danger/40 bg-danger-soft px-6 py-2 text-[11.5px] text-danger">
              {result.headerErrors.map((e) => <li key={e}>{e}</li>)}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-3 text-[12px]">
            <span>Total <b>{result.records.length}</b></span>
            <span className="text-teal">Valid <b>{valid.length}</b></span>
            <span className="text-danger">Failed <b>{invalid.length}</b></span>
            <Button size="sm" variant="outline" disabled={!invalid.length} onClick={downloadFailed}><Download className="h-3 w-3" />Download Failed Records</Button>
          </div>
          <DataTable title={`Preview — ${result.fileName}`} rows={result.records} rowKey={(r) => String(r.row)} pageSize={8} minWidth={Math.max(720, result.headers.length * 140 + 260)}
            columns={[
              { key: 'row', label: 'Row' },
              ...result.headers.map((h, i) => ({ key: `c${i}`, label: h, render: (r: BulkResult['records'][number]) => r.values[i] || '—' })),
              { key: 'st', label: 'Status', render: (r) => <Status value={r.errors.length ? 'Failed' : 'Success'} /> },
              { key: 'err', label: 'Errors', className: 'min-w-[240px] whitespace-normal text-[11px] text-danger', render: (r) => r.errors.join('; ') || '—' },
            ]} />
        </section>
      )}
    </div>
  )
}
