import React, { useMemo, useState } from 'react'
import { Eye, Download, BellRing, Power } from 'lucide-react'
import { Button, DataTable, Field, FilterPanel, IconAction, Input, Modal, Notice, PageHeader, ReadField, Select, Status, TextArea, downloadCsv } from '../../shared/mms/ui'
import { AML, useSoftposInactive, softposAction, type AmlRecord } from '../../shared/mms/workflow'

const AML_BLANK = { mid: '', name: '', cnic: '', result: '' }

/** AML View Records — screening results per merchant, read-only. */
export function AmlRecords() {
  const [f, setF] = useState(AML_BLANK)
  const [q, setQ] = useState(AML_BLANK)
  const [view, setView] = useState<AmlRecord | null>(null)
  const rows = useMemo(() => AML.filter((r) => r.mid.includes(q.mid) && r.name.toLowerCase().includes(q.name.toLowerCase()) && r.cnic.includes(q.cnic) && (!q.result || r.result === q.result)), [q])
  return (
    <>
      <PageHeader group="Merchant Management" title="AML View Records" />
      <div className="flex flex-col gap-3">
        <FilterPanel onSearch={() => setQ(f)} onReset={() => { setF(AML_BLANK); setQ(AML_BLANK) }}>
          <Field label="MID"><Input value={f.mid} onChange={(e) => setF({ ...f, mid: e.target.value })} /></Field>
          <Field label="Merchant Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="CNIC"><Input value={f.cnic} onChange={(e) => setF({ ...f, cnic: e.target.value })} /></Field>
          <Field label="Screening Result"><Select options={['Clear', 'Potential Match', 'True Match']} placeholder="All" value={f.result} onChange={(e) => setF({ ...f, result: e.target.value })} /></Field>
        </FilterPanel>
        <DataTable title={`AML Screening Records (${rows.length})`} rows={rows} rowKey={(r) => r.id} minWidth={1300} emptyText="No records found"
          actions={<Button variant="outline" onClick={() => downloadCsv('aml_records.csv', ['Record ID', 'MID', 'Merchant', 'CNIC', 'Screened On', 'List', 'Score', 'Result', 'Case Status'], rows.map((r) => [r.id, r.mid, r.name, r.cnic, r.screenedOn, r.list, r.score, r.result, r.caseStatus]))}><Download className="h-3.5 w-3.5" />Export</Button>}
          columns={[
            { key: 'id', label: 'Record ID' },
            { key: 'mid', label: 'MID' },
            { key: 'name', label: 'Merchant Name' },
            { key: 'cnic', label: 'CNIC' },
            { key: 'screenedOn', label: 'Screened On' },
            { key: 'list', label: 'Screening List' },
            { key: 'score', label: 'Match Score', className: 'text-right' },
            { key: 'result', label: 'Result', render: (r) => <Status value={r.result === 'Clear' ? 'Verified' : r.result === 'True Match' ? 'Blocked' : 'Pending'} /> },
            { key: 'caseStatus', label: 'Case Status' },
            { key: 'a', label: 'Action', render: (r) => <IconAction title="View AML record" onClick={() => setView(r)}><Eye className="h-3.5 w-3.5" /></IconAction> },
          ]} />
      </div>
      <Modal open={!!view} onClose={() => setView(null)} title={`AML Record — ${view?.id ?? ''}`} width="max-w-2xl" footer={<Button variant="ghost" onClick={() => setView(null)}>Close</Button>}>
        {view && (
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
            <ReadField label="MID" value={view.mid} /><ReadField label="Merchant" value={view.name} /><ReadField label="DBA" value={view.dba} />
            <ReadField label="CNIC" value={view.cnic} /><ReadField label="Screened On" value={view.screenedOn} /><ReadField label="Screening List" value={view.list} />
            <ReadField label="Match Score" value={view.score} /><ReadField label="Result" value={view.result} /><ReadField label="Case Status" value={view.caseStatus} />
            <ReadField label="Matched Name" value={view.matchedName} /><ReadField label="Reviewer" value={view.reviewer} />
            <div className="col-span-2 sm:col-span-3"><ReadField label="Remarks" value={<span className="whitespace-normal">{view.remarks}</span>} /></div>
          </div>
        )}
      </Modal>
    </>
  )
}

