import React, { useMemo, useState } from 'react'
import { Eye } from 'lucide-react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { Button, DataTable, Field, FilterPanel, IconAction, Input, Modal, Notice, PageHeader, ReadField, Select, Status, TextArea } from '../shared/mms/ui'
import { DecisionFields } from '../shared/mms/checker'
import { fmtPKR, inRange } from '../shared/mms/data'
import {
  POS_TXNS, REASON_CODES, useDisputes, raiseInquiry, requestRetrieval, raiseDispute, proposeRefund, resolveCase, decideDispute,
  type DisputeCase, type PosTxn, type Stage,
} from '../shared/mms/disputes'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }
type Action = 'Raise Inquiry' | 'Request Retrieval' | 'Raise Dispute' | 'Resubmit Dispute' | 'Propose Refund' | 'Resolve'
const STAGE_OF: Record<string, Stage> = { 'dispute-inquiries': 'Inquiry', 'dispute-retrievals': 'Retrieval', 'dispute-disputed': 'Disputed', 'dispute-returned': 'Returned', 'dispute-refunded': 'Refunded', 'dispute-resolved': 'Resolved' }

export default function PosDisputeManagement(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, ['dispute', 'c-dispute'], props.onNavigate)
  const [cases] = useDisputes()
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [notice, setNotice] = useState('')
  const [view, setView] = useState<DisputeCase | null>(null)
  const [act, setAct] = useState<{ action: Action; c?: DisputeCase; txn?: PosTxn } | null>(null)
  const [form, setForm] = useState({ reason: '', amount: '', comment: '' })
  const [err, setErr] = useState('')
  const [review, setReview] = useState<DisputeCase | null>(null)
  const [decision, setDecision] = useState<'' | 'Approve' | 'Return'>('')
  const go = (s: string) => { setNotice(''); setF(BLANK); setQ(BLANK); nav(s) }
  const open = (action: Action, c?: DisputeCase, txn?: PosTxn) => {
    setAct({ action, c, txn }); setErr('')
    setForm({ reason: c?.reason ?? '', amount: action === 'Propose Refund' ? String(c?.disputeAmount ?? c?.txn.amount ?? '') : action.includes('Dispute') ? String(c?.disputeAmount ?? c?.txn.amount ?? '') : '', comment: '' })
  }
  const submit = () => {
    const a = act!
    const amount = Number(form.amount)
    const res = a.action === 'Raise Inquiry' ? raiseInquiry(a.txn!.rrn, form.reason, form.comment)
      : a.action === 'Request Retrieval' ? requestRetrieval(a.c!.id, form.comment)
        : a.action === 'Raise Dispute' || a.action === 'Resubmit Dispute' ? raiseDispute(a.c!.id, amount, form.reason, form.comment)
          : a.action === 'Propose Refund' ? proposeRefund(a.c!.id, amount, form.comment)
            : resolveCase(a.c!.id, form.comment)
    if (!res.ok) return setErr(res.message)
    setNotice(res.message); setAct(null)
  }

  const txns = useMemo(() => POS_TXNS.filter((t) => t.mid.includes(q.mid) && t.tid.includes(q.tid.toUpperCase()) && t.rrn.includes(q.rrn) && t.auth.includes(q.auth) && inRange(t.date, q.from, q.to)), [q])
  const stage = STAGE_OF[screen]
  const list = useMemo(() => (stage ? cases.filter((c) => c.stage === stage && (c.id.includes(q.rrn.toUpperCase()) || c.txn.rrn.includes(q.rrn)) && c.txn.mid.includes(q.mid)) : []), [cases, stage, q])
  const pending = cases.filter((c) => c.pending)
  const actionsFor = (c: DisputeCase): Action[] => c.pending ? [] : c.stage === 'Inquiry' ? ['Request Retrieval', 'Resolve'] : c.stage === 'Retrieval' ? ['Raise Dispute', 'Resolve'] : c.stage === 'Disputed' ? ['Propose Refund', 'Resolve'] : c.stage === 'Returned' ? ['Resubmit Dispute', 'Resolve'] : []
  const needsAmount = act && ['Raise Dispute', 'Resubmit Dispute', 'Propose Refund'].includes(act.action)
  const needsReason = act && ['Raise Inquiry', 'Raise Dispute', 'Resubmit Dispute'].includes(act.action)
  const title = screen === 'dispute-checker' ? 'Dispute Checker Pending' : screen === 'dispute-search' ? 'Transaction Search' : TITLE[stage]

  const caseCols = [
    { key: 'id', label: 'Case ID', render: (c: DisputeCase) => c.id },
    { key: 'rrn', label: 'RRN', render: (c: DisputeCase) => c.txn.rrn },
    { key: 'mid', label: 'MID', render: (c: DisputeCase) => c.txn.mid },
    { key: 'dba', label: 'DBA', render: (c: DisputeCase) => c.txn.dba },
    { key: 'amount', label: 'Txn Amount (PKR)', className: 'text-right', render: (c: DisputeCase) => fmtPKR(c.txn.amount) },
    { key: 'reason', label: 'Reason', className: 'max-w-[200px] truncate', render: (c: DisputeCase) => c.reason },
    { key: 'updated', label: 'Updated', render: (c: DisputeCase) => c.updated },
  ]

  return (
    <Shell screen={screen} onNavigate={go} onLogout={props.onLogout}>
      <PageHeader group="POS Dispute Management" title={title} />
      <div className="flex flex-col gap-3">
        {screen !== 'dispute-checker' && (
          <FilterPanel onSearch={() => setQ(f)} onReset={() => { setF(BLANK); setQ(BLANK) }}>
            <Field label="MID"><Input value={f.mid} onChange={(e) => setF({ ...f, mid: e.target.value })} /></Field>
            <Field label={screen === 'dispute-search' ? 'RRN' : 'Case ID or RRN'}><Input value={f.rrn} onChange={(e) => setF({ ...f, rrn: e.target.value })} /></Field>
            {screen === 'dispute-search' && <>
              <Field label="TID"><Input value={f.tid} onChange={(e) => setF({ ...f, tid: e.target.value })} /></Field>
              <Field label="Auth Code"><Input value={f.auth} onChange={(e) => setF({ ...f, auth: e.target.value })} /></Field>
              <Field label="From Date"><Input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
              <Field label="To Date"><Input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
            </>}
          </FilterPanel>
        )}
        {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}

        {screen === 'dispute-search' && (
          <DataTable title={`POS Transactions (${txns.length})`} rows={txns} rowKey={(r) => r.rrn} minWidth={1250} emptyText="No transactions match these filters"
            columns={[
              { key: 'date', label: 'Txn Date' }, { key: 'mid', label: 'MID' }, { key: 'dba', label: 'DBA' }, { key: 'tid', label: 'TID' },
              { key: 'auth', label: 'Auth Code' }, { key: 'rrn', label: 'RRN' }, { key: 'card', label: 'Card No.' },
              { key: 'amount', label: 'Amount (PKR)', className: 'text-right', render: (r) => fmtPKR(r.amount) },
              { key: 'case', label: 'Case', render: (r) => { const c = cases.find((x) => x.txn.rrn === r.rrn && x.stage !== 'Resolved' && x.stage !== 'Refunded'); return c ? <span className="text-[11px]">{c.id} · {c.pending ? 'Awaiting Checker' : c.stage}</span> : '—' } },
              { key: 'a', label: 'Action', render: (r) => { const busy = cases.some((x) => x.txn.rrn === r.rrn && x.stage !== 'Resolved' && x.stage !== 'Refunded'); return <span title={busy ? 'A case is already open for this transaction' : 'Raise inquiry'}><Button size="sm" variant="outline" disabled={busy} onClick={() => open('Raise Inquiry', undefined, r)}>Raise Inquiry</Button></span> } },
            ]} />
        )}

        {stage && (
          <DataTable title={`${TITLE[stage]} (${list.length})`} rows={list} rowKey={(r) => r.id} minWidth={1300} emptyText="No cases"
            columns={[
              ...caseCols,
              ...(stage === 'Disputed' || stage === 'Retrieval' || stage === 'Returned' ? [{ key: 'da', label: 'Dispute Amount', className: 'text-right', render: (c: DisputeCase) => (c.disputeAmount ? fmtPKR(c.disputeAmount) : '—') }] : []),
              ...(stage === 'Refunded' ? [{ key: 'ra', label: 'Refunded (PKR)', className: 'text-right', render: (c: DisputeCase) => fmtPKR(c.refundAmount ?? 0) }] : []),
              ...(stage === 'Returned' ? [{ key: 'cc', label: 'Checker Comment', className: 'max-w-[220px] whitespace-normal text-[11px] text-danger', render: (c: DisputeCase) => c.checkerComment ?? '—' }] : []),
              { key: 'st', label: 'Status', render: (c: DisputeCase) => <Status value={c.pending ? 'Pending' : c.stage === 'Resolved' || c.stage === 'Refunded' ? 'Completed' : c.stage === 'Returned' ? 'Returned' : 'Active'} /> },
              { key: 'a', label: 'Actions', render: (c: DisputeCase) => (
                <div className="flex flex-wrap items-center gap-1">
                  <IconAction title="View case" onClick={() => setView(c)}><Eye className="h-3.5 w-3.5" /></IconAction>
                  {c.pending && <span className="text-[11px] text-amber">{c.pending} awaiting Checker</span>}
                  {actionsFor(c).map((a) => <Button key={a} size="sm" variant={a === 'Resolve' ? 'ghost' : 'outline'} onClick={() => open(a, c)}>{a}</Button>)}
                </div>
              ) },
            ]} />
        )}

        {screen === 'dispute-checker' && (
          <DataTable title={`Requests Pending (${pending.length})`} rows={pending} rowKey={(r) => r.id} minWidth={1200} emptyText="No dispute requests pending"
            columns={[
              { key: 'req', label: 'Request', render: (c) => c.pending },
              ...caseCols,
              { key: 'amt', label: 'Requested (PKR)', className: 'text-right', render: (c) => fmtPKR((c.pending === 'Refund' ? c.refundAmount : c.disputeAmount) ?? 0) },
              { key: 'a', label: 'Action', render: (c) => <Button size="sm" onClick={() => { setReview(c); setDecision(''); setErr(''); setForm({ ...form, comment: '' }) }}>Review</Button> },
            ]} />
        )}
      </div>

      <Modal open={!!act} onClose={() => setAct(null)} title={`${act?.action ?? ''}${act?.c ? ` — ${act.c.id}` : ''}`} width="max-w-lg"
        footer={<><Button variant="ghost" onClick={() => setAct(null)}>Cancel</Button><Button onClick={submit}>Submit</Button></>}>
        {act && (
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <ReadField label="RRN" value={(act.txn ?? act.c!.txn).rrn} /><ReadField label="MID" value={(act.txn ?? act.c!.txn).mid} />
              <ReadField label="Amount" value={`PKR ${fmtPKR((act.txn ?? act.c!.txn).amount)}`} />
            </div>
            {act.c?.checkerComment && act.action === 'Resubmit Dispute' && <p className="text-[11.5px] text-danger"><b>Checker comments:</b> {act.c.checkerComment}</p>}
            {needsReason && <Field label="Reason Code" required><Select options={REASON_CODES} value={form.reason} onChange={(e) => { setForm({ ...form, reason: e.target.value }); setErr('') }} /></Field>}
            {needsAmount && <Field label={act.action === 'Propose Refund' ? 'Refund Amount (PKR)' : 'Dispute Amount (PKR)'} required><Input type="number" value={form.amount} onChange={(e) => { setForm({ ...form, amount: e.target.value }); setErr('') }} /></Field>}
            <Field label="Comments" required={act.action !== 'Raise Inquiry' && act.action !== 'Request Retrieval'}><TextArea value={form.comment} onChange={(e) => { setForm({ ...form, comment: e.target.value }); setErr('') }} /></Field>
            {err && <p role="alert" className="text-[11px] text-danger">{err}</p>}
          </div>
        )}
      </Modal>

      <Modal open={!!review} onClose={() => setReview(null)} title={`Review ${review?.pending ?? ''} — ${review?.id ?? ''}`} width="max-w-2xl"
        footer={<><Button variant="ghost" onClick={() => setReview(null)}>Cancel</Button><Button onClick={() => {
          if (!decision) return setErr('Select a decision.')
          const res = decideDispute(review!.id, decision, form.comment)
          if (!res.ok) return setErr(res.message)
          setNotice(res.message); setReview(null)
        }}>Submit</Button></>}>
        {review && (
          <div className="flex flex-col gap-4">
            <CaseFields c={review} />
            <DecisionFields audience="Admin" name="dispute-decision" options={['Approve', 'Return'] as ('Approve' | 'Return')[]} approveValue="Approve" value={decision} onChange={(d) => { setDecision(d); setErr('') }} comment={form.comment} onComment={(c) => { setForm({ ...form, comment: c }); setErr('') }} error={err} />
          </div>
        )}
      </Modal>

      <Modal open={!!view} onClose={() => setView(null)} title={`Case ${view?.id ?? ''}`} width="max-w-2xl" footer={<Button variant="ghost" onClick={() => setView(null)}>Close</Button>}>
        {view && (
          <div className="flex flex-col gap-4">
            <CaseFields c={view} />
            <DataTable title="Case history" rows={view.history.map((h, i) => ({ ...h, k: String(i) }))} rowKey={(r) => r.k} minWidth={520} pageSize={10}
              columns={[{ key: 'on', label: 'Date / Time' }, { key: 'action', label: 'Action' }, { key: 'by', label: 'By' }, { key: 'comment', label: 'Comment', className: 'max-w-[220px] truncate' }]} />
          </div>
        )}
      </Modal>
    </Shell>
  )
}

