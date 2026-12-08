import React, { useMemo, useState } from 'react'
import { Eye } from 'lucide-react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { usePersistent } from '../shared/mms/store'
import { submitRecovery } from '../shared/mms/workflow'
import { Button, DataTable, Field, FilterPanel, IconAction, Input, Modal, Notice, PageHeader, Panel, ReadField, Select, Status, TextArea } from '../shared/mms/ui'
import { AUDIT, REASONS, RECOVERIES, RECOVERY_MERCHANTS, type AuditRow, type Recovery, type RecoveryMerchant } from '../shared/mms/data2'
import { fmtPKR } from '../shared/mms/data'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function RecoveryModule(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, 'recovery', props.onNavigate)
  const [recs, setRecs] = usePersistent<Recovery[]>('recoveries', RECOVERIES)
  const [audit, setAudit] = usePersistent<AuditRow[]>('recovery-audit', AUDIT)
  const [notice, setNotice] = useState('')
  const [initiate, setInitiate] = useState<RecoveryMerchant | null>(null)
  const [review, setReview] = useState<Recovery | null>(null)
  const [viewDone, setViewDone] = useState<Recovery | null>(null)
  const go = (s: string) => { setNotice(''); setReview(null); nav(s) }

  const create = (m: RecoveryMerchant, amount: number, reason: string, comment: string, reference: string) => {
    const id = `RCV-${String(5101 + recs.length).padStart(6, '0')}`
    setRecs([{ id, mid: m.mid, name: m.name, dba: m.dba, bank: m.bank, beneficiary: m.beneficiary, iban: m.iban, amount, settled: 0, reason, comment, requester: 'test.maker', created: today(), updated: today(), recoveryDate: '—', status: 'Pending', operation: 'Initiated', reference }, ...recs])
    setNotice(`Recovery ${id} of PKR ${fmtPKR(amount)} initiated for ${m.dba}. See Pending Recoveries.`)
    setInitiate(null)
  }
  const complete = (r: Recovery, amount: number, comment: string) => {
    const res = submitRecovery(r.id, amount, comment)
    setNotice(res.message); setReview(null)
  }


  return (
    <Shell screen={screen} onNavigate={go} onLogout={props.onLogout}>
      {screen === 'initiate-recovery' && (
        <>
          <MerchantSearch notice={notice} clearNotice={() => setNotice('')} onInitiate={setInitiate} />
          <RecoveryModal merchant={initiate} onCancel={() => setInitiate(null)} onSubmit={create} />
        </>
      )}

      {screen === 'pending-recoveries' && (review ? (
        <RecoveryDetails key={review.id} rec={review} onBack={() => setReview(null)} onSubmit={complete} />
      ) : (
        <>
          <PageHeader group="Recovery" title="Pending Recoveries" />
          {notice && <div className="mb-3"><Notice onClose={() => setNotice('')}>{notice}</Notice></div>}
          <DataTable title="Pending Recoveries" rows={recs.filter((r) => r.status === 'Pending' || r.status === 'Awaiting Approval')} rowKey={(r) => r.id} minWidth={1100} emptyText="No records found"
            columns={[
              { key: 'mid', label: 'Source MID' },
              { key: 'updated', label: 'Updated Date' },
              { key: 'dba', label: 'DBA Name' },
              { key: 'bank', label: 'Merchant Bank Name' },
              { key: 'beneficiary', label: 'Merchant Beneficiary Name' },
              { key: 'operation', label: 'Operation' },
              { key: 'st', label: 'Status', render: (r) => <Status value={r.status} /> },
              { key: 'cc', label: 'Checker Comment', className: 'max-w-[220px] whitespace-normal text-[11px] text-danger', render: (r) => r.checkerComment ?? '—' },
              { key: 'a', label: 'Action', render: (r) => <span title={r.status === 'Awaiting Approval' ? 'Awaiting Checker decision' : 'Review'}><Button size="sm" disabled={r.status !== 'Pending'} onClick={() => setReview(r)}>Review</Button></span> },
            ]}
          />
        </>
      ))}

      {screen === 'completed-recoveries' && (
        <>
          <PageHeader group="Recovery" title="Completed Recoveries" />
          <DataTable title="Completed Recoveries" rows={recs.filter((r) => r.status === 'Completed')} rowKey={(r) => r.id} minWidth={1400} emptyText="No records found"
            columns={[
              { key: 'mid', label: 'Source MID' },
              { key: 'requester', label: 'Requester' },
              { key: 'recoveryDate', label: 'Recovery Date' },
              { key: 'name', label: 'Merchant Name' },
              { key: 'bank', label: 'Merchant Bank Name' },
              { key: 'beneficiary', label: 'Merchant Beneficiary Name' },
              { key: 'amount', label: 'Recovery Amount', className: 'text-right', render: (r) => fmtPKR(r.amount) },
              { key: 'settled', label: 'Settled Amount', className: 'text-right', render: (r) => fmtPKR(r.settled) },
              { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> },
              { key: 'a', label: 'Action', render: (r) => <IconAction title="View" onClick={() => setViewDone(r)}><Eye className="h-3.5 w-3.5" /></IconAction> },
            ]}
          />
          <Modal open={!!viewDone} onClose={() => setViewDone(null)} title={`Recovery ${viewDone?.id ?? ''}`} footer={<Button variant="ghost" onClick={() => setViewDone(null)}>Close</Button>}>
            {viewDone && <KeyValues rec={viewDone} />}
          </Modal>
        </>
      )}

      {screen === 'recovery-audit' && <Audit rows={audit} />}
    </Shell>
  )
}