/** SoftPOS Inactive Merchants — inactive SoftPOS devices with reminder / reactivation actions. */
export function SoftposInactive() {
  const [rows] = useSoftposInactive()
  const [sel, setSel] = useState<string[]>([])
  const [mid, setMid] = useState('')
  const [q, setQ] = useState('')
  const [act, setAct] = useState<'Reactivate' | 'Send Reminder' | null>(null)
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const list = rows.filter((r) => r.mid.includes(q) || r.dba.toLowerCase().includes(q.toLowerCase()))
  const open = (a: 'Reactivate' | 'Send Reminder') => { if (!sel.length) return setNotice({ tone: 'error', text: 'Select at least one merchant.' }); setAct(a); setReason(''); setErr('') }
  const submit = () => { const res = softposAction(sel, act!, reason); if (!res.ok) return setErr(res.message); setNotice({ tone: 'success', text: res.message }); setSel([]); setAct(null) }
  return (
    <>
      <PageHeader group="Merchant Management" title="SoftPOS Inactive Merchants" />
      <div className="flex flex-col gap-3">
        <FilterPanel title="Search" onSearch={() => setQ(mid)} onReset={() => { setMid(''); setQ('') }}>
          <Field label="MID or DBA"><Input value={mid} onChange={(e) => setMid(e.target.value)} /></Field>
        </FilterPanel>
        {notice && <Notice tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Notice>}
        <DataTable title={`Inactive SoftPOS Merchants (${list.filter((r) => r.status !== 'Reactivated').length})`} rows={list} rowKey={(r) => r.mid} selectable selected={sel} onSelectedChange={setSel} minWidth={1200} emptyText="No records found"
          actions={<>
            <Button variant="outline" onClick={() => downloadCsv('softpos_inactive.csv', ['MID', 'Merchant', 'DBA', 'Mobile', 'Device ID', 'App Version', 'Last Txn', 'Inactive Days', 'Status'], list.map((r) => [r.mid, r.name, r.dba, r.mobile, r.deviceId, r.app, r.lastTxn, r.inactiveDays, r.status]))}><Download className="h-3.5 w-3.5" />Export</Button>
            <Button variant="outline" onClick={() => open('Send Reminder')}><BellRing className="h-3.5 w-3.5" />Send Reminder</Button>
            <Button onClick={() => open('Reactivate')}><Power className="h-3.5 w-3.5" />Reactivate</Button>
          </>}
          columns={[
            { key: 'mid', label: 'MID' }, { key: 'name', label: 'Merchant Name' }, { key: 'dba', label: 'DBA' }, { key: 'mobile', label: 'Mobile' },
            { key: 'deviceId', label: 'Device ID' }, { key: 'app', label: 'App Version' }, { key: 'lastTxn', label: 'Last Transaction' },
            { key: 'inactiveDays', label: 'Inactive Days', className: 'text-right' }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status === 'Reactivated' ? 'Active' : r.status === 'Inactive' ? 'Inactive' : 'Pending'} /> },
          ]} />
      </div>
      <Modal open={!!act} onClose={() => setAct(null)} title={act ?? ''} width="max-w-md" footer={<><Button variant="ghost" onClick={() => setAct(null)}>Cancel</Button><Button onClick={submit}>Submit</Button></>}>
        <p className="mb-3 text-[12px]"><b>{sel.length}</b> merchant(s) selected.</p>
        <Field label="Reason" required={act === 'Reactivate'}><TextArea value={reason} onChange={(e) => { setReason(e.target.value); setErr('') }} /></Field>
        {err && <p role="alert" className="mt-2 text-[11px] text-danger">{err}</p>}
      </Modal>
    </>
  )
}
