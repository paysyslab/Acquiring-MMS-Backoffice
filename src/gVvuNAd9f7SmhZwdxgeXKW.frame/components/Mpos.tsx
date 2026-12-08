import React, { useMemo, useState } from 'react'
import { twMerge } from 'tailwind-merge'
import { Button, DataTable, Field, FilterPanel, Input, Modal, Notice, PageHeader, Panel, Select, Status, Tabs, TextArea } from '../../shared/mms/ui'
import { BulkUpload } from '../../shared/mms/BulkUpload'
import { valueOf, readSheet, templateHeaders, validateSheet } from '../../shared/mms/bulk'
import { requestWorkbook } from '../../shared/mms/templateDownloads'
import { Download, Upload, RefreshCw } from 'lucide-react'
import { useMerchants } from '../../shared/mms/workflow'
import { useMposDevices, recordMposFile, addMposDevices, tagMposDevices, mposExists, mposDeviceAction, type MposOp } from '../../shared/mms/workflow'
import { MPOS, type Mpos } from '../../shared/mms/data'
import { usePersistent } from '../../shared/mms/store'

const BLANK = { serial: '', mid: '', status: '' }

export function MposDevices() {
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [devices] = useMposDevices()
  const [updating, setUpdating] = useState<Mpos | null>(null)
  const [op, setOp] = useState<{ d: Mpos; op: MposOp } | null>(null)
  const [reason, setReason] = useState('')
  const [opErr, setOpErr] = useState('')
  const [notice, setNotice] = useState('')
  const OPS: Record<string, MposOp[]> = { Active: ['Deactivate', 'Block', 'Untag'], Inactive: ['Activate', 'Block', 'Untag'], Blocked: ['Unblock', 'Untag'], Inventory: [] }
  const rows = useMemo(() => devices.filter((d) => d.serial.includes(q.serial.toUpperCase()) && d.mid.includes(q.mid) && (!q.status || d.status === q.status)), [q, devices])
  const count = (s: string) => devices.filter((d) => d.status === s).length
  const tiles = [
    { label: 'Active', n: count('Active'), cls: 'border-l-teal text-teal' },
    { label: 'Inactive', n: count('Inactive'), cls: 'border-l-faint text-muted' },
    { label: 'Blocked', n: count('Blocked'), cls: 'border-l-danger text-danger' },
    { label: 'Inventory', n: count('Inventory'), cls: 'border-l-amber text-amber' },
  ]
  return (
    <>
      <PageHeader group="Merchant Management" title="MPOS Devices" />
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {tiles.map((t) => (
            <button key={t.label} type="button" onClick={() => { setF({ ...BLANK, status: t.label }); setQ({ ...BLANK, status: t.label }) }} className={twMerge('flex items-center justify-between rounded-sm border border-line border-l-4 bg-white px-4 py-3 text-left transition-colors duration-150 hover:bg-[#fbfcfe]', t.cls, q.status === t.label && 'bg-brand-soft/50')}>
              <span className="text-[12px] text-ink">{t.label}</span>
              <span className="text-[18px] font-medium">{t.n}</span>
            </button>
          ))}
        </div>
        <FilterPanel title="Filter" defaultOpen={false} onSearch={() => setQ(f)} onReset={() => { setF(BLANK); setQ(BLANK) }}>
          <Field label="Serial Number"><Input value={f.serial} onChange={(e) => setF({ ...f, serial: e.target.value })} /></Field>
          <Field label="MID"><Input value={f.mid} onChange={(e) => setF({ ...f, mid: e.target.value })} /></Field>
          <Field label="Status"><Select options={['Active', 'Inactive', 'Blocked', 'Inventory']} placeholder="All" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} /></Field>
        </FilterPanel>
        <DataTable title="Devices" rows={rows} rowKey={(r) => r.serial} minWidth={820}
          columns={[
            {key:'serial',label:'Product Serial Number'},
            {key:'mid',label:'Merchant MID'},
            {key:'tid',label:'Terminal ID',render:r=>r.tid??'—'},
            {key:'imported',label:'Created On'},
            {key:'updatedOn',label:'Updated On',render:r=>r.updatedOn??'—'},
            {key:'reasonCode',label:'Reason Code',render:r=>r.reasonCode??'—'},
            {key:'status',label:'Status',render:r=><Status value={r.status==='Inventory'?'Fresh':r.status}/>},
            {key:'ops',label:'Action',render:r=><Button size="sm" variant="outline" disabled={!(OPS[r.status]??[]).length} onClick={()=>setUpdating(r)}><RefreshCw className="h-3 w-3"/>Update</Button>},
          ]}
        />
        {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
      </div>
      <Modal open={!!updating} title="Update MPOS Device" onClose={()=>setUpdating(null)} width="max-w-md">
        {updating&&<><p className="mb-3">Product Serial Number: {updating.serial}</p><div className="flex flex-wrap gap-2">{(OPS[updating.status]??[]).map(o=><Button key={o} size="sm" variant={o==='Block'?'danger':'outline'} onClick={()=>{setOp({d:updating,op:o});setUpdating(null);setReason('');setOpErr('')}}>{o}</Button>)}</div></>}
      </Modal>
      <Modal open={!!op} onClose={() => setOp(null)} title={`${op?.op ?? ''} device ${op?.d.serial ?? ''}`} width="max-w-md"
        footer={<><Button variant="ghost" onClick={() => setOp(null)}>Cancel</Button><Button variant={op?.op === 'Block' ? 'danger' : 'primary'} onClick={() => { const res = mposDeviceAction(op!.d.serial, op!.op, reason); if (!res.ok) return setOpErr(res.message); setNotice(res.message); setOp(null) }}>Confirm</Button></>}>
        <Field label="Reason" required><TextArea value={reason} onChange={(e) => { setReason(e.target.value); setOpErr('') }} /></Field>
        {opErr && <p role="alert" className="mt-2 text-[11px] text-danger">{opErr}</p>}
      </Modal>
    </>
  )
}

