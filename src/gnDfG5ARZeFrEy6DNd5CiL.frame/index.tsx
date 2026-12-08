import React, { useState } from 'react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { useRefundQueue, useRefundReturned, submitRefund } from '../shared/mms/workflow'
import { Button, Confirm, DataTable, Field, FilterPanel, Input, Modal, Notice, PageHeader, ReadField, Select, Status } from '../shared/mms/ui'
import { REFUND_TXNS, MERCHANTS, fmtPKR, inRange } from '../shared/mms/data'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }
type Txn = (typeof REFUND_TXNS)[number]

export default function RefundShortcharge(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, 'refund', props.onNavigate)
  const [queue] = useRefundQueue()
  const requests = queue.filter((r) => r.status === 'Pending').map((r) => r.rrn)
  const [returned] = useRefundReturned()
  const [f, setF] = useState(BLANK)
  const [results, setResults] = useState<Txn[] | null>(null)
  const [dateErr, setDateErr] = useState('')
  const [act, setAct] = useState<Txn | null>(null)
  const [type, setType] = useState('')
  const [amount, setAmount] = useState('')
  const [amtErr, setAmtErr] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [notice, setNotice] = useState('')

  const search = () => {
    if (!f.from || !f.to || !f.mid.trim()) return setDateErr('From Date, To Date and Merchant ID are required.')
    if (f.from && f.to && f.to < f.from) return setDateErr('To Date must be on or after From Date')
    setDateErr('')
    setResults(REFUND_TXNS.filter((t) => t.mid.includes(f.mid) && t.tid.includes(f.tid.toUpperCase()) && t.rrn.includes(f.rrn) && t.invoice.includes(f.stan) && inRange(t.date, f.from, f.to)))
  }
  const openAct = (t: Txn) => { setAct(t); setType(''); setAmount(''); setAmtErr('') }
  const proceed = () => {
    if (!type) return setAmtErr('Select request type')
    const n = Number(amount)
    if (!amount || n <= 0) return setAmtErr('Enter a valid amount')
    if (n > act!.amount) return setAmtErr(`Amount cannot exceed original amount PKR ${fmtPKR(act!.amount)}`)
    setAmtErr(''); setConfirm(true)
  }

  return (
    <Shell screen={screen} onNavigate={(s) => { setNotice(''); nav(s) }} onLogout={props.onLogout}>
      {screen === 'refund' && (
        <>
          <PageHeader group="Refund & Shortcharge" title="Refund / ShortCharge" />
          <div className="flex flex-col gap-3">
            <FilterPanel onSearch={search} onReset={() => { setF(BLANK); setResults(null); setDateErr('') }}>
              <Field label="From Date" required><Input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
              <Field label="To Date" required error={dateErr}><Input type="date" invalid={!!dateErr} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
              <Field label="Merchant ID" required><Input value={f.mid} onChange={(e) => setF({ ...f, mid: e.target.value })} /></Field>
              <Field label="Terminal ID"><Input value={f.tid} onChange={(e) => setF({ ...f, tid: e.target.value })} /></Field>
              <Field label="RRN"><Input value={f.rrn} onChange={(e) => setF({ ...f, rrn: e.target.value })} /></Field>
              <Field label="Invoice/STAN"><Input value={f.stan} onChange={e=>setF({...f,stan:e.target.value})} placeholder="Enter STAN"/></Field>
            </FilterPanel>
            {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
            <DataTable title="Transactions" rows={results ?? []} rowKey={(r) => r.rrn} minWidth={1100} emptyText={results ? 'No transactions match these filters' : 'No records found'}
              columns={[
                {key:'date',label:'Transaction Date'},{key:'mid',label:'MID'},{key:'name',label:'Merchant Name',render:r=>MERCHANTS.find(m=>m.mid===r.mid)?.name??r.dba},{key:'tid',label:'TID'},{key:'invoice',label:'Invoice/STAN'},{key:'rrn',label:'RRN'},{key:'amount',label:'Amount',render:r=>fmtPKR(r.amount)},
                { key: 's', label: 'Status', render: (r) => <Status value={requests.includes(r.rrn) ? 'Pending' : 'Settled'} /> },
                { key: 'a', label: 'Action', render: (r) => <Button size="sm" disabled={requests.includes(r.rrn)} onClick={() => openAct(r)}>{requests.includes(r.rrn) ? 'Requested' : 'Initiate'}</Button> },
              ]}
            />
          </div>
          <Modal open={!!act && !confirm} onClose={() => setAct(null)} title="Initiate Refund/Shortcharge" footer={<><Button variant="ghost" onClick={() => setAct(null)}>Cancel</Button><Button onClick={proceed}>Proceed</Button></>}>
            {act && (
              <>
                <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <ReadField label="MID" value={act.mid} /><ReadField label="TID" value={act.tid} /><ReadField label="RRN" value={act.rrn} />
                  <ReadField label="DBA" value={act.dba} /><ReadField label="Original Amount" value={`PKR ${fmtPKR(act.amount)}`} /><ReadField label="Txn Date" value={act.date} />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Request Type" required><Select options={['Refund', 'Shortcharge']} value={type} onChange={(e) => setType(e.target.value)} /></Field>
                  <Field label="Amount (PKR)" required><Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
                </div>
                {amtErr && <p className="mt-2 text-[11px] text-danger">{amtErr}</p>}
              </>
            )}
          </Modal>
          <Confirm open={confirm} message={<>Submit {type} of <b>PKR {fmtPKR(Number(amount))}</b> for RRN <b>{act?.rrn}</b>?</>}
            onCancel={() => setConfirm(false)}
            onConfirm={() => { if (!requests.includes(act!.rrn)) submitRefund(act!, type, Number(amount)); setNotice(`${type} request for RRN ${act!.rrn} sent to the Checker's Refund/ShortCharge Pending queue.`); setConfirm(false); setAct(null) }}
          />
        </>
      )}
      {screen === 'refund-returned' && (
        <>
          <PageHeader group="Refund & Shortcharge" title="Refund/Shortcharge Returned" />
          <DataTable title="Returned Requests" rows={returned} rowKey={(r) => r.rrn} minWidth={1000}
            columns={[
              { key: 'date', label: 'Txn Date' },
              { key: 'mid', label: 'MID' },
              { key: 'tid', label: 'TID' },
              { key: 'rrn', label: 'RRN' },
              { key: 'type', label: 'Type' },
              { key: 'refundAmount', label: 'Amount (PKR)', render: (r) => fmtPKR(r.refundAmount) },
              { key: 'comments', label: 'Comments', className: 'text-danger' },
              { key: 'status', label: 'Status', render: () => <Status value="Returned" /> },
            ]}
          />
        </>
      )}
    </Shell>
  )
}

export const args = {
  screen: 'refund',
}

export const argTypes = {
  screen: { control: 'radio', options: ['refund', 'refund-returned'] },
}

const BLANK = { from: '', to: '', mid: '', tid: '', rrn: '', stan:'' }
