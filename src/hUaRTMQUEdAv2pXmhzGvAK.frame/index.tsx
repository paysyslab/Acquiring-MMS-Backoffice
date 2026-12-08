import React, { useState } from 'react'
import { testSuffix } from '../shared/mms/testData'
import { Eye, Plus, Trash2, WandSparkles } from 'lucide-react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { useMdrProfiles, today } from '../shared/mms/workflow'
import { Button, DataTable, Drawer, Field, IconAction, Input, Modal, Notice, PageHeader, ReadField, Select, Status } from '../shared/mms/ui'
import { fmtPKR, type MdrProfile } from '../shared/mms/data'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function MdrManagement(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, 'mdr', props.onNavigate)
  const [profiles, setProfiles] = useMdrProfiles()
  const [view, setView] = useState<MdrProfile | null>(null)
  const [review,setReview]=useState<MdrProfile|null>(null)
  const [reviewNote,setReviewNote]=useState('')
  const [drawer, setDrawer] = useState(props.addDrawerOpen ?? args.addDrawerOpen)
  const [form, setForm] = useState(EMPTY)
  const [slabs, setSlabs] = useState<SlabForm[]>([{ min: '', max: '', value: '' }])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const close = () => { setDrawer(false); setForm(EMPTY); setSlabs([{ min: '', max: '', value: '' }]); setError('') }
  const save = () => {
    if (!form.name.trim() || !form.type || form.value === '') return setError('Profile name, MDR type and MDR value are required.')
    if (profiles.some((p) => p.name.toLowerCase() === form.name.trim().toLowerCase())) return setError('A profile with this name already exists.')
    for (let i = 0; i < slabs.length; i++) {
      const s = slabs[i]
      if (s.min === '' || s.max === '' || s.value === '') return setError(`Slab ${i + 1}: min, max and value are required.`)
      if (Number(s.min) >= Number(s.max)) return setError(`Slab ${i + 1}: Min amount must be less than Max amount.`)
      if (i > 0 && Number(s.min) <= Number(slabs[i - 1].max)) return setError(`Slab ${i + 1}: slabs must not overlap.`)
    }
    const id = `MDR-${String(profiles.length + 1).padStart(3, '0')}`
    setProfiles([...profiles, { id, name: form.name.trim(), settlement: Number(form.settlement || 0), type: form.type, value: Number(form.value), status: 'Pending', created: today(), updated: today(), operation: 'Add', comment: 'New MDR profile', slabs: slabs.map((s) => ({ min: Number(s.min), max: Number(s.max), type: form.type, value: Number(s.value) })) }])
    setNotice(`MDR profile "${form.name.trim()}" saved and sent to the Checker's MDR Profile Inbox.`)
    close()
  }

  return (
    <Shell screen={screen} onNavigate={(s) => { setNotice(''); nav(s) }} onLogout={props.onLogout}>
      {screen === 'mdr-profile' && (
        <>
          <PageHeader group="MDR Management" title="MDR Profile" />
          {notice && <div className="mb-3"><Notice onClose={() => setNotice('')}>{notice}</Notice></div>}
          <DataTable
            title="MDR Profiles"
            actions={<Button onClick={() => setDrawer(true)}><Plus className="h-3.5 w-3.5" />Add MDR Profile</Button>}
            rows={profiles} rowKey={(r) => r.id} minWidth={860}
            columns={[
              {key:'name',label:'Profile Name'},
              {key:'globalMax',label:'Global Max Amount',render:r=>r.slabs.length?fmtPKR(Math.max(...r.slabs.map(s=>s.max))):'—'},
              {key:'created',label:'Created On'},
              {key:'a',label:'View',render:r=><Button size="sm" onClick={()=>setView(r)} aria-label="View MDR details"><Eye className="h-3.5 w-3.5"/></Button>},
            ]}
          />
          <Modal open={!!view} onClose={() => setView(null)} title="MDR Details" footer={<Button variant="ghost" onClick={() => setView(null)}>Close</Button>}>
            {view && (
              <>

                <DataTable rows={view.slabs.map((s, i) => ({ ...s, i: String(i) }))} rowKey={(r) => r.i} minWidth={420} pageSize={10}
                  columns={slabColumns}
                />
              </>
            )}
          </Modal>
          <Drawer open={drawer} onClose={close} title="ADD MDR PROFILE" width="sm:max-w-lg" footer={<><Button variant="ghost" onClick={close}>Cancel</Button><Button onClick={save}>Save</Button></>}>
            <div className="mb-3 flex justify-end"><Button size="sm" variant="outline" onClick={()=>{setForm(f=>({name:f.name||'Paysys MDR '+testSuffix(),settlement:f.settlement||'500000',type:f.type||'Percentage',value:f.value||'1.5'}));setSlabs(s=>s.map((x,i)=>({min:x.min||String(i*100001),max:x.max||String((i+1)*100001-1),value:x.value||'1.5'})));setError('')}}><WandSparkles className="h-3 w-3"/>Fill Test Data</Button></div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Profile Name" required className="sm:col-span-2"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Settlement Amount"><Input type="number" value={form.settlement} onChange={(e) => setForm({ ...form, settlement: e.target.value })} /></Field>
              <Field label="MDR Type" required><Select options={['Percentage', 'Flat']} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} /></Field>
              <Field label="MDR Value" required><Input type="number" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} /></Field>
            </div>
            <div className="mt-5 flex items-center justify-between">
              <h4 className="text-[12px] font-medium text-ink">Slabs</h4>
              <Button size="sm" variant="outline" onClick={() => setSlabs([...slabs, { min: '', max: '', value: '' }])}><Plus className="h-3 w-3" />Add Row</Button>
            </div>
            <div className="mt-2 flex flex-col gap-2">
              {slabs.map((s, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_1fr_24px] items-end gap-2">
                  <Field label={i === 0 ? 'Min' : ''}><Input type="number" value={s.min} onChange={(e) => setSlabs(slabs.map((x, j) => (j === i ? { ...x, min: e.target.value } : x)))} /></Field>
                  <Field label={i === 0 ? 'Max' : ''}><Input type="number" value={s.max} onChange={(e) => setSlabs(slabs.map((x, j) => (j === i ? { ...x, max: e.target.value } : x)))} /></Field>
                  <Field label={i === 0 ? 'Value' : ''}><Input type="number" value={s.value} onChange={(e) => setSlabs(slabs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} /></Field>
                  <span className="pb-1">{slabs.length > 1 && <IconAction title="Remove row" tone="danger" onClick={() => setSlabs(slabs.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" /></IconAction>}</span>
                </div>
              ))}
            </div>
            {error && <p className="mt-3 text-[11px] text-danger">{error}</p>}
          </Drawer>
        </>
      )}
      {screen === 'returned-mdr' && (
        <>
          <PageHeader group="MDR Management" title="Returned MDR" />
          <DataTable title="Returned MDR Profiles" rows={profiles.filter((p) => p.status === 'Rejected')} rowKey={(r) => r.id} minWidth={760} emptyText="No returned MDR profiles"
            columns={[{key:'name',label:'Profile Name'},{key:'updated',label:'Updated On'},{key:'reason',label:'Comment',render:r=>r.reason??r.comment??'—'},{key:'v',label:'View',render:r=><Button size="sm" onClick={()=>setView(r)}><Eye className="h-3.5 w-3.5"/></Button>},{key:'r',label:'Review',render:r=><Button size="sm" variant="outline" onClick={()=>{setReview(r);setReviewNote('')}}>Review</Button>}]}
          />
          {notice&&<Notice onClose={()=>setNotice('')}>{notice}</Notice>}
          <Modal open={!!view} onClose={()=>setView(null)} title="MDR Details" width="max-w-5xl" footer={<Button variant="ghost" onClick={()=>setView(null)}>Close</Button>}>{view&&<DataTable rows={view.slabs.map((s,i)=>({...s,i:String(i)}))} rowKey={r=>r.i} minWidth={720} columns={slabColumns}/>}</Modal>
          <Modal open={!!review} onClose={()=>setReview(null)} title="Review Returned MDR" width="max-w-5xl" footer={<><Button variant="ghost" onClick={()=>setReview(null)}>Cancel</Button><Button disabled={!reviewNote.trim()} onClick={()=>{if(!review)return;setProfiles(profiles.map(p=>p.id===review.id&&p.status==='Rejected'?{...p,status:'Pending',updated:today(),comment:reviewNote}:p));setNotice('MDR profile resubmitted for Checker approval.');setReview(null)}}>Resubmit to Checker</Button></>}>{review&&<><ReadField label="Profile Name" value={review.name}/><ReadField label="Checker Comment" value={review.reason??'—'}/><DataTable rows={review.slabs.map((s,i)=>({...s,i:String(i)}))} rowKey={r=>r.i} columns={slabColumns} minWidth={720}/><Field label="Comment" required><Input value={reviewNote} onChange={e=>setReviewNote(e.target.value)}/></Field></>}</Modal>
        </>
      )}
    </Shell>
  )
}

export const args = {
  screen: 'mdr-profile',
  addDrawerOpen: false,
}

export const argTypes = {
  screen: { control: 'radio', options: ['mdr-profile', 'returned-mdr'] },
  addDrawerOpen: { control: 'boolean' },
}

type SlabForm = { min: string; max: string; value: string }
const EMPTY = { name: '', settlement: '', type: '', value: '' }
const slabColumns: import('../shared/mms/ui').Column<import('../shared/mms/data').MdrSlab & {i:string}>[]=[{key:'min',label:'Slab Low',render:r=>fmtPKR(r.min)},{key:'max',label:'Slab High',render:r=>fmtPKR(r.max)},{key:'type',label:'MDR Type',render:r=>r.type==='Flat'?'Fixed':r.type},{key:'value',label:'MDR Value'},{key:'minCap',label:'Minimum Cap'},{key:'maxCap',label:'Maximum Cap'}]
