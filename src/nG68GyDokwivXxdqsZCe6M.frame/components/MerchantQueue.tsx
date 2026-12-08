import React, { useMemo, useState } from 'react'
import { CheckCheck, AlertTriangle } from 'lucide-react'
import { Button, DataTable, Field, FilterPanel, Input, Modal, Notice, PageHeader } from '../../shared/mms/ui'
import { DecisionFields, QueuePie, PIE } from '../../shared/mms/checker'
import { useMerchantRequests, decideMerchants, type Decision, type MerchantRequest } from '../../shared/mms/workflow'
import { inRange } from '../../shared/mms/data'

type Props = {
  group: string; title: string; source: 'portal' | 'app'; queue: 'pending' | 'returned'
  notice: string; onNotice: (n: string) => void; onReview: (id: string) => void
}

export function MerchantQueue({ group, title, source, queue, notice, onNotice, onReview }: Props) {
  const [reqs] = useMerchantRequests()
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [sel, setSel] = useState<string[]>([])
  const [bulk, setBulk] = useState(false)
  const [decision, setDecision] = useState<Decision | ''>('')
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')

  const mine = useMemo(() => reqs.filter((r) => r.source === source && r.queue === queue), [reqs, source, queue])
  const pending = useMemo(() => mine.filter((r) => r.status === 'Pending'), [mine])
  const rows = useMemo(() => pending.filter((r) => match(r, q)), [pending, q])
  const selected = pending.filter((r) => sel.includes(r.id))
  const eligible = selected.filter((r) => r.risk.length === 0)
  const flagged = pending.filter((r) => r.risk.length > 0).length

  const closeBulk = () => { setBulk(false); setDecision(''); setReason(''); setErr('') }
  const submitBulk = () => {
    if (!decision) return setErr('Select a decision.')
    const res = decideMerchants(sel, decision, reason)
    if (!res.ok) return setErr(res.message)
    onNotice(res.message); setSel([]); closeBulk()
  }

  return (
    <>
      <PageHeader group={group} title={title} actions={
        <QueuePie title="Queue status" segments={[
          { label: 'Pending', value: pending.length - flagged, color: PIE.pending },
          { label: 'Risk flagged', value: flagged, color: PIE.flagged },
          { label: 'Processed', value: mine.length - pending.length, color: PIE.done },
        ]} />
      } />
      <div className="flex flex-col gap-3">
        <FilterPanel defaultOpen={false} title="Filters" onSearch={() => setQ(f)} onReset={() => { setF(BLANK); setQ(BLANK) }}>
          <Field label="Merchant Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Doing Business As"><Input value={f.dba} onChange={(e) => setF({ ...f, dba: e.target.value })} /></Field>
          <Field label="CNIC"><Input value={f.cnic} onChange={(e) => setF({ ...f, cnic: e.target.value })} placeholder="00000-0000000-0" /></Field>
          <Field label="IBAN"><Input value={f.iban} onChange={(e) => setF({ ...f, iban: e.target.value })} /></Field>
          <Field label="From Date"><Input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
          <Field label="To Date"><Input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
        </FilterPanel>
        {notice && <Notice onClose={() => onNotice('')}>{notice}</Notice>}
        <DataTable
          title={`${title} (${rows.length})`}
          actions={<Button onClick={() => { setErr(''); setBulk(true) }}><CheckCheck className="h-3.5 w-3.5" />Bulk Approve</Button>}
          rows={rows} rowKey={(r) => r.id} selectable selected={sel} onSelectedChange={setSel} minWidth={1800}
          emptyText={q === BLANK ? 'No records pending review' : 'No records match these filters'}
          columns={[
            { key: 'date', label: 'Date' },
            ...(source === 'app' ? [{ key: 'appRef', label: 'Application Ref.' }] : []),
            { key: 'name', label: 'Merchant Name', render: (r: MerchantRequest) => (
              <span className="flex items-center gap-1.5">
                {r.form.merchantName}
                {r.risk.length > 0 && <span title={r.risk.join('\n')} className="inline-flex items-center gap-0.5 rounded-sm bg-danger-soft px-1 text-[10px] font-medium text-danger"><AlertTriangle className="h-3 w-3" />Risk</span>}
              </span>
            ) },
            { key: 'dba', label: 'DBA', render: (r: MerchantRequest) => r.form.dba },
            { key: 'ntn', label: 'CNIC/NTN', render: (r: MerchantRequest) => r.form.ntn || r.form.cnic },
            { key: 'cnic', label: 'CNIC', render: (r: MerchantRequest) => r.form.cnic },
            { key: 'mobile', label: 'Mobile Number', render: (r: MerchantRequest) => r.form.contact },
            { key: 'payee', label: 'Payee Name', render: (r: MerchantRequest) => r.form.payee },
            { key: 'iban', label: 'IBAN', render: (r: MerchantRequest) => <span className="font-mono text-[11px]">{r.form.iban}</span> },
            { key: 'branch', label: 'Branch Code', render: (r: MerchantRequest) => r.form.branch },
            { key: 'operation', label: 'Operation' },
            { key: 'comment', label: 'Comment', className: 'max-w-[240px] truncate', render: (r: MerchantRequest) => <span title={r.makerComment}>{r.makerComment || '—'}</span> },
            { key: 'a', label: 'Action', render: (r: MerchantRequest) => <Button size="sm" onClick={() => onReview(r.id)}>Review</Button> },
          ]}
        />
      </div>

      <Modal open={bulk} onClose={closeBulk} title="Bulk Approve" width="max-w-md"
        footer={<><Button variant="ghost" onClick={closeBulk}>Cancel</Button><Button onClick={submitBulk}>Submit</Button></>}>
        <p className="mb-3 text-[12px] text-ink">
          {sel.length === 0 ? 'No records selected. Select rows in the table first.' : <><b>{selected.length}</b> selected · <b>{eligible.length}</b> eligible</>}
        </p>
        {selected.length > eligible.length && <p className="mb-3 text-[11px] text-danger">{selected.length - eligible.length} risk-flagged record(s) will be skipped — review them individually.</p>}
        <DecisionFields name="bulk-decision" options={['Approve', 'Return', 'Reject'] as Decision[]} approveValue="Approve" value={decision} onChange={(d) => { setDecision(d); setErr('') }} comment={reason} onComment={setReason} commentLabel="Reason" error={err} />
      </Modal>
    </>
  )
}

const BLANK = { name: '', dba: '', cnic: '', iban: '', from: '', to: '' }
function match(r: MerchantRequest, q: typeof BLANK) {
  const has = (v: string, s: string) => v.toLowerCase().includes(s.trim().toLowerCase())
  return has(r.form.merchantName, q.name) && has(r.form.dba, q.dba) && has(r.form.cnic, q.cnic) && has(r.form.iban.replace(/\s/g, ''), q.iban.replace(/\s/g, '')) && inRange(r.date, q.from, q.to)
}
