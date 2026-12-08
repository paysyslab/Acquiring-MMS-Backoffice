import React, { useMemo, useState } from 'react'
import { QrCode, Download } from 'lucide-react'
import { Button, DataTable, Field, FilterPanel, Input, Modal, Notice, PageHeader, Status } from '../../shared/mms/ui'
import { useMerchants, useTerminals } from '../../shared/mms/workflow'
import { renderToStaticMarkup } from 'react-dom/server'
import { acquirersLabel } from '../../shared/mms/onboarding'

const BLANK = { mid: '', dba: '', cnic: '' }

export function GenerateQr() {
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [sel, setSel] = useState<string[]>([])
  const [termOpen, setTermOpen] = useState(false)
  const [termSel, setTermSel] = useState<string[]>([])
  const [result, setResult] = useState<string[] | null>(null)
  const [notice, setNotice] = useState('')
  const [merchants] = useMerchants()
  const [terminals] = useTerminals()
  const [scope,setScope] = useState<string[]>([])
  const rows = useMemo(() => merchants.filter((m) => m.status === 'Active' && m.mid.includes(q.mid) && m.dba.toLowerCase().includes(q.dba.toLowerCase()) && m.cnic.includes(q.cnic)), [q,merchants])
  const terms = terminals.filter(t=>scope.includes(t.mid)&&t.status==='Active')
  const openTerms=(mids:string[])=>{setScope(mids);setTermSel([]);setTermOpen(true)}
  const download=()=>{if(!result?.length)return;for(const tid of result){const svg=renderToStaticMarkup(<FakeQr seed={tid}/>).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ');const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));const a=document.createElement('a');a.href=url;a.download=`${tid}-qr-preview.svg`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}setNotice(`${result.length} QR preview(s) download requested.`);setSel([]);setResult(null)}

  return (
    <>
      <PageHeader group="QR Operations" title="Generate Qr" />
      <div className="flex flex-col gap-3">
        <FilterPanel title="Filter" defaultOpen={false} onSearch={() => {setQ(f);setSel([])}} onReset={() => { setF(BLANK); setQ(BLANK);setSel([]) }}>
          <Field label="MID"><Input value={f.mid} onChange={(e) => setF({ ...f, mid: e.target.value })} /></Field>
          <Field label="DBA"><Input value={f.dba} onChange={(e) => setF({ ...f, dba: e.target.value })} /></Field>
          <Field label="CNIC"><Input value={f.cnic} onChange={(e) => setF({ ...f, cnic: e.target.value })} /></Field>
        </FilterPanel>
        {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
        <DataTable
          title="Merchants"
          actions={<><Button size="sm" variant="outline" disabled={!rows.length} onClick={()=>setSel(rows.every(r=>sel.includes(r.mid))?[]:rows.map(r=>r.mid))}>{rows.length>0&&rows.every(r=>sel.includes(r.mid))?"Deselect All":"Select All"}</Button><Button disabled={!sel.length} onClick={()=>openTerms(sel)}><QrCode className="h-3.5 w-3.5"/>Select Terminals</Button></>}
          rows={rows} rowKey={(r) => r.mid} selectable selected={sel} onSelectedChange={setSel} minWidth={2450}
          columns={[
            {key:'created',label:'Created On'},
            {key:'scheme',label:'Acquirers',render:r=><span className="rounded border border-brand/20 bg-brand-soft px-2 py-1 text-brand">{acquirersLabel(r)}</span>},
            {key:'terminals',label:'Terminals',render:r=><Button size="sm" onClick={()=>openTerms([r.mid])}>Select Terminals</Button>},
            {key:'name',label:'Merchant'},
            {key:'dba',label:'Doing Business As'},
            {key:'mid',label:'MID'},
            {key:'cnic',label:'CNIC/NTN',render:r=>r.cnic||r.ntn||'—'},
            {key:'mobile',label:'Contact Number'},
            {key:'city',label:'City'},
            {key:'payee',label:'Payee',render:r=>r.payee??'—'},
            {key:'payeeAddress',label:'Payee Address',render:r=>r.payeeAddress??'—'},
            {key:'branch',label:'Branch Code'},
            {key:'email',label:'Email'},
            {key:'monthlyRevenue',label:'Monthly Revenue',render:r=>r.monthlyRevenue??'—'},
            {key:'status',label:'Merchant Status',render:r=><Status value={r.status}/>},
          ]}
        />
      </div>

      <Modal open={termOpen} onClose={() => setTermOpen(false)} title="Select Terminals" width="max-w-3xl"
        footer={<><Button variant="ghost" onClick={() => setTermOpen(false)}>Cancel</Button><Button disabled={!termSel.length} onClick={() => { setTermOpen(false); setResult(termSel.filter(id=>terms.some(t=>t.tid===id))) }}>Generate QR</Button></>}
      >
        <DataTable rows={terms} rowKey={(r) => r.tid} selectable selected={termSel} onSelectedChange={setTermSel} pageSize={6} minWidth={600}
          columns={[{ key: 'tid', label: 'TID' }, { key: 'mid', label: 'MID' }, { key: 'dba', label: 'DBA' }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]}
        />
      </Modal>

      <Modal open={!!result} onClose={() => setResult(null)} title="QR Preview" width="max-w-3xl"
        footer={<><Button variant="ghost" onClick={() => setResult(null)}>Close</Button><Button variant="teal" onClick={download}><Download className="h-3.5 w-3.5" />Download</Button></>}
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {result?.map((tid) => (
            <div key={tid} className="flex flex-col items-center gap-2 rounded-sm border border-line p-3">
              <FakeQr seed={tid} /><span className="text-[10px] text-muted">Non-payment preview</span>
              <span className="text-[11px] font-medium text-ink">{tid}</span>
              <span className="text-[10.5px] text-muted">{terminals.find((t) => t.tid === tid)?.dba}</span>
            </div>
          ))}
        </div>
      </Modal>
    </>
  )
}

function FakeQr({ seed }: { seed: string }) {
  const n = 21
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const cells: boolean[] = []
  for (let i = 0; i < n * n; i++) { h = (h * 1103515245 + 12345) >>> 0; cells.push((h >> 16) % 2 === 0) }
  const finder = (x: number, y: number) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7)
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className="h-28 w-28" shapeRendering="crispEdges">
      <rect width={n} height={n} fill="#fff" />
      {cells.map((on, i) => {
        const x = i % n, y = Math.floor(i / n)
        if (finder(x, y)) return null
        return on ? <rect key={i} x={x} y={y} width="1" height="1" fill="#006B3F" /> : null
      })}
      {[[0, 0], [n - 7, 0], [0, n - 7]].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width="7" height="7" fill="#006B3F" />
          <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
          <rect x={x + 2} y={y + 2} width="3" height="3" fill="#006B3F" />
        </g>
      ))}
    </svg>
  )
}
