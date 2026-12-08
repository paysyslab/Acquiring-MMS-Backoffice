import React, { useMemo, useState } from 'react'
import { Download, RefreshCw, Filter } from 'lucide-react'
import { Button, DataTable, Field, Input, Modal, Notice, Select, Status } from '../../shared/mms/ui'
import { MERCHANTS } from '../../shared/mms/data'
import { nowStamp, type UploadedFile } from '../../shared/mms/workflow'
import { valueOf } from '../../shared/mms/bulk'

/** Wide record-level view of one uploaded merchant file (Checker guide p.9). Rows are synthetic. */
export function FileDataModal({ file, onClose }: { file: UploadedFile | null; onClose: () => void }) {
  const [pageSize, setPageSize] = useState(10)
  const [showFilter, setShowFilter] = useState(false)
  const [status, setStatus] = useState('')
  const [text, setText] = useState('')
  const [msg, setMsg] = useState('')
  const all = useMemo(() => (file ? (file.records && file.headers ? fromParsed(file) : recordsOf(file)) : []), [file])
  const rows = all.filter((r) => (!status || r.status === status) && (!text || `${r.name} ${r.dba} ${r.mobile}`.toLowerCase().includes(text.toLowerCase())))
  const failed = all.filter((r) => r.status === 'Failed')

  const close = () => { setShowFilter(false); setStatus(''); setText(''); setMsg(''); onClose() }
  const downloadFailed = () => {
    if (!failed.length) return setMsg('This file has no failed records.')
    const csvRows = failed.map((r) => [r.createdOn, r.status, r.code, r.desc, r.name, r.dba, `"${r.address}"`, r.city, r.mobile, r.cnic, r.iban].join(','))
    try {
      const url = URL.createObjectURL(new Blob([[HEADERS.join(','), ...csvRows].join('\n')], { type: 'text/csv' }))
      const a = document.createElement('a'); a.href = url; a.download = `${file!.file.replace(/\.xlsx$/, '')}_failed_records.csv`; document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch { /* preview may block downloads */ }
    setMsg(`${failed.length} failed record(s) downloaded as CSV.`)
  }

  return (
    <Modal open={!!file} onClose={close} title={`View Data — ${file?.file ?? ''}`} width="max-w-6xl" footer={<Button variant="ghost" onClick={close}>Close</Button>}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Button variant="teal" onClick={downloadFailed}><Download className="h-3.5 w-3.5" />Download Failed Records</Button>
          <Button variant="outline" onClick={() => setMsg(`Data refreshed ${nowStamp()}.`)}><RefreshCw className="h-3.5 w-3.5" />Refresh Data</Button>
          <Button variant="ghost" onClick={() => setShowFilter(!showFilter)}><Filter className="h-3.5 w-3.5" />{showFilter ? 'Hide Filter' : 'Show Filter'}</Button>
        </div>
        <label className="flex items-center gap-2 text-[11px] text-muted">
          Rows per page
          <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="h-7 rounded-sm border border-line-strong bg-white px-1.5 text-[12px] text-ink">
            {[5, 10, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>
      {showFilter && (
        <div className="mb-3 grid grid-cols-1 gap-3 rounded-sm border border-line bg-[#fafbf9] p-3 sm:grid-cols-3">
          <Field label="Status"><Select options={['Success', 'Failed']} placeholder="All" value={status} onChange={(e) => setStatus(e.target.value)} /></Field>
          <Field label="Merchant / DBA / Mobile" className="sm:col-span-2"><Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type to filter" /></Field>
        </div>
      )}
      {msg && <div className="mb-3"><Notice tone="info" onClose={() => setMsg('')}>{msg}</Notice></div>}
      <DataTable key={pageSize} rows={rows} rowKey={(r) => r.key} pageSize={pageSize} minWidth={1700} emptyText="No records"
        columns={[
          { key: 'createdOn', label: 'Created On' },
          { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> },
          { key: 'code', label: 'Response Code' },
          { key: 'desc', label: 'Response Description', className: 'max-w-[220px] truncate' },
          { key: 'name', label: 'Merchant Name' },
          { key: 'dba', label: 'Shop Name/DBA' },
          { key: 'address', label: 'Shop Address', className: 'max-w-[220px] truncate' },
          { key: 'city', label: 'City' },
          { key: 'mobile', label: 'Mobile' },
          { key: 'cnic', label: 'CNIC' },
          { key: 'iban', label: 'IBAN', render: (r) => <span className="font-mono text-[11px]">{r.iban}</span> },
          { key: 'nature', label: 'Business Nature' },
        ]}
      />
    </Modal>
  )
}

const HEADERS = ['CREATED_ON', 'STATUS', 'RESPONSE_CODE', 'RESPONSE_DESCRIPTION', 'MERCHANT_NAME', 'SHOP_NAME_DBA', 'SHOP_ADDRESS', 'CITY', 'MOBILE', 'CNIC', 'IBAN']
const FAIL_REASONS = ['Invalid IBAN format', 'CNIC already registered', 'Mobile number missing', 'City not in master list']

/** Rows actually parsed from the uploaded workbook. */
function fromParsed(f: UploadedFile) {
  const h = { headers: f.headers! }
  return f.records!.map((r) => ({
    key: `${f.id}-${r.row}`, createdOn: f.uploadedOn, status: r.errors.length ? 'Failed' : 'Success', code: r.errors.length ? 'E01' : '00',
    desc: r.errors.length ? r.errors.join('; ') : 'Record validated successfully',
    name: valueOf(h, r, 'Merchant Name'), dba: valueOf(h, r, 'Shop Name'), address: valueOf(h, r, 'Shop Address'), city: valueOf(h, r, 'City'),
    mobile: valueOf(h, r, 'Mobile number'), cnic: valueOf(h, r, 'CNIC'), iban: valueOf(h, r, 'IBAN'), nature: valueOf(h, r, 'Merchant Type'),
  }))
}

function recordsOf(f: UploadedFile) {
  return Array.from({ length: f.total }).map((_, i) => {
    const m = MERCHANTS[i % MERCHANTS.length]
    const failed = i < f.failed
    return {
      key: `${f.id}-${i}`, createdOn: f.uploadedOn, status: failed ? 'Failed' : 'Success', code: failed ? `E0${(i % 4) + 1}` : '00',
      desc: failed ? FAIL_REASONS[i % FAIL_REASONS.length] : 'Record validated successfully',
      name: m.name, dba: m.dba, address: `Shop ${i + 4}, Main Bazaar, ${m.city}`, city: m.city, mobile: m.mobile, cnic: m.cnic, iban: m.iban, nature: m.nature,
    }
  })
}
