import React, { useState } from 'react'
import { Check, X } from 'lucide-react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { Button, DataTable, Modal, Notice, PageHeader, ReadField, Status } from '../shared/mms/ui'
import { DecisionFields } from '../shared/mms/checker'
import { fmtPKR, MERCHANTS } from '../shared/mms/data'
import { useP2MRetryQueue, useRefundQueue, decideP2M, decideRefund, type P2MRetry, type RefundRequest } from '../shared/mms/workflow'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function CheckerTransactionReview(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, ['c-qr', 'c-refund'], props.onNavigate)
  const [retries] = useP2MRetryQueue()
  const [refunds] = useRefundQueue()
  const [sel, setSel] = useState<string[]>([])
  const [p2mDecision, setP2mDecision] = useState<'Approve' | 'Reject' | null>(null)
  const [refund, setRefund] = useState<RefundRequest | null>(null)
  const [decision, setDecision] = useState('')
  const [comment, setComment] = useState('')
  const [err, setErr] = useState('')
  const [notice, setNotice] = useState('')
  const reset = () => { setDecision(''); setComment(''); setErr('') }
  const go = (s: string) => { setNotice(''); setSel([]); nav(s) }

  const pendingRetries = retries.filter((t) => t.retryStatus === 'Pending')
  const pendingRefunds = refunds.filter((r) => r.status === 'Pending')

  const openP2M = (d: 'Approve' | 'Reject') => {
    if (!sel.length) return setNotice('Select at least one transaction first.')
    reset(); setP2mDecision(d)
  }
  const submitP2M = () => {
    const res = decideP2M(sel, p2mDecision!, comment)
    if (!res.ok) return setErr(res.message)
    setNotice(res.message); setSel([]); setP2mDecision(null); reset()
  }
  const submitRefund = () => {
    if (!decision) return setErr('Select a decision.')
    const res = decideRefund(refund!.id, decision as 'Approve' | 'Return', comment)
    if (!res.ok) return setErr(res.message)
    setNotice(res.message); setRefund(null); reset()
  }

  return (
    <Shell screen={screen} onNavigate={go} onLogout={props.onLogout}>
      {screen === 'checker-p2m-rejected' && (
        <>
          <PageHeader group="QR Operations" title="P2M Rejected Txns" />
          <div className="flex flex-col gap-3">
            {notice && <Notice tone={notice.startsWith('Select') ? 'error' : 'success'} onClose={() => setNotice('')}>{notice}</Notice>}
            <DataTable title={`Rejected Transactions Pending Retry (${pendingRetries.length})`}
              actions={<><Button variant="danger" onClick={() => openP2M('Reject')}><X className="h-3.5 w-3.5" />Reject</Button><Button onClick={() => openP2M('Approve')}><Check className="h-3.5 w-3.5" />Approve</Button></>}
              rows={pendingRetries} rowKey={(r) => r.id} selectable selected={sel} onSelectedChange={setSel} minWidth={3200} emptyText="No records found"
              columns={P2M_COLS}
            />
          </div>
          <Modal open={!!p2mDecision} onClose={() => { setP2mDecision(null); reset() }} title={`${p2mDecision} Retry`} width="max-w-md"
            footer={<><Button variant="ghost" onClick={() => { setP2mDecision(null); reset() }}>Cancel</Button><Button variant={p2mDecision === 'Reject' ? 'danger' : 'primary'} onClick={submitP2M}>Submit</Button></>}>
            <p className="mb-3 text-[12px]"><b>{sel.length}</b> transaction(s) selected · {p2mDecision === 'Approve' ? 'retry will be marked approved.' : 'they return to the Maker’s P2M Rejected list.'}</p>
            <DecisionFields name="p2m" options={[p2mDecision ?? 'Approve'] as ('Approve' | 'Reject')[]} approveValue="Approve" value={p2mDecision ?? ''} onChange={() => {}} comment={comment} onComment={(c) => { setComment(c); setErr('') }} commentLabel="Comment" error={err} />
          </Modal>
        </>
      )}

      {screen === 'refund-pending' && (
        <>
          <PageHeader group="Refund & Shortcharge" title="Refund/ShortCharge Pending" />
          <div className="flex flex-col gap-3">
            {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
            <DataTable title={`Pending Requests (${pendingRefunds.length})`} rows={pendingRefunds} rowKey={(r) => r.id} minWidth={1500} emptyText="No records found"
              columns={[
                { key: 'date', label: 'Transaction Date' },
                { key: 'mid', label: 'MID' },
                { key: 'name', label: 'Merchant Name' },
                { key: 'tid', label: 'TID' },
                { key: 'rrn', label: 'RRN' },
                { key: 'stan', label: 'STAN' },
                { key: 'amount', label: 'Amount (PKR)', className: 'text-right', render: (r) => fmtPKR(r.amount) },
                { key: 'type', label: 'Type' },
                { key: 'initiated', label: 'Initiated' },
                { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> },
                { key: 'comment', label: 'Comment', className: 'max-w-[220px] truncate' },
                { key: 'a', label: 'Action', render: (r) => <Button size="sm" onClick={() => { reset(); setRefund(r) }}>Review</Button> },
              ]}
            />
          </div>
          <Modal open={!!refund} onClose={() => { setRefund(null); reset() }} title={`Review ${refund?.type ?? ''} Request`} width="max-w-lg"
            footer={<><Button variant="ghost" onClick={() => { setRefund(null); reset() }}>Cancel</Button><Button onClick={submitRefund}>Submit</Button></>}>
            {refund && (
              <>
                <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <ReadField label="MID" value={refund.mid} /><ReadField label="TID" value={refund.tid} /><ReadField label="RRN" value={refund.rrn} />
                  <ReadField label="Merchant" value={refund.name} /><ReadField label="Type" value={refund.type} /><ReadField label="Amount" value={`PKR ${fmtPKR(refund.amount)}`} />
                  <ReadField label="Txn Date" value={refund.date} /><ReadField label="Initiated" value={refund.initiated} /><ReadField label="Maker comment" value={refund.comment} />
                </div>
                <DecisionFields name="refund" options={['Approve', 'Return'] as ('Approve' | 'Return')[]} approveValue="Approve" value={decision as 'Approve' | 'Return' | ''} onChange={(d) => { setDecision(d); setErr('') }} comment={comment} onComment={setComment} error={err} />
              </>
            )}
          </Modal>
        </>
      )}
    </Shell>
  )
}