export const args = {
  screen: 'initiate-recovery',
}

export const argTypes = {
  screen: { control: 'select', options: ['initiate-recovery', 'pending-recoveries', 'completed-recoveries', 'recovery-audit'] },
}

/* ---------- Initiate Recovery ---------- */

const BLANK = { mid: '', name: '', dba: '' }
function MerchantSearch({ onInitiate, notice, clearNotice }: { onInitiate: (m: RecoveryMerchant) => void; notice: string; clearNotice: () => void }) {
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const rows = useMemo(() => RECOVERY_MERCHANTS.filter((m) => m.mid.includes(q.mid) && m.name.toLowerCase().includes(q.name.toLowerCase()) && m.dba.toLowerCase().includes(q.dba.toLowerCase())), [q])
  return (
    <>
      <PageHeader group="Recovery" title="Initiate Recovery" />
      <div className="flex flex-col gap-3">
        <FilterPanel onSearch={() => setQ(f)} onReset={() => { setF(BLANK); setQ(BLANK) }}>
          <Field label="MID"><Input value={f.mid} onChange={(e) => setF({ ...f, mid: e.target.value })} /></Field>
          <Field label="Merchant Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Doing Business As"><Input value={f.dba} onChange={(e) => setF({ ...f, dba: e.target.value })} /></Field>
        </FilterPanel>
        {notice && <Notice onClose={clearNotice}>{notice}</Notice>}
        <DataTable title="Merchants" rows={rows} rowKey={(r) => r.mid} minWidth={1600} emptyText="No records found"
          columns={[
            { key: 'mid', label: 'Merchant ID' },
            { key: 'name', label: 'Merchant Name' },
            { key: 'dba', label: 'DBA' },
            { key: 'city', label: 'City' },
            { key: 'iban', label: 'IBAN' },
            { key: 'bank', label: 'Merchant Bank Name' },
            { key: 'beneficiary', label: 'Merchant Beneficiary Name' },
            { key: 'mcc', label: 'MCC' },
            { key: 'email', label: 'Email' },
            { key: 'a', label: 'Action', render: (r) => <Button size="sm" onClick={() => onInitiate(r)}>Initiate Recovery</Button> },
          ]}
        />
      </div>
    </>
  )
}

function RecoveryModal({ merchant, onCancel, onSubmit }: { merchant: RecoveryMerchant | null; onCancel: () => void; onSubmit: (m: RecoveryMerchant, amount: number, reason: string, comment: string, reference: string) => void }) {
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [comment, setComment] = useState('')
  const [e, setE] = useState<Record<string, string>>({})
  const [reference] = useState(() => `REF-${String(Date.now()).slice(-6)}`)
  const close = () => { setAmount(''); setReason(''); setComment(''); setE({}); onCancel() }
  const submit = () => {
    const x: Record<string, string> = {}
    const n = Number(amount)
    if (!amount || !(n > 0)) x.amount = 'Enter an amount greater than 0'
    if (!reason) x.reason = 'Select a reason'
    if (!comment.trim()) x.comment = 'Comment is required'
    setE(x)
    if (Object.keys(x).length) return
    onSubmit(merchant!, n, reason, comment.trim(), reference)
    setAmount(''); setReason(''); setComment(''); setE({})
  }
  return (
    <Modal open={!!merchant} onClose={close} title="Recovery" width="max-w-2xl" footer={<><Button variant="ghost" onClick={close}>Cancel</Button><Button onClick={submit}>Submit</Button></>}>
      {merchant && (
        <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          <Field label="Merchant ID"><Input disabled value={merchant.mid} /></Field>
          <Field label="Merchant Name"><Input disabled value={merchant.name} /></Field>
          <Field label="Doing Business As"><Input disabled value={merchant.dba} /></Field>
          <Field label="IBAN"><Input disabled value={merchant.iban} /></Field>
          <Field label="Merchant Bank Name"><Input disabled value={merchant.bank} /></Field>
          <Field label="Merchant Beneficiary Name"><Input disabled value={merchant.beneficiary} /></Field>
          <Field label="Reference No."><Input disabled value={reference} /></Field>
          <Field label="Amount" required error={e.amount}><Input type="number" value={amount} invalid={!!e.amount} onChange={(ev) => { setAmount(ev.target.value); setE({ ...e, amount: '' }) }} /></Field>
          <Field label="Reason" required error={e.reason}><Select options={REASONS} value={reason} invalid={!!e.reason} onChange={(ev) => { setReason(ev.target.value); setE({ ...e, reason: '' }) }} /></Field>
          <Field label="Comment" required error={e.comment} className="sm:col-span-2"><TextArea value={comment} onChange={(ev) => { setComment(ev.target.value); setE({ ...e, comment: '' }) }} /></Field>
        </div>
      )}
    </Modal>
  )
}

