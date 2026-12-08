import React, { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { Button, DataTable, Modal, Notice, PageHeader, ReadField, Status, downloadCsv } from '../shared/mms/ui'
import { DecisionFields } from '../shared/mms/checker'
import { fmtPKR } from '../shared/mms/data'
import {
  useVoidRequests, decideVoid, useRepsPending, decideRep, useClearingBatches, decideClearing, CLEARING_TXNS,
  useRecoveries, decideRecovery, useRecoveryAudit, type VoidReq, type ClearingBatch,
} from '../shared/mms/workflow'
import type { Rep, Recovery } from '../shared/mms/data2'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }
type Review =
  | { kind: 'void'; row: VoidReq } | { kind: 'rep'; row: Rep } | { kind: 'clearing'; row: ClearingBatch } | { kind: 'recovery'; row: Recovery }

export default function CheckerOperationsReview(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, ['c-void', 'c-sales-rep', 'c-clearing', 'c-recovery'], props.onNavigate)
  const [voids] = useVoidRequests()
  const [reps] = useRepsPending()
  const [batches] = useClearingBatches()
  const [recs] = useRecoveries()
  const [audit] = useRecoveryAudit()
  const [review, setReview] = useState<Review | null>(null)
  const [decision, setDecision] = useState('')
  const [comment, setComment] = useState('')
  const [err, setErr] = useState('')
  const [notice, setNotice] = useState('')
  const go = (s: string) => { setNotice(''); setReview(null); nav(s) }
  const open = (r: Review) => { setReview(r); setDecision(''); setComment(''); setErr('') }
  const approve = review?.kind === 'clearing' ? 'Approve & Settle' : 'Approve'
  const reject = review?.kind === 'clearing' || review?.kind === 'recovery' ? 'Return' : 'Reject'

  const submit = () => {
    if (!decision) return setErr('Select a decision.')
    const ok = decision.startsWith('Approve')
    const res = review!.kind === 'void' ? decideVoid(review!.row.reqId, ok ? 'Approve' : 'Reject', comment)
      : review!.kind === 'rep' ? decideRep(review!.row.id, ok ? 'Approve' : 'Reject', comment)
        : review!.kind === 'clearing' ? decideClearing(review!.row.batch, ok ? 'Approve' : 'Return', comment)
          : decideRecovery(review!.row.id, ok ? 'Approve' : 'Reject', comment)
    if (!res.ok) return setErr(res.message)
    setNotice(res.message); setReview(null)
  }
  const clearingTxns = (b: ClearingBatch) => CLEARING_TXNS.filter((t) => b.rrns.includes(t.rrn))
  const pendingBatches = useMemo(() => batches.filter((b) => b.status === 'Pending'), [batches])

  return (
    <Shell screen={screen} onNavigate={go} onLogout={props.onLogout}>
      {screen === 'void-pending' && (
        <>
          <PageHeader group="Void Transaction" title="Void Pending" />
          {notice && <div className="mb-3"><Notice onClose={() => setNotice('')}>{notice}</Notice></div>}
          <DataTable title={`Void Requests Pending (${voids.filter((v) => v.status === 'Pending').length})`} rows={voids.filter((v) => v.status === 'Pending')} rowKey={(r) => r.reqId} minWidth={1150} emptyText="No void requests pending"
            columns={[
              { key: 'reqId', label: 'Request ID' }, { key: 'date', label: 'Txn Date' }, { key: 'mid', label: 'MID' }, { key: 'dba', label: 'DBA' }, { key: 'tid', label: 'TID' },
              { key: 'auth', label: 'Auth Code' }, { key: 'rrn', label: 'RRN' }, { key: 'card', label: 'Card No.' },
              { key: 'amount', label: 'Amount (PKR)', className: 'text-right', render: (r) => fmtPKR(r.amount) },
              { key: 'a', label: 'Action', render: (r) => <Button size="sm" onClick={() => open({ kind: 'void', row: r })}>Review</Button> },
            ]} />
        </>
      )}

      {screen === 'rep-checker-pending' && (
        <>
          <PageHeader group="Sales Representative" title="Representative Checker Pending" />
          {notice && <div className="mb-3"><Notice onClose={() => setNotice('')}>{notice}</Notice></div>}
          <DataTable title={`Representative Requests (${reps.filter((r) => r.approval === 'Pending').length})`} rows={reps.filter((r) => r.approval === 'Pending')} rowKey={(r) => r.id} minWidth={1100} emptyText="No representative requests pending"
            columns={[
              { key: 'date', label: 'Date' }, { key: 'name', label: 'Sales Person Name' }, { key: 'empId', label: 'Employee ID' }, { key: 'contact', label: 'Contact' },
              { key: 'email', label: 'Email' }, { key: 'city', label: 'City' }, { key: 'operation', label: 'Operation' },
              { key: 'a', label: 'Action', render: (r) => <Button size="sm" onClick={() => open({ kind: 'rep', row: r })}>Review</Button> },
            ]} />
        </>
      )}

      {screen === 'clearing-pending' && (
        <>
          <PageHeader group="Manual Clearing" title="Clearing Pending" />
          {notice && <div className="mb-3"><Notice onClose={() => setNotice('')}>{notice}</Notice></div>}
          <DataTable title={`Clearing Batches Pending (${pendingBatches.length})`} rows={pendingBatches} rowKey={(r) => r.batch} minWidth={900} emptyText="No clearings pending"
            columns={[
              { key: 'batch', label: 'Batch ID' }, { key: 'date', label: 'Initiated On' }, { key: 'n', label: 'Transactions', render: (r) => r.rrns.length },
              { key: 'amt', label: 'Total Amount (PKR)', className: 'text-right', render: (r) => fmtPKR(clearingTxns(r).reduce((s, t) => s + t.amount, 0)) },
              { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> },
              { key: 'a', label: 'Action', render: (r) => <Button size="sm" onClick={() => open({ kind: 'clearing', row: r })}>Review</Button> },
            ]} />
        </>
      )}

      {screen === 'recovery-pending' && (
        <>
          <PageHeader group="Recovery" title="Recovery Pending" />
          {notice && <div className="mb-3"><Notice onClose={() => setNotice('')}>{notice}</Notice></div>}
          <DataTable title={`Recoveries Awaiting Approval (${recs.filter((r) => r.status === 'Awaiting Approval').length})`} rows={recs.filter((r) => r.status === 'Awaiting Approval')} rowKey={(r) => r.id} minWidth={1200} emptyText="No recoveries awaiting approval"
            columns={[
              { key: 'id', label: 'Recovery ID' }, { key: 'mid', label: 'MID' }, { key: 'dba', label: 'DBA' }, { key: 'reason', label: 'Reason' },
              { key: 'amount', label: 'Requested (PKR)', className: 'text-right', render: (r) => fmtPKR(r.amount) },
              { key: 'proposed', label: 'To Recover (PKR)', className: 'text-right', render: (r) => fmtPKR(r.proposed ?? r.amount) },
              { key: 'updated', label: 'Submitted' }, { key: 'requester', label: 'Requester' },
              { key: 'a', label: 'Action', render: (r) => <Button size="sm" onClick={() => open({ kind: 'recovery', row: r })}>Review</Button> },
            ]} />
        </>
      )}

      {screen === 'checker-recovery-audit' && (
        <>
          <PageHeader group="Recovery" title="Recovery Audit" />
          <DataTable title={`Recovery Audit (${audit.length})`} rows={audit} rowKey={(r) => r.batch + r.recoveryId} minWidth={1500} emptyText="No records found"
            actions={<Button variant="outline" onClick={() => downloadCsv('recovery_audit.csv', ['Date', 'Batch', 'Recovery ID', 'MID', 'Third Party Ref', 'RRN', 'Message ID', 'Total', 'Pending', 'Status', 'Reference'], audit.map((a) => [a.date, a.batch, a.recoveryId, a.mid, a.thirdParty, a.rrn, a.msgId, a.total, a.pending, a.status, a.reference]))}><Download className="h-3.5 w-3.5" />Export</Button>}
            columns={[
              { key: 'date', label: 'Date' }, { key: 'batch', label: 'Batch ID' }, { key: 'recoveryId', label: 'Recovery ID' }, { key: 'mid', label: 'MID' },
              { key: 'thirdParty', label: 'Third Party Ref.' }, { key: 'rrn', label: 'RRN' }, { key: 'msgId', label: 'Message ID' },
              { key: 'total', label: 'Recovered (PKR)', className: 'text-right', render: (r) => fmtPKR(r.total) }, { key: 'pending', label: 'Pending (PKR)', className: 'text-right', render: (r) => fmtPKR(r.pending) },
              { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }, { key: 'reference', label: 'Reference' },
            ]} />
        </>
      )}

      <Modal open={!!review} onClose={() => setReview(null)} title={review ? TITLES[review.kind] : ''} width="max-w-2xl"
        footer={<><Button variant="ghost" onClick={() => setReview(null)}>Cancel</Button><Button onClick={submit}>Submit</Button></>}>
        {review && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
              {review.kind === 'void' && <>
                <ReadField label="Request ID" value={review.row.reqId} /><ReadField label="MID" value={review.row.mid} /><ReadField label="DBA" value={review.row.dba} />
                <ReadField label="TID" value={review.row.tid} /><ReadField label="Auth Code" value={review.row.auth} /><ReadField label="RRN" value={review.row.rrn} />
                <ReadField label="Card No." value={review.row.card} /><ReadField label="Txn Date" value={review.row.date} /><ReadField label="Amount" value={`PKR ${fmtPKR(review.row.amount)}`} />
              </>}
              {review.kind === 'rep' && <>
                <ReadField label="Operation" value={review.row.operation} /><ReadField label="Name" value={review.row.name} /><ReadField label="Employee ID" value={review.row.empId} />
                <ReadField label="Contact" value={review.row.contact} /><ReadField label="Email" value={review.row.email} /><ReadField label="City" value={review.row.city} />
                <ReadField label="Joining Date" value={review.row.joining} /><ReadField label="Status" value={review.row.status} />
              </>}
              {review.kind === 'clearing' && <>
                <ReadField label="Batch ID" value={review.row.batch} /><ReadField label="Initiated On" value={review.row.date} /><ReadField label="Transactions" value={review.row.rrns.length} />
              </>}
              {review.kind === 'recovery' && <>
                <ReadField label="Recovery ID" value={review.row.id} /><ReadField label="MID" value={review.row.mid} /><ReadField label="DBA" value={review.row.dba} />
                <ReadField label="IBAN" value={review.row.iban} /><ReadField label="Reason" value={review.row.reason} /><ReadField label="Reference" value={review.row.reference} />
                <ReadField label="Requested" value={`PKR ${fmtPKR(review.row.amount)}`} /><ReadField label="To Recover" value={`PKR ${fmtPKR(review.row.proposed ?? review.row.amount)}`} /><ReadField label="Maker comment" value={review.row.comment} />
              </>}
            </div>
            {review.kind === 'clearing' && (
              <DataTable rows={clearingTxns(review.row)} rowKey={(r) => r.rrn} minWidth={760} pageSize={6}
                columns={[{ key: 'date', label: 'Txn Date' }, { key: 'mid', label: 'MID' }, { key: 'tid', label: 'TID' }, { key: 'rrn', label: 'RRN' }, { key: 'stan', label: 'STAN' }, { key: 'amount', label: 'Amount (PKR)', className: 'text-right', render: (r) => fmtPKR(r.amount) }]} />
            )}
            <DecisionFields name={`ops-${review.kind}`} options={[approve, reject]} approveValue={approve} value={decision} onChange={(d) => { setDecision(d); setErr('') }} comment={comment} onComment={(c) => { setComment(c); setErr('') }} error={err} />
          </div>
        )}
      </Modal>
    </Shell>
  )
}

const TITLES: Record<Review['kind'], string> = { void: 'Review Void Request', rep: 'Review Representative', clearing: 'Review Clearing Batch', recovery: 'Review Recovery' }

export const args = {
  screen: 'void-pending',
}

export const argTypes = {
  screen: { control: 'select', options: ['void-pending', 'rep-checker-pending', 'clearing-pending', 'recovery-pending', 'checker-recovery-audit'] },
}