const mcc = (mid: string) => ({ Restaurant: '5812', Retail: '5311', Electronics: '5732', Pharmacy: '5912', Services: '7299', Apparel: '5651', Grocery: '5411', Automotive: '5533' } as Record<string, string>)[MERCHANTS.find((m) => m.mid === mid)?.nature ?? ''] ?? '5999'
const mono = (v: string) => <span className="font-mono text-[11px]">{v}</span>
const P2M_COLS = [
  { key: 'date', label: 'Payment Date' },
  { key: 'id', label: 'Transaction ID' },
  { key: 'payee', label: 'Merchant Name' },
  { key: 'mid', label: 'MID' },
  { key: 'tid', label: 'TID' },
  { key: 'dba', label: 'DBA' },
  { key: 'payeeTitle', label: 'Payee Title', render: (r: P2MRetry) => r.payee.toUpperCase() },
  { key: 'payeeIban', label: 'Payee IBAN', render: (r: P2MRetry) => mono(r.payeeIban) },
  { key: 'sender', label: 'Sender Title' },
  { key: 'senderAcc', label: 'Sender IBAN', render: (r: P2MRetry) => mono(r.senderAcc) },
  { key: 'bic', label: 'Sender BIC', render: (r: P2MRetry) => `${r.senderAcc.slice(4, 8)}PKKA` },
  { key: 'mcc', label: 'MCC', render: (r: P2MRetry) => mcc(r.mid) },
  { key: 'stan', label: 'STAN' },
  { key: 'rrn', label: 'RRN' },
  { key: 'amount', label: 'Transaction Amount', className: 'text-right', render: (r: P2MRetry) => fmtPKR(r.amount) },
  { key: 'mdr', label: 'MDR', className: 'text-right', render: (r: P2MRetry) => fmtPKR(r.mdr) },
  { key: 'fed', label: 'FED', className: 'text-right', render: (r: P2MRetry) => fmtPKR(r.fed) },
  { key: 'tax', label: 'Tax', className: 'text-right', render: (r: P2MRetry) => fmtPKR(r.tax) },
  { key: 'net', label: 'Net Amount', className: 'text-right', render: (r: P2MRetry) => fmtPKR(r.net) },
  { key: 'msgId', label: 'Message ID' },
  { key: 'paymentId', label: 'Payment Message ID' },
  { key: 'type', label: 'Transaction Type', render: () => 'P2M' },
  { key: 'channel', label: 'Channel' },
  { key: 'status', label: 'Status', render: () => <Status value="Retry Pending" /> },
  { key: 'message', label: 'Rejection Reason', className: 'max-w-[220px] truncate' },
  { key: 'retryOn', label: 'Retry Requested' },
]

export const args = {
  screen: 'checker-p2m-rejected',
}

export const argTypes = {
  screen: { control: 'radio', options: ['checker-p2m-rejected', 'refund-pending'] },
}
