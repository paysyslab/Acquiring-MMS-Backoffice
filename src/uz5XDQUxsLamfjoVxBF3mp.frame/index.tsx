import React, { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { Button, DataTable, Modal, Notice, PageHeader, ReadField, Status } from '../shared/mms/ui'
import { DecisionFields } from '../shared/mms/checker'
import { useUploadedFiles, useTerminalBatches, decideFile, decideBatch, nowStamp, type UploadedFile, type TerminalBatch } from '../shared/mms/workflow'
import { FileDataModal } from './components/FileDataModal'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function CheckerBulkReview(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, 'c-bulk', props.onNavigate)
  const [files] = useUploadedFiles()
  const [batches] = useTerminalBatches()
  const [view, setView] = useState<UploadedFile | null>(null)
  const [confirm, setConfirm] = useState<UploadedFile | null>(null)
  const [batch, setBatch] = useState<TerminalBatch | null>(null)
  const [decision, setDecision] = useState<'Approve' | 'Reject' | ''>('')
  const [comment, setComment] = useState('')
  const [err, setErr] = useState('')
  const [notice, setNotice] = useState('')
  const [refreshed, setRefreshed] = useState('')

  const go = (s: string) => { setNotice(''); setRefreshed(''); nav(s) }
  const resetDecision = () => { setDecision(''); setComment(''); setErr('') }
  const refresh = <Button variant="outline" onClick={() => setRefreshed(nowStamp())}><RefreshCw className="h-3.5 w-3.5" />Refresh</Button>

  const pendingFiles = files.filter((f) => f.review === 'Pending')
  const rejectedFiles = files.filter((f) => f.review === 'Rejected')
  const pendingBatches = batches.filter((b) => b.status === 'Pending Approval')

  const submitFile = () => {
    if (!decision) return setErr('Select Approve or Reject.')
    const res = decideFile(confirm!.id, decision, comment)
    if (!res.ok) return setErr(res.message)
    setNotice(res.message); setConfirm(null); resetDecision()
  }
  const submitBatch = () => {
    if (!decision) return setErr('Select Approve or Reject.')
    const res = decideBatch(batch!.id, decision, comment)
    if (!res.ok) return setErr(res.message)
    setNotice(res.message); setBatch(null); resetDecision()
  }

  const fileColumns = (rejected: boolean) => [
    { key: 'uploadedOn', label: 'Created On' },
    { key: 'file', label: 'File Name' },
    { key: 'total', label: 'Number of Records' },
    { key: 'uploadedBy', label: 'Uploaded By' },
    { key: 'review', label: 'Status', render: (r: UploadedFile) => <Status value={r.review === 'Pending' ? 'Pending Review' : String(r.review)} /> },
    ...(rejected ? [{ key: 'reviewComment', label: 'Comment', className: 'max-w-[280px] whitespace-normal text-danger' }, { key: 'reviewedOn', label: 'Rejected On' }] : []),
    { key: 'v', label: 'View Data', render: (r: UploadedFile) => <Button size="sm" variant="outline" onClick={() => setView(r)}>View Data</Button> },
    ...(!rejected ? [{ key: 'a', label: 'Action', render: (r: UploadedFile) => <Button size="sm" onClick={() => { resetDecision(); setConfirm(r) }}>Confirm</Button> }] : []),
  ]

  return (
    <Shell screen={screen} onNavigate={go} onLogout={props.onLogout}>
      {(screen === 'review-merchant-files' || screen === 'rejected-merchant-files') && (
        <>
          <PageHeader group="Bulk Operations" title={screen === 'review-merchant-files' ? 'Review Merchant Files' : 'Rejected Merchant Files'} />
          <div className="flex flex-col gap-3">
            {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
            <DataTable
              key={screen}
              title={screen === 'review-merchant-files' ? 'Files Pending Review' : 'Rejected Files'}
              actions={<>{refreshed && <span className="text-[11px] text-muted">Refreshed {refreshed}</span>}{refresh}</>}
              rows={screen === 'review-merchant-files' ? pendingFiles : rejectedFiles}
              rowKey={(r) => r.id} minWidth={960}
              emptyText={screen === 'review-merchant-files' ? 'No files pending review' : 'No rejected files'}
              columns={fileColumns(screen === 'rejected-merchant-files')}
            />
          </div>
        </>
      )}

      {screen === 'bulk-terminal-pending' && (
        <>
          <PageHeader group="Bulk Operations" title="Bulk Terminal Pending" />
          <div className="flex flex-col gap-3">
            {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
            <DataTable title="Terminal Batches Pending" actions={<>{refreshed && <span className="text-[11px] text-muted">Refreshed {refreshed}</span>}{refresh}</>}
              rows={pendingBatches} rowKey={(r) => r.id} minWidth={760} emptyText="No terminal batches pending"
              columns={[
                { key: 'uploadedOn', label: 'Created On' },
                { key: 'id', label: 'Batch ID' },
                { key: 'file', label: 'File Name' },
                { key: 'rows', label: 'Number of Records' },
                { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> },
                { key: 'a', label: 'Action', render: (r) => <Button size="sm" onClick={() => { resetDecision(); setBatch(r) }}>Review</Button> },
              ]}
            />
          </div>
        </>
      )}

      <FileDataModal file={view} onClose={() => setView(null)} />

      <Modal open={!!confirm} onClose={() => { setConfirm(null); resetDecision() }} title="Confirm Decision" width="max-w-md"
        footer={<><Button variant="ghost" onClick={() => { setConfirm(null); resetDecision() }}>Cancel</Button><Button onClick={submitFile}>Submit</Button></>}>
        {confirm && (
          <>
            <div className="mb-4 grid grid-cols-2 gap-3">
              <div className="col-span-2"><ReadField label="File Name" value={confirm.file} /></div>
              <ReadField label="Records" value={confirm.total} />
              <ReadField label="Failed Records" value={confirm.failed} />
            </div>
            <DecisionFields name="file-decision" options={['Approve', 'Reject'] as ('Approve' | 'Reject')[]} approveValue="Approve" value={decision} onChange={(d) => { setDecision(d); setErr('') }} comment={comment} onComment={setComment} commentLabel="Comment" error={err} />
          </>
        )}
      </Modal>

      <Modal open={!!batch} onClose={() => { setBatch(null); resetDecision() }} title={`Review Batch ${batch?.id ?? ''}`} width="max-w-3xl"
        footer={<><Button variant="ghost" onClick={() => { setBatch(null); resetDecision() }}>Cancel</Button><Button onClick={submitBatch}>Submit</Button></>}>
        {batch && (
          <>
            <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <ReadField label="File Name" value={batch.file} /><ReadField label="Records" value={batch.rows} /><ReadField label="Created On" value={batch.uploadedOn} /><ReadField label="Status" value={<Status value={batch.status} />} />
            </div>
            <DataTable rows={batch.terminals ?? []} rowKey={(r) => r.tid} minWidth={640} pageSize={5}
              columns={[{ key: 'mid', label: 'MID' }, { key: 'dba', label: 'DBA' }, { key: 'tid', label: 'TID' }, { key: 'serial', label: 'Serial No.' }, { key: 'model', label: 'Model' }, { key: 'location', label: 'Location' }]} />
            <div className="mt-4 max-w-md">
              <DecisionFields name="batch-decision" options={['Approve', 'Reject'] as ('Approve' | 'Reject')[]} approveValue="Approve" value={decision} onChange={(d) => { setDecision(d); setErr('') }} comment={comment} onComment={setComment} commentLabel="Comment" error={err} />
            </div>
          </>
        )}
      </Modal>
    </Shell>
  )
}

export const args = {
  screen: 'review-merchant-files',
}

export const argTypes = {
  screen: { control: 'radio', options: ['review-merchant-files', 'rejected-merchant-files', 'bulk-terminal-pending'] },
}
