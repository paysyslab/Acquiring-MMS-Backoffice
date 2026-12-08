import React, { useMemo, useState } from 'react'
import { RotateCcw, Pencil } from 'lucide-react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { Button, DataTable, Field, FilterPanel, IconAction, Input, Modal, Notice, PageHeader, ReadField, Status, TextArea } from '../shared/mms/ui'
import { inRange } from '../shared/mms/data'
import { useMerchantRequests, forwardApp, resubmitApp, type MerchantRequest } from '../shared/mms/workflow'
import { AppEditModal } from './components/AppEditModal'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function AppMerchants(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, 'app-merchants', props.onNavigate)
  const returned = screen === 'maker-returned-pending'
  const [reqs] = useMerchantRequests()
  // Each list also shows the applications this Maker has sent on and that now await the Checker, read-only.
  const source = useMemo(() => reqs.filter((r) => r.source === 'app' && (returned
    ? r.status === 'Returned' || r.status === 'Rejected' || (r.status === 'Pending' && r.queue === 'returned')
    : r.status === 'Maker Pending' || (r.status === 'Pending' && r.queue === 'pending'))), [reqs, returned])
  const [edit, setEdit] = useState<MerchantRequest | null>(null)
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [view, setView] = useState<MerchantRequest | null>(null)
  const [note, setNote] = useState('')
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const rows = useMemo(() => source.filter((r) => (r.appRef ?? '').includes(q.ref.toUpperCase()) && r.mid.includes(q.mid) && r.form.dba.toLowerCase().includes(q.dba.toLowerCase()) && r.form.cnic.includes(q.cnic) && inRange(r.date, q.from, q.to)), [source, q])
  const title = returned ? 'Maker Returned Pending' : 'Maker Pending'

  const send = () => {
    const res = returned ? resubmitApp(view!.id, note) : forwardApp(view!.id, note)
    setNotice({ tone: res.ok ? 'success' : 'error', text: res.message }); setView(null); setNote('')
  }

  return (
    <Shell screen={screen} onNavigate={(s) => { setF(BLANK); setQ(BLANK); setNotice(null); nav(s) }} onLogout={props.onLogout}>
      <PageHeader group="App Merchants" title={title} actions={returned ? <StageSummary checker={reqs.filter(r=>r.status==='Pending').length} /> : undefined} />
      <div className="flex flex-col gap-3">
        <FilterPanel title="Filter" defaultOpen={false} onSearch={() => setQ(f)} onReset={() => { setF(BLANK); setQ(BLANK) }}>
          <Field label="Application Ref."><Input value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} /></Field>
          <Field label="MID"><Input value={f.mid} onChange={(e) => setF({ ...f, mid: e.target.value })} /></Field>
          <Field label="DBA"><Input value={f.dba} onChange={(e) => setF({ ...f, dba: e.target.value })} /></Field>
          <Field label="CNIC"><Input value={f.cnic} onChange={(e) => setF({ ...f, cnic: e.target.value })} /></Field>
          <Field label="From Date"><Input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
          <Field label="To Date"><Input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
        </FilterPanel>
        {notice && <Notice tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Notice>}
        <DataTable
          title={title}
          rows={rows}
          rowKey={(r) => r.id}
          minWidth={2050}
          emptyText="No records found"
          columns={[
            { key: 'date', label: 'Date' },
            { key: 'merchantName', label: 'Merchant Name', render: r => r.form.merchantName },
            { key: 'dba', label: 'Doing Business As', render: r => r.form.dba },
            { key: 'identity', label: 'CNIC/NTN', render: r => r.form.cnic || r.form.ntn || '—' },
            { key: 'cnic', label: 'CNIC', render: r => r.form.cnic.replace(/\D/g,'') },
            { key: 'mobile', label: 'Mobile Number', render: r => r.form.contact },
            { key: 'payee', label: 'Payee Name', render: r => r.form.payee },
            { key: 'iban', label: 'IBAN', render: r => r.form.iban },
            { key: 'branch', label: 'Branch Code', render: r => r.form.branch },
            { key: 'operation', label: 'Operation', render: () => 'MAKER_MERCHANT_REVIEW' },
            { key: 'checkerComment', label: 'Comments', className: 'max-w-[280px] whitespace-normal', render: r => r.checkerComment || '' },
            { key: 'a', label: 'Action', render: (r: MerchantRequest) => {
              const why = editBlock(r)
              return (
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="outline" onClick={() => { setNote(''); setView(r) }}><RotateCcw className="h-3.5 w-3.5" />Review</Button>
                </div>
              )
            } },
          ]}
        />
      </div>
      <Modal open={!!view} onClose={() => setView(null)} title={`Application ${view?.appRef ?? ''}`}
        footer={<>
          <Button variant="ghost" onClick={() => setView(null)}>Close</Button>
          {view && !editBlock(view) && <Button variant="outline" onClick={()=>{setEdit(view);setView(null)}}><Pencil className="h-3.5 w-3.5"/>Edit Merchant</Button>}
          {view && (view.status === 'Maker Pending' || view.status === 'Returned') && <Button variant="teal" onClick={send}>{returned ? 'Resubmit to Checker' : 'Submit to Checker'}</Button>}
        </>}>
        {view && (
          <div className="grid grid-cols-2 gap-x-6 gap-y-3">
            <ReadField label="MID" value={view.mid} />
            <ReadField label="DBA" value={view.form.dba} />
            <ReadField label="Merchant Name" value={view.form.merchantName} />
            <ReadField label="CNIC" value={view.form.cnic} />
            <ReadField label="IBAN" value={view.form.iban} />
            <ReadField label="City" value={view.form.city} />
            <ReadField label="Channel" value={view.channel} />
            <ReadField label="Status" value={<Status value={statusLabel(view)} />} />
            {view.checkerComment && <div className="col-span-2"><ReadField label="Checker comments" value={<span className="whitespace-normal text-danger">{view.checkerComment}</span>} /></div>}
            {(view.status === 'Maker Pending' || view.status === 'Returned') && (
              <Field label="Maker comment" className="col-span-2"><TextArea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note for the Checker" /></Field>
            )}
            {view.status === 'Rejected' && <p className="col-span-2 text-[11px] text-muted">Rejected by Checker — this application is closed.</p>}
          </div>
        )}
      </Modal>
      <AppEditModal req={edit} returned={returned} onClose={() => setEdit(null)} onResult={(tone, text) => { setNotice({ tone, text }); setEdit(null) }} />
    </Shell>
  )
}