function CaseFields({ c }: { c: DisputeCase }) {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
      <ReadField label="Case ID" value={c.id} /><ReadField label="Stage" value={c.pending ? `${c.stage} · ${c.pending} awaiting Checker` : c.stage} /><ReadField label="Opened" value={c.opened} />
      <ReadField label="MID" value={c.txn.mid} /><ReadField label="DBA" value={c.txn.dba} /><ReadField label="TID" value={c.txn.tid} />
      <ReadField label="RRN" value={c.txn.rrn} /><ReadField label="Auth Code" value={c.txn.auth} /><ReadField label="Card No." value={c.txn.card} />
      <ReadField label="Txn Date" value={c.txn.date} /><ReadField label="Txn Amount" value={`PKR ${fmtPKR(c.txn.amount)}`} /><ReadField label="Reason" value={c.reason} />
      {c.disputeAmount != null && <ReadField label="Dispute Amount" value={`PKR ${fmtPKR(c.disputeAmount)}`} />}
      {c.refundAmount != null && <ReadField label="Refund Amount" value={`PKR ${fmtPKR(c.refundAmount)}`} />}
    </div>
  )
}

const TITLE: Record<Stage, string> = { Inquiry: 'Inquiries', Retrieval: 'Retrievals', Disputed: 'Disputed', Returned: 'Returned Disputes', Refunded: 'Refunded', Resolved: 'Resolved' }
const BLANK = { mid: '', rrn: '', tid: '', auth: '', from: '', to: '' }

export const args = {
  screen: 'dispute-search',
}

export const argTypes = {
  screen: { control: 'select', options: ['dispute-search', 'dispute-inquiries', 'dispute-retrievals', 'dispute-disputed', 'dispute-returned', 'dispute-refunded', 'dispute-resolved', 'dispute-checker'] },
}
