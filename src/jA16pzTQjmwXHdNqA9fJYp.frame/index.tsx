import React, { useMemo, useState } from 'react'
import { Eye, Download } from 'lucide-react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { useSoundboxes, useTerminals, useMerchants, submitSoundboxes, today, soundboxAction, soundboxExists, type SoundboxOp } from '../shared/mms/workflow'
import { BulkUpload } from '../shared/mms/BulkUpload'
import { valueOf } from '../shared/mms/bulk'
import { TextArea } from '../shared/mms/ui'
import { Button, DataTable, Field, IconAction, Input, Modal, Notice, PageHeader, Panel, ReadField, Select, Status, Tabs, UploadZone, downloadCsv } from '../shared/mms/ui'
import { inRange, type Soundbox } from '../shared/mms/data'
import { downloadWorkbook } from '../shared/mms/templateDownloads'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function SoundboxManagement(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, 'soundbox', props.onNavigate)
  const [devices] = useSoundboxes()
  const [terminals] = useTerminals()
  const [merchants] = useMerchants()
  const [from,setFrom]=useState('')
  const [to,setTo]=useState('')
  const [form, setForm] = useState(EMPTY)
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [file, setFile] = useState('')
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [tab, setTab] = useState('Search')
  const [serial, setSerial] = useState('')
  const [qSerial, setQSerial] = useState('')
  const [view, setView] = useState<Soundbox | null>(null)
  const [sbOp, setSbOp] = useState<SoundboxOp | null>(null)
  const [sbMid, setSbMid] = useState('')
  const [sbReason, setSbReason] = useState('')
  const [sbErr, setSbErr] = useState('')
  const rows = useMemo(() => devices.filter((d) => d.serial.includes(qSerial.toUpperCase())), [devices, qSerial])

  const addDevice = () => {
    const e: Record<string, string> = {}
    if (!form.serial.trim()) e.serial = 'Serial number is required'
    if (!/^\d{15}$/.test(form.imei)) e.imei = 'IMEI must be 15 digits'
    if (!form.brand) e.brand = 'Select a brand'
    if (!form.model) e.model = 'Select a model'
    if (devices.some((d) => d.serial === form.serial.trim().toUpperCase())) e.serial = 'Serial number already exists'
    setErrs(e)
    if (Object.keys(e).length) return
    submitSoundboxes([{ serial: form.serial.trim().toUpperCase(), imei: form.imei, brand: form.brand, model: form.model, mid: '—', dba: '—', tid: '—', status: 'Pending Approval', added: today(), battery: '—', network: '—' }], 'Add Device', 'Single device added to inventory')
    setNotice({ tone: 'success', text: `Soundbox ${form.serial.toUpperCase()} sent to the Checker's Soundbox Devices Pending queue.` })
    setForm(EMPTY)
  }

  return (
    <Shell screen={screen} onNavigate={(s) => { setNotice(null); nav(s) }} onLogout={props.onLogout}>
      {screen === 'soundbox-inventory' && (
        <>
          <PageHeader group="Soundbox Management" title="Soundbox Inventory" />
          {notice && <div className="mb-3"><Notice tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Notice></div>}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <Panel title="Single Entry">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Serial Number" required error={errs.serial}><Input value={form.serial} invalid={!!errs.serial} onChange={(e) => setForm({ ...form, serial: e.target.value })} /></Field>
                <Field label="IMEI" required error={errs.imei}><Input value={form.imei} invalid={!!errs.imei} inputMode="numeric" maxLength={15} onChange={(e) => setForm({ ...form, imei: e.target.value.replace(/\D/g, '') })} /></Field>
                <Field label="Brand" required error={errs.brand}><Select options={['VoiceBox', 'Paysound']} value={form.brand} invalid={!!errs.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></Field>
                <Field label="Model" required error={errs.model}><Select options={['VB-4G Lite', 'PS-Q2']} value={form.model} invalid={!!errs.model} onChange={(e) => setForm({ ...form, model: e.target.value })} /></Field>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <Button variant="ghost" onClick={() => { setForm(EMPTY); setErrs({}) }}>Reset</Button>
                <Button onClick={addDevice}>Add Device</Button>
              </div>
            </Panel>
            <Panel title="Bulk Import">
              <BulkUpload compact template="soundbox-inventory-template.xlsx" exists={soundboxExists} submitLabel="Import Valid Devices"
                onSubmit={(r) => {
                  const added: Soundbox[] = r.records.filter((x) => !x.errors.length).map((x) => ({ serial: valueOf(r, x, 'Serial Number').toUpperCase(), imei: valueOf(r, x, 'IMEI'), brand: valueOf(r, x, 'Brand Name'), model: valueOf(r, x, 'Device Model'), mid: '—', dba: '—', tid: '—', status: 'Pending Approval', added: today(), battery: '—', network: '—' }))
                  submitSoundboxes(added, 'Bulk Upload', `Inventory import — ${r.fileName}`)
                  return `${r.fileName}: ${added.length} device(s) sent for Checker approval, ${r.records.length - added.length} failed validation.`
                }} />
            </Panel>
          </div>
        </>
      )}

      {screen === 'soundbox-devices' && (
        <>
          <PageHeader group="Soundbox Management" title="Soundbox Devices" />
          <div className="flex flex-col gap-3">
            <Panel bodyClassName="p-0">
              <Tabs tabs={['Search', 'Export']} value={tab} onChange={setTab} />
              <div className="p-4">
                {tab === 'Search' ? (
                  <div key="search" className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <Field label="Device Serial Number" className="sm:w-96"><Input value={serial} onChange={(e) => setSerial(e.target.value)} placeholder="Enter serial number" /></Field>
                    <div className="flex gap-2">
                      <Button variant="ghost" onClick={() => { setSerial(''); setQSerial('') }}>Reset</Button>
                      <Button onClick={() => setQSerial(serial)}>Search</Button>
                    </div>
                  </div>
                ) : (
                  <div key="export" className="flex flex-col gap-3 sm:flex-row sm:items-end">
                    <Field label="From Date"><Input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></Field>
                    <Field label="To Date"><Input type="date" value={to} onChange={e=>setTo(e.target.value)}/></Field>
                    <Button variant="teal" onClick={() => {
                      if(from&&to&&from>to)return setNotice({tone:'error',text:'From Date must precede To Date.'})
                      const selected=devices.filter(d=>inRange(d.added,from,to))
                      downloadCsv('soundbox_devices_export.csv',['Creation Date (YYYY-MM-DD h:mm A)','Device Serial Number','Device IMEI','Device Brand','Device Model','Device Status','Updated On'],selected.map(d=>[d.added,d.serial,d.imei,d.brand,d.model,d.status==='Inventory'?'FRESH':d.status.toUpperCase(),d.updatedOn??'']))
                      setNotice({tone:'success',text:`Export of ${selected.length} devices requested.`})
                    }}><Download className="h-3.5 w-3.5" />Export</Button>
                  </div>
                )}
              </div>
            </Panel>
            {notice && <Notice tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Notice>}
            <DataTable title="Devices" rows={rows} rowKey={(r) => r.serial} minWidth={1000}
              columns={[
                {key:'added',label:'Creation Date (YYYY-MM-DD h:mm A)'},
                {key:'serial',label:'Device Serial Number'},
                {key:'imei',label:'Device IMEI'},
                {key:'brand',label:'Device Brand'},
                {key:'model',label:'Device Model'},
                {key:'status',label:'Device Status',render:r=><Status value={r.status==='Inventory'?'FRESH':r.status.toUpperCase()}/>},
                {key:'updatedOn',label:'Updated On',render:r=>r.updatedOn??'—'},
                {key:'a',label:'Details',render:r=><Button variant="teal" size="sm" onClick={()=>{setView(r);setSbOp(null);setSbReason('');setSbMid('');setSbErr('')}}>View Details</Button>},
              ]}
            />
          </div>
          <Modal open={!!view} onClose={() => { setView(null); setSbOp(null) }} title={view?.brand??"Soundbox Details"} width="max-w-4xl"
            footer={<>
              {view && SB_OPS.filter((o) => o.when(view.status)).map((o) => <Button key={o.op} size="sm" variant={sbOp === o.op ? 'primary' : 'outline'} onClick={() => { setSbOp(o.op); setSbErr('') }}>{o.op}</Button>)}
              <Button variant="ghost" onClick={() => { setView(null); setSbOp(null) }}>Close</Button>
            </>}>
            {view && (
              <div className="space-y-6">
                <section><h3 className="mb-3 border-b border-line pb-2 font-semibold">Soundbox Details</h3><div className="grid grid-cols-2 gap-3"><ReadField label="Brand" value={view.brand}/><ReadField label="Serial Number" value={view.serial}/><ReadField label="Model" value={view.model}/><ReadField label="IMEI" value={view.imei}/><ReadField label="Status" value={view.status==='Inventory'?'FRESH':view.status.toUpperCase()}/><ReadField label="Created On" value={view.added}/></div></section>
                <section><h3 className="mb-3 border-b border-line pb-2 font-semibold">Terminal Details</h3>{view.tid&&view.tid!=='—'?<div className="grid grid-cols-2 gap-3"><ReadField label="Terminal ID" value={view.tid}/><ReadField label="Location" value={terminals.find(t=>t.tid===view.tid)?.location??'—'}/></div>:<p>No terminal information available</p>}</section>
                <section><h3 className="mb-3 border-b border-line pb-2 font-semibold">Merchant Details</h3>{view.mid&&view.mid!=='—'?<div className="grid grid-cols-2 gap-3"><ReadField label="MID" value={view.mid}/><ReadField label="Merchant" value={merchants.find(m=>m.mid===view.mid)?.name??'—'}/><ReadField label="Doing Business As" value={view.dba}/></div>:<p>No merchant information available</p>}</section>
              </div>
            )}
            {view && sbOp && (
              <div className="mt-4 flex flex-col gap-3 rounded-sm border border-line bg-[#fafbf9] p-3">
                {sbOp === 'Assign' && <Field label="Merchant MID" required><Input value={sbMid} onChange={(e) => { setSbMid(e.target.value); setSbErr('') }} /></Field>}
                <Field label={`Reason for ${sbOp}`} required><TextArea value={sbReason} onChange={(e) => { setSbReason(e.target.value); setSbErr('') }} /></Field>
                {sbErr && <p role="alert" className="text-[11px] text-danger">{sbErr}</p>}
                <div className="flex justify-end"><Button size="sm" onClick={() => {
                  const res = soundboxAction(view.serial, sbOp, { mid: sbMid, reason: sbReason })
                  if (!res.ok) return setSbErr(res.message)
                  setNotice({ tone: 'success', text: res.message }); setView(null); setSbOp(null); setSbMid(''); setSbReason('')
                }}>Confirm {sbOp}</Button></div>
              </div>
            )}
          </Modal>
        </>
      )}
    </Shell>
  )
}

export const args = {
  screen: 'soundbox-inventory',
}

export const argTypes = {
  screen: { control: 'radio', options: ['soundbox-inventory', 'soundbox-devices'] },
}

const EMPTY = { serial: '', imei: '', brand: '', model: '' }
const SB_OPS: { op: SoundboxOp; when: (s: string) => boolean }[] = [
  { op: 'Assign', when: (s) => s === 'Inventory' }, { op: 'Unassign', when: (s) => s === 'Active' || s === 'Inactive' },
  { op: 'Deactivate', when: (s) => s === 'Active' }, { op: 'Activate', when: (s) => s === 'Inactive' }, { op: 'Mark Faulty', when: (s) => s !== 'Pending Approval' && s !== 'Faulty' },
]