export const args = {
  screen: 'maker-pending',
}

export const argTypes = {
  screen: { control: 'radio', options: ['maker-pending', 'maker-returned-pending'] },
}

const BLANK = { ref: '', mid: '', dba: '', cnic: '', from: '', to: '' }

function StageSummary({checker}:{checker:number}) {
  const items=[{label:'Checker Stage',n:checker,color:'#76A8CB'},{label:'Banker Stage',n:0,color:'#A6C7A9'},{label:'Approver Stage',n:0,color:'#E9C98C'}]
  return <div className="flex items-center gap-4 py-1"><ul className="space-y-2 text-[12px]">{items.map(i=><li key={i.label} className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{background:i.color}}/>{i.label}: {i.n}</li>)}</ul><svg viewBox="0 0 100 100" className="h-24 w-24" role="img" aria-label="Merchant workflow stage counts"><circle cx="50" cy="50" r="43" fill={checker?'#76A8CB':'#e5e9e5'} stroke="white" strokeWidth="2"/></svg></div>
}

function statusLabel(r: MerchantRequest) {
  return r.status === 'Maker Pending' ? 'Pending' : r.status === 'Pending' ? 'Awaiting Checker' : r.status
}

/** Editing is allowed only while the application is with the Maker. */
function editBlock(r: MerchantRequest) {
  if (r.status === 'Pending') return 'Awaiting Checker decision — editing is locked.'
  if (r.status === 'Rejected') return 'Rejected by Checker — application closed.'
  return ''
}
