import React, { useMemo, useState } from 'react'
import { Button, DataTable, Field, FilterPanel, Input, PageHeader, Notice, Modal, TextArea } from '../../shared/mms/ui'
import { inRange } from '../../shared/mms/data'
import { MerchantWizard } from './MerchantWizard'
import { useReturnedMerchants, useMerchantRequests, bulkReviewReturnedMerchants, type ReturnedRow } from '../../shared/mms/workflow'
import { CheckCheck, RotateCcw } from 'lucide-react'

const BLANK = { mid: '', dba: '', cnic: '', from: '', to: '' }

export function ReturnedMerchants() {
  const [list] = useReturnedMerchants()
  const [reqs] = useMerchantRequests()
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [review, setReview] = useState<ReturnedRow | null>(null)
  const [notice, setNotice] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [bulk, setBulk] = useState(false)
  const [action, setAction] = useState<'Approve' | 'Reject' | ''>('')
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const rows = useMemo(() => list.filter((m) => m.mid.includes(q.mid) && m.dba.toLowerCase().includes(q.dba.toLowerCase()) && m.cnic.includes(q.cnic) && inRange(m.returnedOn, q.from, q.to)), [list, q])
  const eligible = list.filter(r => r.status === 'Returned')
  const chosen = selected.filter(mid => eligible.some(r => r.mid === mid))
  const targets = selected.length ? chosen : eligible.map(r => r.mid)
  const closeBulk = () => { setBulk(false); setAction(''); setReason(''); setErr('') }
  const confirmBulk = () => {
    if (!action || !reason.trim() || !targets.length) return
    const res = bulkReviewReturnedMerchants(targets, action, reason)
    if (!res.ok) return setErr(res.message)
    setNotice(res.message); setSelected([]); closeBulk()
  }
  if (review) {
    return <MerchantWizard key={review.mid} mode="review" seed={review} returnedRow={review}
      seedForm={review.reqId ? reqs.find(x => x.id === review.reqId)?.form : undefined}
      risk={review.risk} comments={review.comments} onCancel={() => setReview(null)}
      onDone={() => { setNotice(`${review.dba} resubmitted to the Checker Returned queue.`); setReview(null) }} />
  }

  return (
    <>
      <PageHeader group="Merchant Management" title="Returned Merchants" />
      <div className="flex flex-col gap-3">
        <div className="flex justify-end"><div className="flex flex-col items-end gap-2">
          <StagePie checker={reqs.filter(r => r.status === 'Pending').length} />
          <Button onClick={() => { setAction(''); setReason(''); setErr(''); setBulk(true) }}><CheckCheck className="h-4 w-4" />Bulk Approve</Button>
        </div></div>
        <FilterPanel onSearch={() => { setQ(f); setSelected([]) }} onReset={() => { setF(BLANK); setQ(BLANK); setSelected([]) }}>
          <Field label="MID"><Input value={f.mid} onChange={e => setF({...f,mid:e.target.value})} /></Field>
          <Field label="DBA"><Input value={f.dba} onChange={e => setF({...f,dba:e.target.value})} /></Field>
          <Field label="CNIC"><Input value={f.cnic} onChange={e => setF({...f,cnic:e.target.value})} /></Field>
          <Field label="From Date"><Input type="date" value={f.from} onChange={e => setF({...f,from:e.target.value})} /></Field>
          <Field label="To Date"><Input type="date" value={f.to} onChange={e => setF({...f,to:e.target.value})} /></Field>
        </FilterPanel>
        {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
        <DataTable title="Maker Returned" rows={rows} rowKey={r=>r.mid} minWidth={2050} selectable selected={selected} onSelectedChange={keys=>setSelected(keys.filter(k=>eligible.some(r=>r.mid===k)))}
          columns={[
            {key:'returnedOn',label:'Date'},
            {key:'name',label:'Merchant Name'},
            {key:'dba',label:'Doing Business As'},
            {key:'identity',label:'CNIC/NTN',render:r=>r.cnic||r.ntn||'—'},
            {key:'cnic',label:'CNIC',render:r=>r.cnic.replace(/[^0-9]/g,'')},
            {key:'mobile',label:'Mobile Number'},
            {key:'payee',label:'Payee Name',render:r=>(r.reqId?reqs.find(x=>x.id===r.reqId)?.form.payee:undefined)??r.payee??r.name},
            {key:'iban',label:'IBAN'},
            {key:'branch',label:'Branch Code'},
            {key:'operation',label:'Operation',render:()=> 'MAKER_MERCHANT_REVIEW'},
            {key:'comments',label:'Comments',className:'max-w-[320px] whitespace-normal'},
            {key:'a',label:'Action',render:r=>r.status==='Rejected'?<span className="text-muted">Closed</span>:<Button size="sm" variant="outline" onClick={()=>setReview(r)}><RotateCcw className="h-3 w-3"/>Review</Button>}
          ]}
        />
      </div>
      <Modal open={bulk} title="Bulk Approve" onClose={closeBulk} width="max-w-xl" footer={<><Button variant="ghost" onClick={closeBulk}>Cancel</Button><Button disabled={!action||!reason.trim()||!targets.length} onClick={confirmBulk}>Confirm</Button></>}>
        <p className="mb-4 text-[13px] text-amber">{selected.length ? `${targets.length} selected merchant(s) will be processed.` : 'No merchants selected — this action will apply to all pending merchants.'} ({targets.length} records)</p>
        <div className="mb-4 flex items-center gap-4 text-[13px]"><span>Action <span className="text-danger">*</span></span>
          {(['Approve','Reject'] as const).map(a=><label key={a} className="flex items-center gap-2"><input type="radio" name="returned-bulk-action" checked={action===a} onChange={()=>{setAction(a);setErr('')}}/>{a}</label>)}
        </div>
        <Field label="Reason" required><TextArea value={reason} onChange={e=>{setReason(e.target.value);setErr('')}} /></Field>
        {err&&<p role="alert" className="mt-2 text-danger">{err}</p>}
      </Modal>
    </>
  )
}

function StagePie({checker}:{checker:number}) {
  const entries = [{label:'Checker Stage',n:checker,color:'#5b9b84'},{label:'Banker Stage',n:0,color:'#a4c9ae'},{label:'Approver Stage',n:0,color:'#d4b36a'}]
  const sum = entries.reduce((s,e)=>s+e.n,0)
  let offset=0
  const c=2*Math.PI*15.9155
  return <div className="flex items-center gap-4 px-2 py-1">
    <ul className="space-y-2 text-[12px] text-ink">{entries.map(e=><li key={e.label} className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{background:e.color}}/>{e.label}: {e.n}</li>)}</ul>
    <svg viewBox="0 0 42 42" className="h-28 w-28 -rotate-90" role="img" aria-label="Merchant workflow stage counts">
      <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#e5e9e5" strokeWidth="9"/>
      {entries.map(e=>{const length=sum?e.n/sum*c:0;const prev=offset;offset+=length;return <circle key={e.label} cx="21" cy="21" r="15.9155" fill="none" stroke={e.color} strokeWidth="9" strokeDasharray={`${length} ${c-length}`} strokeDashoffset={-prev}/>})}
    </svg>
  </div>
}
