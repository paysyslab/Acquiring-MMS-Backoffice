import React, { useMemo, useState } from 'react'
import { Eye } from 'lucide-react'
import { Button, Confirm, DataTable, Drawer, Field, FilterPanel, IconAction, Input, Notice, PageHeader, ReadField, Select, Status } from '../../shared/mms/ui'
import { SETTLEMENTS, fmtPKR } from '../../shared/mms/data'
import { usePersistent } from '../../shared/mms/store'

type S = (typeof SETTLEMENTS)[number]
const BLANK = { mid: '', rrn: '', stan: '', status: '', from: '', to: '' }

export function ManualSettlements() {
  const [list, setList] = usePersistent<S[]>('manual-settlements', SETTLEMENTS)
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [open, setOpen] = useState<S | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [notice, setNotice] = useState('')
  const rows = useMemo(() => list.filter((s) => s.mid.includes(q.mid) && s.rrn.includes(q.rrn) && s.stan.includes(q.stan) && (!q.status || s.settlement === q.status)), [list, q])
  const current = open ? list.find((s) => s.id === open.id) ?? open : null

  const pay = () => {
    if (!current || current.settlement === 'Paid') {setConfirm(false);return}
    setList(list.map((s) => (s.id === current!.id ? { ...s, settlement: 'Paid' } : s)))
    setNotice(`Manual settlement for RRN ${current!.rrn} marked Pay By BAHL.`)
    setConfirm(false)
    setOpen(null)
  }

  return (
    <>
      <PageHeader group="QR Operations" title="Manual Settlements" />
      <div className="flex flex-col gap-3">
        <FilterPanel onSearch={() => setQ(f)} onReset={() => { setF(BLANK); setQ(BLANK) }}>
          <Field label="Merchant ID"><Input value={f.mid} onChange={(e) => setF({ ...f, mid: e.target.value })} /></Field>
          <Field label="RRN"><Input value={f.rrn} onChange={(e) => setF({ ...f, rrn: e.target.value })} /></Field>
          <Field label="STAN"><Input value={f.stan} onChange={(e) => setF({ ...f, stan: e.target.value })} /></Field>
          <Field label="Settlement Status"><Select options={['Pending', 'Paid']} placeholder="All" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} /></Field>
          <Field label="From Date"><Input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
          <Field label="To Date"><Input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
        </FilterPanel>
        {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
        <DataTable title="Manual Settlements" rows={rows} rowKey={(r) => r.id} minWidth={2100}
          columns={[
            {key:'stan',label:'Stan'},
            {key:'rrn',label:'RRN'},
            {key:'dba',label:'Doing Business As'},
            {key:'channel',label:'Channel'},
            {key:'payee',label:'Payee'},
            {key:'payeeIban',label:'Payee IBAN'},
            {key:'accountTitle',label:'Payee Acc Title'},
            {key:'payeeBic',label:'Payee BIC',render:r=>r.payeeIban.startsWith('PK')?r.payeeIban.slice(4,8)+'PKKA':'—'},
            {key:'payeeRepeat',label:'Payee',render:r=>r.payee},
            {key:'amount',label:'Amount',render:r=>fmtPKR(r.amount)},
            {key:'rtpStatus',label:'Rtp Status'},
            { key: 'a', label: 'Action', render: (r) => <IconAction title="View" onClick={() => setOpen(r)}><Eye className="h-3.5 w-3.5" /></IconAction> },
          ]}
        />
      </div>

      <Drawer
        open={!!current}
        onClose={() => setOpen(null)}
        title="MANUAL TRANSACTIONS VIEW"
        footer={<><Button variant="ghost" onClick={() => setOpen(null)}>Close</Button><Button disabled={current?.settlement === 'Paid'} onClick={() => setConfirm(true)}>{current?.settlement === 'Paid' ? 'Paid' : 'Pay By BAHL'}</Button></>}
      >
        {current && (
          <div className="grid grid-cols-2 gap-x-4 gap-y-3.5">
            <ReadField label="DBA" value={current.dba} />
            <ReadField label="RRN" value={current.rrn} />
            <ReadField label="STAN" value={current.stan} />
            <ReadField label="Channel" value={current.channel} />
            <ReadField label="Payee Name" value={current.payee} />
            <div className="col-span-2"><ReadField label="Payee IBAN" value={current.payeeIban} /></div>
            <ReadField label="Payer BIC" value={current.payerBic} />
            <ReadField label="Amount (PKR)" value={fmtPKR(current.amount)} />
            <ReadField label="MCC" value={current.mcc} />
            <ReadField label="Raast Payment Status" value={current.raastStatus} />
            <div className="col-span-2"><ReadField label="Account Title" value={current.accountTitle} /></div>
            <ReadField label="RTP Status" value={current.rtpStatus} />
            <ReadField label="Reference Label" value={current.reference} />
            <ReadField label="Settlement" value={<Status value={current.settlement} />} />
          </div>
        )}
      </Drawer>

      <Confirm
        open={confirm}
        title="Confirm Payment"
        message={<>Are you sure you want to pay <b>PKR {current ? fmtPKR(current.amount) : ''}</b> to <b>{current?.payee}</b> by BAHL?</>}
        confirmLabel="Confirm"
        onCancel={() => setConfirm(false)}
        onConfirm={pay}
      />
    </>
  )
}
