import React, { useMemo, useState } from 'react'
import { CheckCheck } from 'lucide-react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { Button, DataTable, Modal, Notice, PageHeader, ReadField, Status } from '../shared/mms/ui'
import { DecisionFields } from '../shared/mms/checker'
import { MERCHANTS } from '../shared/mms/data'
import {
  useTerminals, useTerminalRequests, useSoundboxRequests, useMerchants, decideTerminal, decideSoundboxes,
  type Decision, type SoundboxRequest,
} from '../shared/mms/workflow'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function CheckerDeviceReview(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, ['c-terminal', 'c-soundbox'], props.onNavigate)
  const [terminals] = useTerminals()
  const [treqs] = useTerminalRequests()
  const [merchants] = useMerchants()
  const [sbreqs] = useSoundboxRequests()
  const [review, setReview] = useState<string | null>(null)
  const [sbReview, setSbReview] = useState<SoundboxRequest | null>(null)
  const [bulk, setBulk] = useState(false)
  const [sel, setSel] = useState<string[]>([])
  const [decision, setDecision] = useState<string>('')
  const [comment, setComment] = useState('')
  const [err, setErr] = useState('')
  const [notice, setNotice] = useState('')
  const reset = () => { setDecision(''); setComment(''); setErr('') }
  const go = (s: string) => { setNotice(''); setSel([]); nav(s) }

  const termRows = useMemo(() => treqs.filter((r) => r.status === 'Pending').map((r) => {
    const t = terminals.find((x) => x.tid === r.tid)
    const m = merchants.find((x) => x.mid === t?.mid) ?? MERCHANTS.find((x) => x.mid === t?.mid)
    return { ...r, t, m }
  }), [treqs, terminals, merchants])
  type TermRow = (typeof termRows)[number]
  const current = termRows.find((r) => r.id === review)
  const sbPending = sbreqs.filter((r) => r.status === 'Pending')

  const submitTerminal = () => {
    if (!decision) return setErr('Select a decision.')
    const res = decideTerminal(review!, decision as Decision, comment)
    if (!res.ok) return setErr(res.message)
    setNotice(res.message); setReview(null); reset()
  }
  const submitSb = (ids: string[]) => {
    if (!decision) return setErr('Select a decision.')
    const res = decideSoundboxes(ids, decision as 'Approve' | 'Reject', comment)
    if (!res.ok) return setErr(res.message)
    setNotice(res.message); setBulk(false); setSbReview(null); setSel([]); reset()
  }

  return (
    <Shell screen={screen} onNavigate={go} onLogout={props.onLogout}>
      {screen === 'checker-review-terminal' && (
        <>
          <PageHeader group="Terminal Management" title="Checker Review Terminal" />
          <div className="flex flex-col gap-3">
            {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
            <DataTable title={`Terminals Pending Review (${termRows.length})`} rows={termRows} rowKey={(r) => r.id} minWidth={1700} emptyText="No terminal requests pending"
              columns={[
                { key: 'date', label: 'Date' },
                { key: 'merchant', label: 'Merchant', render: (r: TermRow) => r.m?.name ?? '—' },
                { key: 'dba', label: 'DBA', render: (r: TermRow) => r.t?.dba ?? '—' },
                { key: 'mobile', label: 'Mobile Number', render: (r: TermRow) => r.m?.mobile ?? '—' },
                { key: 'mid', label: 'MID', render: (r: TermRow) => r.t?.mid ?? '—' },
                { key: 'cnic', label: 'CNIC/NTN', render: (r: TermRow) => r.m?.ntn || r.m?.cnic || '—' },
                { key: 'acct', label: 'Account Number', render: (r: TermRow) => <span className="font-mono text-[11px]">{r.m?.iban.slice(-14) ?? '—'}</span> },
                { key: 'iban', label: 'IBAN', render: (r: TermRow) => <span className="font-mono text-[11px]">{r.m?.iban ?? '—'}</span> },
                { key: 'operation', label: 'Operation' },
                { key: 'comment', label: 'Comment', className: 'max-w-[220px] truncate' },
                { key: 'a', label: 'Action', render: (r: TermRow) => <Button size="sm" onClick={() => { reset(); setReview(r.id) }}>Review</Button> },
              ]}
            />
          </div>
          <Modal open={!!current} onClose={() => { setReview(null); reset() }} title="Terminal Review" width="max-w-2xl"
            footer={<><Button variant="ghost" onClick={() => { setReview(null); reset() }}>Cancel</Button><Button onClick={submitTerminal}>Submit</Button></>}>
            {current && (
              <>
                <h4 className="mb-2 text-[12px] font-medium text-ink">Terminal</h4>
                <div className="mb-4 grid grid-cols-2 gap-3 rounded-sm border border-line bg-[#fafbf9] p-3 sm:grid-cols-3">
                  <ReadField label="TID" value={current.tid} />
                  <ReadField label="Serial No." value={current.t?.serial} />
                  <ReadField label="Model" value={current.t?.model} />
                  <ReadField label="Terminal Type" value={current.t?.type ?? 'Fixed POS'} />
                  <ReadField label="Payment Method" value={current.t?.method ?? 'POS'} />
                  {current.t?.method === 'Raast QR' && <><ReadField label="QR Type" value={current.t.qrType} /><ReadField label={`Raast Alias (${current.t.aliasType})`} value={current.t.alias} /></>}
                  {current.t?.method === 'Soundbox' && <><ReadField label="Soundbox Serial" value={current.t.soundboxSerial} /><ReadField label="Language" value={current.t.language} /></>}
                  {current.changes && (
                    <div className="col-span-2 sm:col-span-3">
                      <div className="text-[11px] text-muted">Requested changes</div>
                      <ul className="mt-1 space-y-0.5 text-[12px]">
                        {Object.entries(current.changes).map(([k, v]) => <li key={k}><b className="font-medium">{k}</b>: <span className="text-muted line-through">{String((current.t as Record<string, unknown> | undefined)?.[k] ?? '—')}</span> → <span className="text-ink">{String(v)}</span></li>)}
                      </ul>
                    </div>
                  )}
                  <ReadField label="Location" value={current.t?.location} />
                  <ReadField label="Operation" value={current.operation} />
                  <ReadField label="Status" value={<Status value={current.t?.status ?? 'Pending'} />} />
                </div>
                <h4 className="mb-2 text-[12px] font-medium text-ink">Merchant</h4>
                <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <ReadField label="MID" value={current.t?.mid} /><ReadField label="DBA" value={current.t?.dba} /><ReadField label="Merchant" value={current.m?.name} />
                  <ReadField label="Mobile" value={current.m?.mobile} /><ReadField label="CNIC" value={current.m?.cnic} /><ReadField label="IBAN" value={current.m?.iban} />
                </div>
                <p className="mb-3 text-[11.5px] text-muted"><b className="text-ink">Maker comment:</b> {current.comment}</p>
                <DecisionFields name="t-decision" options={['Approve', 'Return', 'Reject'] as Decision[]} approveValue="Approve" value={decision as Decision} onChange={(d) => { setDecision(d); setErr('') }} comment={comment} onComment={setComment} error={err} />
              </>
            )}
          </Modal>
        </>
      )}

      {screen === 'soundbox-pending' && (
        <>
          <PageHeader group="Soundbox Management" title="Soundbox Devices Pending" />
          <div className="flex flex-col gap-3">
            {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
            <DataTable title={`Pending Device Requests (${sbPending.length})`}
              actions={<Button onClick={() => { reset(); setBulk(true) }}><CheckCheck className="h-3.5 w-3.5" />Bulk Approve</Button>}
              rows={sbPending} rowKey={(r) => r.id} selectable selected={sel} onSelectedChange={setSel} minWidth={1100} emptyText="No records found"
              columns={[
                { key: 'sr', label: 'Serial Number', render: (_r, i) => i + 1 },
                { key: 'imei', label: 'Device IMEI', render: (r) => <span className="font-mono text-[11px]">{r.imei}</span> },
                { key: 'serial', label: 'Device Serial Number' },
                { key: 'model', label: 'Device Model' },
                { key: 'type', label: 'Request Type' },
                { key: 'description', label: 'Request Description', className: 'max-w-[280px] truncate' },
                { key: 'a', label: 'Action', render: (r) => <Button size="sm" onClick={() => { reset(); setSbReview(r) }}>Review</Button> },
              ]}
            />
          </div>
          <Modal open={bulk || !!sbReview} onClose={() => { setBulk(false); setSbReview(null); reset() }} title={bulk ? 'Bulk Approve' : 'Review Device Request'} width="max-w-md"
            footer={<><Button variant="ghost" onClick={() => { setBulk(false); setSbReview(null); reset() }}>Cancel</Button><Button onClick={() => submitSb(bulk ? sel : [sbReview!.id])}>Submit</Button></>}>
            {bulk ? (
              <p className="mb-3 text-[12px]">{sel.length ? <><b>{sel.length}</b> device request(s) selected.</> : 'No requests selected. Select rows in the table first.'}</p>
            ) : sbReview && (
              <div className="mb-4 grid grid-cols-2 gap-3">
                <ReadField label="Device Serial Number" value={sbReview.serial} /><ReadField label="Device IMEI" value={sbReview.imei} />
                <ReadField label="Device Model" value={sbReview.model} /><ReadField label="Request Type" value={sbReview.type} />
                <div className="col-span-2"><ReadField label="Request Description" value={sbReview.description} /></div>
              </div>
            )}
            <DecisionFields name="sb-decision" options={['Approve', 'Reject'] as ('Approve' | 'Reject')[]} approveValue="Approve" value={decision as 'Approve' | 'Reject' | ''} onChange={(d) => { setDecision(d); setErr('') }} comment={comment} onComment={setComment} commentLabel="Reason" error={err} />
          </Modal>
        </>
      )}
    </Shell>
  )
}

export const args = {
  screen: 'checker-review-terminal',
}

export const argTypes = {
  screen: { control: 'radio', options: ['checker-review-terminal', 'soundbox-pending'] },
}
