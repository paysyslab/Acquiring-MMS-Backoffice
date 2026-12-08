import React, { useMemo, useState } from 'react'
import { Download, Eye } from 'lucide-react'
import { Button, DataTable, Field, FilterPanel, IconAction, Input, Modal, PageHeader, Panel, ReadField, Select, Status, downloadCsv } from '../../shared/mms/ui'
import { BulkUpload } from '../../shared/mms/BulkUpload'
import { useMposFiles, recordMposFile, type MposFile } from '../../shared/mms/workflow'

/** Corporate terminal users import, separate from MPOS inventory, using the supplied Mpos_corporate_terminal.xlsx template. */
export function MposCorporateImport() {
  return (
    <>
      <PageHeader group="Merchant Management" title="MPOS Corporate Terminal Import" />
      <Panel title="Upload Corporate Terminal File">
        <div className="max-w-4xl">
          <BulkUpload template="Mpos_corporate_terminal.xlsx" submitLabel="Import Valid Records" templateLabel="Template: Mpos_corporate_terminal.xlsx"
            onSubmit={(r) => {
              const fh = recordMposFile('Corporate Terminal', r)
              return `${fh.file}: ${fh.success} corporate terminal user(s) registered, ${fh.failed} failed. Saved as ${fh.id} in MPOS File History.`
            }} />
        </div>
      </Panel>
    </>
  )
}

const BLANK = { file: '', kind: '', status: '' }

/** History of MPOS inventory, tagging and corporate terminal files, with record-level results and downloads. */
export function MposFileHistory() {
  const [files] = useMposFiles()
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [view, setView] = useState<MposFile | null>(null)
  const rows = useMemo(() => files.filter((x) => x.file.toLowerCase().includes(q.file.toLowerCase()) && (!q.kind || x.kind === q.kind) && (!q.status || x.status === q.status)), [files, q])
  const csv = (x: MposFile, onlyFailed: boolean) => {
    const recs = onlyFailed ? x.records.filter((r) => r.errors.length) : x.records
    downloadCsv(`${x.file.replace(/\.(xlsx|xls|csv)$/i, '')}_${onlyFailed ? 'failed' : 'results'}.csv`, ['Row', ...x.headers, 'Status', 'Errors'], recs.map((r) => [r.row, ...r.values, r.errors.length ? 'Failed' : 'Success', r.errors.join('; ')]))
  }
  return (
    <>
      <PageHeader group="Merchant Management" title="MPOS File History" />
      <div className="flex flex-col gap-3">
        <FilterPanel onSearch={() => setQ(f)} onReset={() => { setF(BLANK); setQ(BLANK) }}>
          <Field label="File Name"><Input value={f.file} onChange={(e) => setF({ ...f, file: e.target.value })} /></Field>
          <Field label="File Type"><Select options={['Inventory', 'Tagging', 'Corporate Terminal']} placeholder="All" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} /></Field>
          <Field label="Status"><Select options={['Processed', 'Partially Processed']} placeholder="All" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} /></Field>
        </FilterPanel>
        <DataTable title={`Files (${rows.length})`} rows={rows} rowKey={(r) => r.id} minWidth={1100} emptyText="No files uploaded yet"
          columns={[
            { key: 'id', label: 'File ID' }, { key: 'kind', label: 'Type' }, { key: 'file', label: 'File Name' }, { key: 'uploadedOn', label: 'Uploaded On' },
            { key: 'uploadedBy', label: 'Uploaded By' }, { key: 'total', label: 'Records' }, { key: 'success', label: 'Success', className: 'text-teal' }, { key: 'failed', label: 'Failed', className: 'text-danger' },
            { key: 'status', label: 'Status', render: (r) => <Status value={r.status === 'Processed' ? 'Completed' : 'Pending'} /> },
            { key: 'a', label: 'Actions', render: (r) => (
              <div className="flex items-center gap-1">
                <IconAction title="View file details" onClick={() => setView(r)}><Eye className="h-3.5 w-3.5" /></IconAction>
                <IconAction title="Download results" tone="teal" onClick={() => csv(r, false)}><Download className="h-3.5 w-3.5" /></IconAction>
              </div>
            ) },
          ]} />
      </div>
      <Modal open={!!view} onClose={() => setView(null)} title={`File Details — ${view?.file ?? ''}`} width="max-w-5xl"
        footer={<><Button variant="outline" disabled={!view?.failed} onClick={() => csv(view!, true)}><Download className="h-3.5 w-3.5" />Download Failed Records</Button><Button variant="ghost" onClick={() => setView(null)}>Close</Button></>}>
        {view && (
          <>
            <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <ReadField label="File ID" value={view.id} /><ReadField label="Type" value={view.kind} /><ReadField label="Uploaded On" value={view.uploadedOn} /><ReadField label="Status" value={view.status} />
              <ReadField label="Records" value={view.total} /><ReadField label="Success" value={view.success} /><ReadField label="Failed" value={view.failed} /><ReadField label="Uploaded By" value={view.uploadedBy} />
            </div>
            <DataTable rows={view.records} rowKey={(r) => String(r.row)} pageSize={8} minWidth={Math.max(640, view.headers.length * 140 + 260)}
              columns={[{ key: 'row', label: 'Row' }, ...view.headers.map((h, i) => ({ key: `c${i}`, label: h, render: (r: MposFile['records'][number]) => r.values[i] || '—' })),
                { key: 'st', label: 'Status', render: (r) => <Status value={r.errors.length ? 'Failed' : 'Success'} /> },
                { key: 'e', label: 'Errors', className: 'min-w-[220px] whitespace-normal text-[11px] text-danger', render: (r) => r.errors.join('; ') || '—' }]} />
          </>
        )}
      </Modal>
    </>
  )
}
