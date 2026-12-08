import React, { useMemo, useState } from 'react'
import { testSuffix } from '../shared/mms/testData'
import { Plus, List, ChevronRight, RotateCcw, WandSparkles } from 'lucide-react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { useTerminals, useReturnedTerminals, useMerchants, useSoundboxes, useTerminalRequests, submitTerminal, resubmitTerminal, submitTerminalUpdate, type ReturnedTerminal } from '../shared/mms/workflow'
import type { TerminalRow } from '../shared/mms/data'
import { Button, DataTable, Field, FilterPanel, IconAction, Input, Modal, Notice, PageHeader, ReadField, Select, Status, TextArea } from '../shared/mms/ui'
import { MERCHANTS, type Merchant } from '../shared/mms/data'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function TerminalManagement(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, 'terminal', props.onNavigate)
  const [terminals] = useTerminals()
  const [returned, setReturned] = useReturnedTerminals()
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [viewFor, setViewFor] = useState<Merchant | null>(null)
  const [addFor, setAddFor] = useState<Merchant | null>(null)
  const [add, setAdd] = useState(EMPTY_ADD)
  const [addErr, setAddErr] = useState('')
  const [sel, setSel] = useState<string[]>([])
  const [merchants] = useMerchants()
  const [soundboxes] = useSoundboxes()
  const [treqs] = useTerminalRequests()
  const [upd, setUpd] = useState<TerminalRow | null>(null)
  const [updForm, setUpdForm] = useState({ location: '', model: '', type: '', comment: '' })
  const [updErr, setUpdErr] = useState('')
  const [review, setReview] = useState<ReturnedTerminal | null>(null)
  const [expanded, setExpanded] = useState<ReturnedTerminal | null>(null)
  const merchantFor = (mid:string) => merchants.find(m=>m.mid===mid)
  const [decision, setDecision] = useState<'' | 'Approve' | 'Reject'>('')
  const [reason, setReason] = useState('')
  const [reviewErr, setReviewErr] = useState('')
  const [notice, setNotice] = useState('')

  const results = useMemo(() => merchants.filter((m) => !m.mid.startsWith('Pending') && m.mid.includes(q.mid) && m.name.toLowerCase().includes(q.name.toLowerCase()) && m.cnic.includes(q.cnic)), [q, merchants])
  const selected = results.filter((m) => sel.includes(m.mid))
  const addBlock = (m?: Merchant) => (!m ? 'Select one merchant first.' : m.status !== 'Active' ? `Terminals can only be added to Active merchants (status: ${m.status}).` : '')
  const nextTid = useMemo(() => { let n = 80000 + terminals.length; while (terminals.some((t) => t.tid === `BH${n}`)) n++; return `BH${n}` }, [terminals])
  const openAdd = (m: Merchant) => { setAdd({ ...EMPTY_ADD, location: m.city }); setAddErr(''); setAddFor(m) }

  const saveTerminal = () => {
    if (!add.location.trim()) return setAddErr('Location is required.')
    if (terminals.some((t) => t.tid === nextTid)) return setAddErr(`Terminal ID ${nextTid} already exists.`)
    let row: TerminalRow
    if (add.method === 'POS') {
      const serial = add.serial.trim().toUpperCase()
      if (!serial || !add.model || !add.type) return setAddErr('Serial Number, Device Model, Terminal Type and Location are required.')
      if (!/^[A-Z0-9]{6,20}$/.test(serial)) return setAddErr('Serial Number must be 6–20 letters or digits, no spaces.')
      const dup = terminals.find((t) => t.serial === serial)
      if (dup) return setAddErr(`Serial ${serial} is already assigned to terminal ${dup.tid} (${dup.status}).`)
      row = { tid: nextTid, mid: addFor!.mid, dba: addFor!.dba, serial, model: add.model, type: add.type, method: 'POS', status: 'Pending Approval', location: add.location.trim() }
    } else if (add.method === 'Raast QR') {
      if (!add.qrType || !add.aliasType || !add.alias.trim()) return setAddErr('QR Type, Raast Alias Type and Alias are required.')
      const alias = add.alias.replace(/\s/g, '').toUpperCase()
      if (add.aliasType === 'IBAN' && !/^PK\d{2}[A-Z]{4}\d{16}$/.test(alias)) return setAddErr('Alias IBAN must be 24 characters, e.g. PK00BAHL0000000000000000.')
      if (add.aliasType === 'Mobile Number' && !/^03\d{9}$/.test(alias.replace(/-/g, ''))) return setAddErr('Alias mobile must be 03XXXXXXXXX.')
      if (terminals.some((t) => t.method === 'Raast QR' && t.alias === alias && t.status !== 'Rejected')) return setAddErr(`Raast alias ${alias} is already linked to another QR terminal.`)
      row = { tid: nextTid, mid: addFor!.mid, dba: addFor!.dba, serial: `QR${nextTid.slice(2)}`, model: `${add.qrType} QR`, type: 'Raast QR', method: 'Raast QR', qrType: add.qrType, aliasType: add.aliasType, alias, status: 'Pending Approval', location: add.location.trim() }
    } else {
      const sb = soundboxes.find((d) => d.serial.toUpperCase() === add.soundboxSerial.trim().toUpperCase())
      if (!sb) return setAddErr('Soundbox serial not found in Soundbox Inventory.')
      if (sb.status !== 'Inventory') return setAddErr(`Soundbox ${sb.serial} is ${sb.status} and cannot be linked.`)
      if (terminals.some((t) => t.soundboxSerial === sb.serial && t.status !== 'Rejected')) return setAddErr(`Soundbox ${sb.serial} is already linked to another terminal.`)
      if (!add.language) return setAddErr('Announcement Language is required.')
      row = { tid: nextTid, mid: addFor!.mid, dba: addFor!.dba, serial: sb.serial, model: sb.model, type: 'Soundbox', method: 'Soundbox', soundboxSerial: sb.serial, language: add.language, status: 'Pending Approval', location: add.location.trim() }
    }
    submitTerminal(row, add.comment.trim() || `New ${row.method} terminal`)
    setNotice(`Terminal ${nextTid} for ${addFor!.dba} sent to the Checker Review Terminal queue.`)
    setAddFor(null); setAdd(EMPTY_ADD); setAddErr(''); setSel([])
  }

  const submitReview = () => {
    if (!decision) return setReviewErr('Select Approve or Reject.')
    if (decision === 'Reject' && !reason.trim()) return setReviewErr('Reason is required when rejecting.')
    if (decision === 'Approve') resubmitTerminal(review!, reason)
    else setReturned(returned.filter((r) => r.tid !== review!.tid))
    setNotice(`Terminal ${review!.tid} ${decision === 'Approve' ? 'resubmitted to the Checker Review Terminal queue' : 'rejected and closed'}.`)
    setReview(null); setDecision(''); setReason(''); setReviewErr('')
  }

  return (
    <Shell screen={screen} onNavigate={(s) => { setNotice(''); nav(s) }} onLogout={props.onLogout}>
      {screen === 'add-view-terminal' && (
        <>
          <PageHeader group="Terminal Management" title="Add/View Terminal" />
          <div className="flex flex-col gap-3">
            <FilterPanel title="Filter" defaultOpen={false} onSearch={() => setQ(f)} onReset={() => { setF(BLANK); setQ(BLANK) }}>
              <Field label="MID"><Input value={f.mid} onChange={(e) => setF({ ...f, mid: e.target.value })} /></Field>
              <Field label="Merchant Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
              <Field label="CNIC"><Input value={f.cnic} onChange={(e) => setF({ ...f, cnic: e.target.value })} /></Field>
            </FilterPanel>
            {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
            <DataTable title="Merchants" rows={results} rowKey={(r) => r.mid} minWidth={980} emptyText="No merchants found"

              columns={[
                { key: 'mid', label: 'MID' },
                {key:'name',label:'Merchant'},
                {key:'cnic',label:'CNIC/NTN',render:r=>r.cnic||r.ntn||'—'},
                {key:'mobile',label:'Mobile No'},
                {key:'t',label:'Number of Terminals',render:r=>terminals.filter(t=>t.mid===r.mid).length},
                {key:'status',label:'Merchant Status',render:r=><Status value={r.status}/>},
                {
                  key: 'a', label: 'Action', render: (r) => (
                    <div className="flex items-center gap-1">
                      <IconAction title="View terminals" onClick={() => setViewFor(r)}><List className="h-3.5 w-3.5" /></IconAction>
                      <span title={addBlock(r) || 'Add terminal'}><Button size="sm" variant="outline" disabled={!!addBlock(r)} onClick={() => openAdd(r)} aria-label={`Add terminal for ${r.dba}`}><Plus className="h-3 w-3" />Add Terminal</Button></span>
                    </div>
                  ),
                },
              ]}
            />
          </div>
          <Modal open={!!viewFor} onClose={() => setViewFor(null)} title={`Terminals — ${viewFor?.dba ?? ''}`} width="max-w-3xl" footer={<Button variant="ghost" onClick={() => setViewFor(null)}>Close</Button>}>
            <DataTable rows={terminals.filter((t) => t.mid === viewFor?.mid)} rowKey={(r) => r.tid} minWidth={600} pageSize={6}
              columns={[{ key: 'tid', label: 'TID' }, { key: 'method', label: 'Payment Method', render: (r) => r.method ?? 'POS' }, { key: 'serial', label: 'Serial No.' }, { key: 'model', label: 'Model' }, { key: 'type', label: 'Type', render: (r) => r.type ?? '—' }, { key: 'location', label: 'Location' }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> },
                { key: 'u', label: 'Action', render: (r) => {
                  const pending = treqs.some((x) => x.tid === r.tid && x.status === 'Pending')
                  const why = pending ? 'A request for this terminal is awaiting Checker approval.' : r.status !== 'Active' && r.status !== 'Inactive' ? `Terminal is ${r.status}.` : ''
                  return <span title={why || 'Update terminal'}><Button size="sm" variant="outline" disabled={!!why} onClick={() => { setUpd(r); setUpdForm({ location: r.location, model: r.model, type: r.type ?? 'Fixed POS', comment: '' }); setUpdErr('') }}>Update</Button></span>
                } }]}
            />
          </Modal>
          <Modal open={!!addFor} onClose={() => { setAddFor(null); setAddErr('') }} title="Add Terminal" footer={<><Button variant="ghost" onClick={() => { setAddFor(null); setAddErr('') }}>Cancel</Button><Button onClick={saveTerminal}>Save</Button></>}>
            <div className="mb-3 flex justify-end"><Button size="sm" variant="outline" onClick={()=>{const n=testSuffix();const sb=soundboxes.find(d=>d.status==='Inventory'&&!terminals.some(t=>t.soundboxSerial===d.serial&&t.status!=='Rejected'));setAdd(v=>({...v,serial:v.serial||'SN'+n,model:v.model||'PAX A920',type:v.type||'Android POS',location:v.location||addFor?.city||'Karachi',qrType:v.qrType||'Static',aliasType:v.aliasType||'IBAN',alias:v.alias||(v.aliasType==='Mobile Number'?'030'+n.slice(-8):'PK00BAHL'+n.padStart(16,'0')),soundboxSerial:v.soundboxSerial||sb?.serial||'',language:v.language||'Urdu'}));setAddErr('')}}><WandSparkles className="h-3 w-3"/>Fill Test Data</Button></div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="MID"><Input value={addFor?.mid ?? ''} readOnly disabled /></Field>
              <Field label="DBA"><Input value={addFor?.dba ?? ''} readOnly disabled /></Field>
              <Field label="Terminal ID"><Input value={nextTid} readOnly disabled /></Field>
              <Field label="Payment Method" required><Select options={['POS', 'Raast QR', 'Soundbox']} placeholder="Select" value={add.method} onChange={(e) => { setAdd({ ...add, method: e.target.value }); setAddErr('') }} /></Field>
              {add.method === 'POS' && <>
                <Field label="Serial Number" required><Input value={add.serial} onChange={(e) => { setAdd({ ...add, serial: e.target.value }); setAddErr('') }} placeholder="e.g. SN88512345" /></Field>
                <Field label="Device Model" required><Select options={['Verifone V200c', 'PAX A920', 'Ingenico Move/5000', 'PAX S90']} value={add.model} onChange={(e) => setAdd({ ...add, model: e.target.value })} /></Field>
                <Field label="Terminal Type" required><Select options={['Fixed POS', 'Wireless POS', 'Android POS', 'mPOS']} value={add.type} onChange={(e) => setAdd({ ...add, type: e.target.value })} /></Field>
              </>}
              {add.method === 'Raast QR' && <>
                <Field label="QR Type" required><Select options={['Static', 'Dynamic']} value={add.qrType} onChange={(e) => setAdd({ ...add, qrType: e.target.value })} /></Field>
                <Field label="Raast Alias Type" required><Select options={['IBAN', 'Mobile Number']} value={add.aliasType} onChange={(e) => setAdd({ ...add, aliasType: e.target.value })} /></Field>
                <Field label="Raast Alias" required><Input value={add.alias} onChange={(e) => { setAdd({ ...add, alias: e.target.value }); setAddErr('') }} placeholder={add.aliasType === 'Mobile Number' ? '03XXXXXXXXX' : 'PK00BAHL0000000000000000'} /></Field>
              </>}
              {add.method === 'Soundbox' && <>
                <Field label="Soundbox Serial Number" required><Input value={add.soundboxSerial} onChange={(e) => { setAdd({ ...add, soundboxSerial: e.target.value }); setAddErr('') }} placeholder="From Soundbox Inventory" /></Field>
                <Field label="Announcement Language" required><Select options={['Urdu', 'English']} value={add.language} onChange={(e) => setAdd({ ...add, language: e.target.value })} /></Field>
              </>}
              <Field label="Location" required className="sm:col-span-2"><Input value={add.location} onChange={(e) => setAdd({ ...add, location: e.target.value })} /></Field>
              <Field label="Comment" className="sm:col-span-2"><Input value={add.comment} onChange={(e) => setAdd({ ...add, comment: e.target.value })} placeholder="Optional note for the Checker" /></Field>
            </div>
            {addErr && <p className="mt-2 text-[11px] text-danger">{addErr}</p>}
          </Modal>
          <Modal open={!!upd} onClose={() => setUpd(null)} title={`Update Terminal — ${upd?.tid ?? ''}`}
            footer={<><Button variant="ghost" onClick={() => setUpd(null)}>Cancel</Button><Button onClick={() => {
              if (!updForm.location.trim()) return setUpdErr('Location is required.')
              const res = submitTerminalUpdate(upd!.tid, upd!.method && upd!.method !== 'POS' ? { location: updForm.location.trim() } : { location: updForm.location.trim(), model: updForm.model, type: updForm.type }, updForm.comment)
              if (!res.ok) return setUpdErr(res.message)
              setNotice(res.message); setUpd(null); setViewFor(null)
            }}>Submit for Approval</Button></>}>
            {upd && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="TID"><Input value={upd.tid} readOnly disabled /></Field>
                <Field label="MID"><Input value={upd.mid} readOnly disabled /></Field>
                <Field label="Serial Number"><Input value={upd.serial} readOnly disabled /></Field>
                <Field label="Payment Method"><Input value={upd.method ?? 'POS'} readOnly disabled /></Field>
                {(!upd.method || upd.method === 'POS') && <>
                  <Field label="Device Model" required><Select options={['Verifone V200c', 'PAX A920', 'Ingenico Move/5000', 'PAX S90']} value={updForm.model} onChange={(e) => setUpdForm({ ...updForm, model: e.target.value })} /></Field>
                  <Field label="Terminal Type" required><Select options={['Fixed POS', 'Wireless POS', 'Android POS', 'mPOS']} value={updForm.type} onChange={(e) => setUpdForm({ ...updForm, type: e.target.value })} /></Field>
                </>}
                <Field label="Location" required className="sm:col-span-2"><Input value={updForm.location} onChange={(e) => { setUpdForm({ ...updForm, location: e.target.value }); setUpdErr('') }} /></Field>
                <Field label="Comment" className="sm:col-span-2"><Input value={updForm.comment} onChange={(e) => setUpdForm({ ...updForm, comment: e.target.value })} /></Field>
                <p className="text-[11px] text-muted sm:col-span-2">The terminal keeps its current details until the Checker approves the update.</p>
                {updErr && <p role="alert" className="text-[11px] text-danger sm:col-span-2">{updErr}</p>}
              </div>
            )}
          </Modal>
        </>
      )}

      {screen === 'returned-terminals' && (
        <>
          <PageHeader group="Terminal Management" title="Returned Terminals" />
          {notice && <div className="mb-3"><Notice onClose={() => setNotice('')}>{notice}</Notice></div>}
          <DataTable title="Returned Terminals" rows={returned} rowKey={(r) => r.tid} minWidth={1000}
            columns={[
              {key:'expand',label:'',render:r=><IconAction title="Terminal details" onClick={()=>setExpanded(r)}><ChevronRight className="h-4 w-4"/></IconAction>},
              {key:'date',label:'Date',render:r=>treqs.find(t=>t.tid===r.tid)?.date??'—'},
              {key:'merchant',label:'Merchant',render:r=>merchantFor(r.mid)?.name??'—'},
              {key:'dba',label:'Doing Business As'},
              {key:'mobile',label:'Mobile Number',render:r=>merchantFor(r.mid)?.mobile??'—'},
              {key:'mid',label:'MID'},
              {key:'cnic',label:'CNIC',render:r=>merchantFor(r.mid)?.cnic??'—'},
              {key:'account',label:'Account Number',render:r=>merchantFor(r.mid)?.iban??'—'},
              {key:'iban',label:'IBAN #',render:r=>merchantFor(r.mid)?.iban??'—'},
              {key:'comments',label:'Comment'},
              {key:'a',label:'Action',render:r=><Button size="sm" variant="outline" onClick={()=>setReview(r)}><RotateCcw className="h-3 w-3"/>Review</Button>},
            ]}
          />
          <Modal open={!!expanded} onClose={()=>setExpanded(null)} title="Terminal Details" footer={<Button variant="ghost" onClick={()=>setExpanded(null)}>Close</Button>}>
            {expanded&&<div className="grid grid-cols-2 gap-3"><ReadField label="TID" value={expanded.tid}/><ReadField label="Serial Number" value={expanded.serial}/><ReadField label="Model" value={expanded.model}/><ReadField label="Location" value={expanded.location}/></div>}
          </Modal>
          <Modal open={!!review} onClose={() => { setReview(null); setReviewErr('') }} title="Maker Terminal Review" footer={<><Button variant="ghost" onClick={() => { setReview(null); setReviewErr('') }}>Cancel</Button><Button onClick={submitReview}>Submit</Button></>}>
            {review && (
              <>
                <h4 className="mb-2 text-[12px] font-medium text-ink">Device Information</h4>
                <div className="mb-4 grid grid-cols-2 gap-3 rounded-sm border border-line bg-[#fafbfc] p-3 sm:grid-cols-3">
                  <ReadField label="TID" value={review.tid} />
                  <ReadField label="MID" value={review.mid} />
                  <ReadField label="DBA" value={review.dba} />
                  <ReadField label="Serial No." value={review.serial} />
                  <ReadField label="Model" value={review.model} />
                  <ReadField label="Location" value={review.location} />
                </div>
                <p className="mb-3 text-[11.5px] text-danger"><b>Returned comments:</b> {review.comments}</p>
                <div className="flex gap-5 text-[12px]">
                  {(['Approve', 'Reject'] as const).map((d) => (
                    <label key={d} className="flex cursor-pointer items-center gap-1.5"><input type="radio" name="decision" className="accent-brand" checked={decision === d} onChange={() => setDecision(d)} />{d}</label>
                  ))}
                </div>
                <Field label="Reason" required={decision === 'Reject'} className="mt-3"><TextArea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Enter reason" /></Field>
                {reviewErr && <p className="mt-2 text-[11px] text-danger">{reviewErr}</p>}
              </>
            )}
          </Modal>
        </>
      )}
    </Shell>
  )
}

export const args = {
  screen: 'add-view-terminal',
}

export const argTypes = {
  screen: { control: 'radio', options: ['add-view-terminal', 'returned-terminals'] },
}

const BLANK = { mid: '', name: '', cnic: '' }
const EMPTY_ADD = { method: 'POS', serial: '', model: '', type: '', location: '', comment: '', qrType: '', aliasType: '', alias: '', soundboxSerial: '', language: '' }