export function MposInventoryImport() {
  const [tab, setTab] = useState('Single Entry')
  const [serial, setSerial] = useState('')
  const [model, setModel] = useState('')
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [devices, setDevices] = useMposDevices()
  const addSingle = () => {
    if (!serial.trim()) return setNotice({ tone: 'error', text: 'Serial Number is required.' })
    if (devices.some((d) => d.serial === serial.trim().toUpperCase())) return setNotice({ tone: 'error', text: 'A device with this serial number already exists.' })
    setDevices([{ serial: serial.trim().toUpperCase(), model: model || 'PAX D190', mid: '—', dba: '—', status: 'Inventory', imported: 'Today' }, ...devices])
    setNotice({ tone: 'success', text: `Device ${serial.toUpperCase()} added to inventory.` }); setSerial(''); setModel('')
  }
  return (
    <>
      <PageHeader group="Merchant Management" title="MPOS Inventory Import" />
      <Panel bodyClassName="p-0">
        <Tabs tabs={['Single Entry', 'Bulk Import']} value={tab} onChange={(t) => { setTab(t); setNotice(null) }} />
        <div className="p-4 sm:p-6">
          {notice && <div className="mb-4"><Notice tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Notice></div>}
          {tab === 'Single Entry' ? (
            <div className="grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Serial Number" required><Input value={serial} onChange={(e) => setSerial(e.target.value)} placeholder="e.g. MP51020000" /></Field>
              <Field label="Model"><Select options={['PAX D190', 'Sunmi P2 Mini']} value={model} onChange={(e) => setModel(e.target.value)} /></Field>
              <div className="flex gap-2 sm:col-span-2">
                <Button variant="ghost" onClick={() => { setSerial(''); setModel('') }}>Reset</Button>
                <Button onClick={addSingle}>Add Device</Button>
              </div>
            </div>
          ) : (
            <BulkUpload template="mposList.xlsx" exists={(h, v) => /serial/.test(h) && mposExists(v)} submitLabel="Import Valid Devices"
              onSubmit={(r) => {
                const serials = r.records.filter((x) => !x.errors.length).map((x) => valueOf(r, x, 'serial'))
                addMposDevices(serials, 'PAX D190')
                const fh = recordMposFile('Inventory', r)
                return `${fh.file}: ${serials.length} device(s) added to inventory, ${fh.failed} failed. Saved as ${fh.id} in MPOS File History.`
              }} />
          )}
        </div>
      </Panel>
    </>
  )
}

