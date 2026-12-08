import React, { useMemo, useState } from 'react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { usePersistent } from '../shared/mms/store'
import { Button, Confirm, DataTable, Field, FilterPanel, Input, Notice, PageHeader, Status, type Column } from '../shared/mms/ui'
import { VOIDABLE, VOID_REQUESTS, MERCHANTS, fmtPKR, inRange } from '../shared/mms/data'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }
type V = (typeof VOIDABLE)[number]
type Req = (typeof VOID_REQUESTS)[number]

export default function VoidTransaction(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, 'void', props.onNavigate)
  const [requests, setRequests] = usePersistent<Req[]>('void-requests', VOID_REQUESTS)
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [target, setTarget] = useState<V | null>(null)
  const [notice, setNotice] = useState('')
  const [rf, setRf] = useState(REQ_BLANK)
  const [rq, setRq] = useState(REQ_BLANK)
  const reqMatch = (r: Req) => r.reqId.includes(rq.reqId.toUpperCase()) && r.auth.includes(rq.auth) && r.mid.includes(rq.mid) && r.tid.includes(rq.tid.toUpperCase()) && inRange(r.date, rq.from, rq.to)
  const reqFilters = (
    <FilterPanel title="Filter" defaultOpen={false} onSearch={() => setRq(rf)} onReset={() => { setRf(REQ_BLANK); setRq(REQ_BLANK) }}>
      <Field label="Request ID"><Input value={rf.reqId} onChange={(e) => setRf({ ...rf, reqId: e.target.value })} /></Field>
      <Field label="Authorization Code"><Input value={rf.auth} onChange={(e) => setRf({ ...rf, auth: e.target.value })} /></Field>
      <Field label="Merchant ID"><Input value={rf.mid} onChange={(e) => setRf({ ...rf, mid: e.target.value })} /></Field>
      <Field label="Terminal ID"><Input value={rf.tid} onChange={(e) => setRf({ ...rf, tid: e.target.value })} /></Field>
      <Field label="From Date"><Input type="date" value={rf.from} onChange={(e) => setRf({ ...rf, from: e.target.value })} /></Field>
      <Field label="To Date"><Input type="date" value={rf.to} onChange={(e) => setRf({ ...rf, to: e.target.value })} /></Field>
    </FilterPanel>
  )
  const requested = requests.map((r) => r.auth)
  const voidable = useMemo(() => VOIDABLE.filter((v) => !requested.includes(v.auth) && v.auth.includes(q.auth) && v.mid.includes(q.mid) && v.invoice.includes(q.invoice) && v.tid.includes(q.tid.toUpperCase()) && inRange(v.date, q.from, q.to)), [q, requests])

  const base: Column<V>[] = [
    {key:'auth',label:'Authentication ID'},{key:'invoice',label:'Invoice/STAN'},{key:'rrn',label:'RRN'},{key:'mid',label:'MID'},{key:'name',label:'Merchant Name',render:r=>MERCHANTS.find(m=>m.mid===r.mid)?.name??r.dba},{key:'tid',label:'TID'},{key:'scheme',label:'Card Scheme',render:r=>r.card.startsWith('4')?'Visa':'—'},{key:'amount',label:'Amount',render:r=>fmtPKR(r.amount)},{key:'date',label:'Date & Time'},
  ]
  const reqCols: Column<Req>[] = [{key:'date',label:'Date & Time'}, ...(base.filter(c=>c.key!=='date') as Column<Req>[]), { key: 'status', label: 'Void Transaction Status', render: (r) => <Status value={r.status} /> }]

  return (
    <Shell screen={screen} onNavigate={(s) => { setNotice(''); setRf(REQ_BLANK); setRq(REQ_BLANK); nav(s) }} onLogout={props.onLogout}>
      {screen === 'initiate-void' && (
        <>
          <PageHeader group="Void Transaction" title="Void Transaction → Initiate Request" />
          <div className="flex flex-col gap-3">
            <FilterPanel title="Filter" defaultOpen={false} onSearch={() => setQ(f)} onReset={() => { setF(BLANK); setQ(BLANK) }}>
              <Field label="Authorization Code"><Input value={f.auth} onChange={(e) => setF({ ...f, auth: e.target.value })} /></Field>
              <Field label="Merchant ID"><Input value={f.mid} onChange={(e) => setF({ ...f, mid: e.target.value })} /></Field>
              <Field label="Invoice Number"><Input value={f.invoice} onChange={(e) => setF({ ...f, invoice: e.target.value })} /></Field>
              <Field label="Terminal ID"><Input value={f.tid} onChange={(e) => setF({ ...f, tid: e.target.value })} /></Field>
              <Field label="From Date"><Input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
              <Field label="To Date"><Input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
            </FilterPanel>
            {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
            <DataTable title="Transactions" rows={voidable} rowKey={(r) => r.auth} minWidth={1200} emptyText="No voidable transactions match these filters"
              columns={[...base,{key:'comment',label:'Comment',render:()=>''}, { key: 'a', label: 'Action', render: (r) => <Button size="sm" onClick={() => setTarget(r)}>Void</Button> }]}
            />
          </div>
          <Confirm open={!!target} title="Void Transaction" tone="danger" confirmLabel="Yes" cancelLabel="No"
            message={<>Are you sure you want to void transaction <b>{target?.auth}</b> of <b>PKR {target ? fmtPKR(target.amount) : ''}</b> at {target?.dba}?</>}
            onCancel={() => setTarget(null)}
            onConfirm={() => {
              setRequests([{ ...target!, reqId: `VD-${String(5501 + requests.length).padStart(5, '0')}`, status: 'Pending', reason: '' }, ...requests])
              setNotice(`Void request for auth code ${target!.auth} submitted. See View Void Transaction.`)
              setTarget(null)
            }}
          />
        </>
      )}
      {screen === 'view-void' && (
        <>
          <PageHeader group="Void Transaction" title="Void Transaction → View Transactions" />
          <div className="flex flex-col gap-3">
            {reqFilters}
            <DataTable title="Void Requests" rows={requests.filter((r) => r.status !== 'Rejected' && reqMatch(r))} rowKey={(r) => r.reqId} minWidth={1250} columns={reqCols} />
          </div>
        </>
      )}
      {screen === 'rejected-void' && (
        <>
          <PageHeader group="Void Transaction" title="Rejected Void Transaction" />
          <div className="flex flex-col gap-3">
            {reqFilters}
            <DataTable title="Rejected Void Requests" rows={requests.filter((r) => r.status === 'Rejected' && reqMatch(r))} rowKey={(r) => r.reqId} minWidth={1350}
              columns={[...reqCols, { key: 'reason', label: 'Rejection Reason', className: 'text-danger' }]}
            />
          </div>
        </>
      )}
    </Shell>
  )
}

export const args = {
  screen: 'initiate-void',
}

export const argTypes = {
  screen: { control: 'radio', options: ['initiate-void', 'view-void', 'rejected-void'] },
}

const BLANK = { auth: '', mid: '', invoice: '', tid: '', from: '', to: '' }
const REQ_BLANK = { reqId: '', auth: '', mid: '', tid: '', from: '', to: '' }