/* ---------- Recovery Details ---------- */

function RecoveryDetails({ rec, onBack, onSubmit }: { rec: Recovery; onBack: () => void; onSubmit: (r: Recovery, amount: number, comment: string) => void }) {
  const [amount, setAmount] = useState(String(rec.amount))
  const [comment, setComment] = useState(rec.comment)
  const [err, setErr] = useState('')
  return (
    <>
      <PageHeader group="Recovery" title="Recovery Details" />
      <Panel>
        <KeyValues rec={rec} />
        <div className="mt-5 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-line pt-4 md:grid-cols-2">
          <Field label="Amount" required error={err}><Input type="number" value={amount} invalid={!!err} onChange={(e) => { setAmount(e.target.value); setErr('') }} /></Field>
          <Field label="Comment" className="md:col-span-2"><TextArea value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={onBack}>Back</Button>
          <Button onClick={() => { const n = Number(amount); if (!amount || !(n > 0)) return setErr('Enter an amount greater than 0'); onSubmit(rec, n, comment) }}>Submit</Button>
        </div>
      </Panel>
    </>
  )
}

function KeyValues({ rec }: { rec: Recovery }) {
  const kv: [string, string][] = [
    ['Recovery ID', rec.id], ['Source MID', rec.mid], ['Merchant Name', rec.name], ['DBA Name', rec.dba], ['Merchant Bank Name', rec.bank], ['Merchant Beneficiary Name', rec.beneficiary],
    ['IBAN', rec.iban], ['Reference', rec.reference], ['Reason', rec.reason], ['Requested Amount', `PKR ${fmtPKR(rec.amount)}`], ['Requester', rec.requester], ['Initiated On', rec.created],
    ...(rec.status === 'Completed' ? ([['Settled Amount', `PKR ${fmtPKR(rec.settled)}`], ['Recovery Date', rec.recoveryDate], ['Comment', rec.comment]] as [string, string][]) : []),
  ]
  return (
    <dl className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
      {kv.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 border-b border-line py-2 text-[12px]">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 truncate text-right font-medium text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

/* ---------- Recovery Audit ---------- */

function Audit({ rows }: { rows: AuditRow[] }) {
  const [mid, setMid] = useState('')
  const [q, setQ] = useState('')
  const list = rows.filter((r) => r.mid.includes(q))
  return (
    <>
      <PageHeader group="Recovery" title="Recovery Audit" />
      <div className="flex flex-col gap-3">
        <FilterPanel onSearch={() => setQ(mid)} onReset={() => { setMid(''); setQ('') }}>
          <Field label="Merchant ID"><Input value={mid} onChange={(e) => setMid(e.target.value)} /></Field>
        </FilterPanel>
        <DataTable title="Recovery Audit" rows={list} rowKey={(r) => r.batch + r.recoveryId} minWidth={1700} emptyText="No records found"
          columns={[
            { key: 'date', label: 'Date' },
            { key: 'batch', label: 'Batch ID' },
            { key: 'recoveryId', label: 'Recovery ID' },
            { key: 'mid', label: 'Merchant ID' },
            { key: 'thirdParty', label: 'Third Party Record ID' },
            { key: 'rrn', label: 'RRN' },
            { key: 'msgId', label: 'Message ID' },
            { key: 'total', label: 'Total Recovered Amount', className: 'text-right', render: (r) => fmtPKR(r.total) },
            { key: 'pending', label: 'Already Pending Amount', className: 'text-right', render: (r) => fmtPKR(r.pending) },
            { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> },
            { key: 'reference', label: 'Reference' },
          ]}
        />
      </div>
    </>
  )
}

function today() {
  const d = new Date()
  return `${String(d.getDate()).padStart(2, '0')}-${d.toLocaleString('en', { month: 'short' })}-${d.getFullYear()}`
}
