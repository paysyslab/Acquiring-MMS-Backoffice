import React, { useMemo, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button, DataTable, Field, FilterPanel, Input, PageHeader } from '../../shared/mms/ui'
import { VERIFY_FAILED } from '../../shared/mms/data'
import { usePersistent } from '../../shared/mms/store'

const BLANK = { mid: '', dba: '', cnic: '' }

export function VerificationFailed() {
  const [list] = usePersistent('verification-failed', () => VERIFY_FAILED.map(m => ({...m,status:'Failed'})))
  const [f,setF] = useState(BLANK)
  const [q,setQ] = useState(BLANK)
  const rows = useMemo(()=>list.filter(m=>m.status==='Failed' && m.mid.includes(q.mid) && m.dba.toLowerCase().includes(q.dba.toLowerCase()) && m.cnic.includes(q.cnic)),[list,q])
  return <>
    <PageHeader group="Merchant Management" title="Merchant Verification Failed" actions={<Button onClick={()=>setQ({...q})}><RefreshCw className="h-3.5 w-3.5"/>Refresh</Button>}/>
    <div className="flex flex-col gap-3">
      <FilterPanel title="Filter" defaultOpen={false} onSearch={()=>setQ({...f})} onReset={()=>{setF(BLANK);setQ(BLANK)}}>
        <Field label="MID"><Input value={f.mid} onChange={e=>setF({...f,mid:e.target.value})}/></Field>
        <Field label="Display Name"><Input value={f.dba} onChange={e=>setF({...f,dba:e.target.value})}/></Field>
        <Field label="CNIC"><Input value={f.cnic} onChange={e=>setF({...f,cnic:e.target.value})}/></Field>
      </FilterPanel>
      <DataTable rows={rows} rowKey={r=>r.mid} minWidth={2700} columns={[
        {key:'created',label:'Created On'},
        {key:'dba',label:'Display Name'},
        {key:'cnic',label:'CNIC'},
        {key:'expiry',label:'CNIC Expiry',render:()=> '—'},
        {key:'mcc',label:'MCC',render:()=> '—'},
        {key:'ntn',label:'NTN'},
        {key:'iban',label:'IBAN'},
        {key:'mobile',label:'Contact No'},
        {key:'operation',label:'Operation',render:()=> '—'},
        {key:'masterRef',label:'Master Match Reference ID',render:()=> '—'},
        {key:'masterCode',label:'Master Match Response Code',render:()=> '—'},
        {key:'masterDesc',label:'Master Match Response Description',render:()=> '—'},
        {key:'tasdeeqCode',label:'Tasdeeq Response Code',render:()=> '—'},
        {key:'tasdeeqDesc',label:'Tasdeeq Match Response Description',render:()=> '—'},
      ]}/>
    </div>
  </>
}