export function MposTaggingImport() {
  const [mid,setMid] = useState('')
  const [file,setFile] = useState<File|null>(null)
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState<{tone:'success'|'error'|'info';text:string}|null>(null)
  const [merchants] = useMerchants()
  const [inputKey,setInputKey] = useState(0)
  const pick = (f:File|null) => { setFile(f); setNotice(null) }
  const upload = async () => {
    if (!mid || !file || busy) return
    if (file.size > 5*1024*1024) return setNotice({tone:'error',text:'File size should not exceed 5 MB.'})
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) return setNotice({tone:'error',text:'Select a valid spreadsheet file.'})
    setBusy(true);setNotice(null)
    try {
      const parsed = await readSheet(file)
      const r = validateSheet(file.name,templateHeaders('mposTagging.xlsx'),parsed)
      if(r.headerErrors.length) {setNotice({tone:'error',text:r.headerErrors.join('; ')});return}
      const pairs=r.records.filter(x=>!x.errors.length).map(x=>({serial:valueOf(r,x,'serial'),tid:valueOf(r,x,'tid'),mid}))
      const res=tagMposDevices(pairs)
      const fh=recordMposFile('Tagging',{...r,records:r.records.map(x=>{const sk=res.skipped.find(s=>s.startsWith(valueOf(r,x,'serial')+':'));return sk?{...x,errors:[...x.errors,sk]}:x})})
      setNotice({tone:fh.failed?'error':'success',text:`${res.tagged} device(s) tagged. ${fh.failed} failed. File reference: ${fh.id}.`})
      setFile(null);setInputKey(k=>k+1)
    } catch {setNotice({tone:'error',text:'The selected file could not be read.'})}
    finally {setBusy(false)}
  }
  return <>
    <PageHeader group="Merchant Management" title="MPOS Tagging Import" actions={<Button onClick={()=>setNotice({tone:'info',text:requestWorkbook('mposTagging.xlsx')})}><Download className="h-4 w-4"/>Download Template</Button>}/>
    <Panel>
      <div className="flex max-w-2xl flex-col gap-4">
        <Field label="MID"><Select placeholder="Select MID" options={merchants.filter(m=>m.status==='Active').map(m=>m.mid)} value={mid} onChange={e=>setMid(e.target.value)}/></Field>
        <Field label="Upload File">
          <div className="rounded border border-dashed border-line bg-[#f5f6f6] p-8" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();pick(e.dataTransfer.files[0]??null)}}>
            <input key={inputKey} type="file" accept=".xlsx,.xls,.csv" onChange={e=>pick(e.target.files?.[0]??null)}/>
            {file&&<p className="mt-2 text-xs text-muted">{file.name}</p>}
          </div>
          <span className="text-xs">OR Drag and drop a file here (file size should not exceed 5 MB)</span>
        </Field>
        <div><Button disabled={!mid||!file||busy} onClick={upload}><Upload className="h-4 w-4"/>{busy?'Uploading…':'Upload'}</Button></div>
        {notice&&<Notice tone={notice.tone} onClose={()=>setNotice(null)}>{notice.text}</Notice>}
      </div>
    </Panel>
  </>
}
