import React, { useState } from 'react'
import { RefreshCw, Eye } from 'lucide-react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { useUploadedFiles, useTerminalBatches, submitTerminalBatch, today, type UploadedFile } from '../shared/mms/workflow'
import { Button, DataTable, Modal, Notice, PageHeader, Panel, Status, UploadZone } from '../shared/mms/ui'
import { MERCHANTS, TERMINALS } from '../shared/mms/data'
import { requestWorkbook } from '../shared/mms/templateDownloads'
import { BulkUpload } from '../shared/mms/BulkUpload'
import { valueOf } from '../shared/mms/bulk'
import { downloadCsv } from '../shared/mms/ui'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function BulkOperations(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, 'bulk', props.onNavigate)
  const [files, setFiles] = useUploadedFiles()
  const [history] = useTerminalBatches()
  const [notice, setNotice] = useState('')
  const [file, setFile] = useState('')
  const [preview, setPreview] = useState(false)
  const [viewing, setViewing] = useState<UploadedFile | null>(null)

  const go = (s: string) => { setNotice(''); setFile(''); setPreview(false); nav(s) }

  return (
    <Shell screen={screen} onNavigate={go} onLogout={props.onLogout}>
      {screen === 'bulk-onboarding' && (
        <>
          <PageHeader group="Bulk Operations" title="Bulk Merchant Onboarding" />
          <Panel>
            <div className="flex flex-col gap-4">
              <BulkUpload template="bulk-merchant-onboarding-template.xlsx" submitLabel="Upload Valid Records"
                onSubmit={(r) => {
                  const failed = r.records.filter((x) => x.errors.length).length
                  const id = `F-${3400 + files.length}`
                  setFiles([{ id, file: r.fileName, uploadedBy: 'test.maker', uploadedOn: today(), total: r.records.length, success: r.records.length - failed, failed, status: 'Completed', review: 'Pending', headers: r.headers, records: r.records }, ...files])
                  return `${r.fileName} uploaded as ${id}: ${r.records.length - failed} of ${r.records.length} rows passed validation. Sent to the Checker's Review Merchant Files queue.`
                }} />
            </div>
          </Panel>
        </>
      )}

      {screen === 'uploaded-files' && (
        <>
          <PageHeader group="Bulk Operations" title="Uploaded Merchant Files" actions={<Button onClick={()=>setFiles(l=>[...l])}><RefreshCw className="h-3.5 w-3.5"/>Refresh</Button>} />
          <DataTable title="Uploaded Files" rows={files} rowKey={(r) => r.id} minWidth={1200}
            columns={[
              {key:'uploadedOn',label:'Created On'},
              {key:'file',label:'Filename'},
              {key:'total',label:'No. of Records'},
              {key:'status',label:'Status',render:r=>r.review==='Pending'?'Maker Approved':r.review==='Approved'?'Checker Approved':r.review==='Rejected'?'Checker Rejected':r.status},
              {key:'view',label:'View Data',render:r=><Button size="sm" variant="outline" onClick={()=>setViewing(r)}><Eye className="h-3 w-3"/>View Data</Button>},
              {key:'actions',label:'Actions',render:()=>null},
            ]}
          />
          <Modal open={!!viewing} onClose={() => setViewing(null)} title={`File Data — ${viewing?.file ?? ''}`} width="max-w-5xl"
            footer={<>{viewing?.records && <Button variant="outline" disabled={!viewing.failed} onClick={() => downloadCsv(`${viewing.file.replace(/\.(xlsx|xls|csv)$/i, '')}_failed_records.csv`, ['Row', ...viewing.headers!, 'Errors'], viewing.records!.filter((x) => x.errors.length).map((x) => [x.row, ...x.values, x.errors.join('; ')]))}>Download Failed Records</Button>}<Button variant="ghost" onClick={() => setViewing(null)}>Close</Button></>}>
            {viewing?.records ? (
              <DataTable rows={viewing.records} rowKey={(r) => String(r.row)} pageSize={8} minWidth={Math.max(760, viewing.headers!.length * 140 + 240)}
                columns={[{ key: 'row', label: 'Row' }, ...viewing.headers!.map((h, i) => ({ key: `c${i}`, label: h, render: (r: { row: number; values: string[]; errors: string[] }) => r.values[i] || '—' })),
                  { key: 'st', label: 'Result', render: (r) => <Status value={r.errors.length ? 'Failed' : 'Success'} /> },
                  { key: 'e', label: 'Remarks', className: 'min-w-[220px] whitespace-normal text-[11px] text-danger', render: (r) => r.errors.join('; ') || '—' }]} />
            ) : <DataTable rows={MERCHANTS.slice(0, viewing ? viewing.total : 0).map((m, i) => ({ ...m, row: i + 1, result: viewing && i < viewing.failed ? 'Failed' : 'Success' }))} rowKey={(r) => r.mid} pageSize={8} minWidth={760}
              columns={[
                { key: 'row', label: 'Row' },
                { key: 'dba', label: 'DBA' },
                { key: 'cnic', label: 'CNIC' },
                { key: 'iban', label: 'IBAN' },
                { key: 'city', label: 'City' },
                { key: 'result', label: 'Result', render: (r) => <Status value={r.result} /> },
                { key: 'remarks', label: 'Remarks', render: (r) => (r.result === 'Failed' ? <span className="text-danger">Invalid IBAN format</span> : '—') },
              ]}
            />}
          </Modal>
        </>
      )}

      {screen === 'bulk-terminal' && (
        <>
          <PageHeader group="Bulk Operations" title="Bulk Terminal Addition" />
          <div className="flex flex-col gap-3">
            {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
            <Panel title="Upload Terminal File">
              <div className="max-w-4xl">
                <BulkUpload compact template="bulk-terminal-template.xlsx" submitLabel="Submit Valid Terminals"
                  onSubmit={(r) => {
                    const stamp = String(Date.now()).slice(-4)
                    const terminals = r.records.filter((x) => !x.errors.length).map((x, i) => ({
                      tid: `BH7${stamp}${String(i).padStart(2, '0')}`, mid: valueOf(r, x, 'MID'), dba: valueOf(r, x, 'NAME'), serial: `SN7${stamp}${String(i).padStart(3, '0')}`,
                      model: 'PAX A920', status: 'Pending Approval', location: valueOf(r, x, 'City') || '—',
                    }))
                    const id = submitTerminalBatch(r.fileName, terminals)
                    return `${terminals.length} terminal(s) from ${r.fileName} submitted as ${id} for Checker approval (Bulk Terminal Pending).`
                  }} />
                <button type="button" className="mt-2 text-left text-[11px] font-medium text-teal hover:underline" onClick={() => setNotice(requestWorkbook('Mpos_corporate_terminal.xlsx'))}>Download MPOS Corporate Terminal Template (.xlsx)</button>
              </div>
            </Panel>
          </div>
        </>
      )}

      {screen === 'bulk-terminal-history' && (
        <>
          <PageHeader group="Bulk Operations" title="Bulk Terminal File History" />
          <DataTable title="File History" rows={history} rowKey={(r) => r.id} minWidth={720} emptyText="No files uploaded yet"
            columns={[{ key: 'id', label: 'Batch ID' }, { key: 'file', label: 'File Name' }, { key: 'rows', label: 'Records' }, { key: 'uploadedOn', label: 'Uploaded On' }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }, { key: 'comment', label: 'Checker Comment', className: 'text-[11px]', render: (r) => <span className={r.status === 'Rejected' ? 'text-danger' : 'text-muted'}>{r.comment ?? '—'}</span> }]}
          />
        </>
      )}
    </Shell>
  )
}

export const args = {
  screen: 'bulk-onboarding',
}

export const argTypes = {
  screen: { control: 'select', options: ['bulk-onboarding', 'uploaded-files', 'bulk-terminal', 'bulk-terminal-history'] },
}

const PREVIEW = TERMINALS.slice(0, 6).map((t, i) => ({ ...t, tid: `BH7${String(1000 + i)}`, serial: `SN9${String(40000 + i)}` }))

