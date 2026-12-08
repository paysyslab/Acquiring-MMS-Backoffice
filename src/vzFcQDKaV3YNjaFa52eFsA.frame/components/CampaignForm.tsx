import React, { useState } from 'react'
import { testSuffix } from '../../shared/mms/testData'
import { Plus, Trash2, CheckCircle2, WandSparkles } from 'lucide-react'
import { twMerge } from 'tailwind-merge'
import { Button, Field, IconAction, Input, Panel, Select, Stepper } from '../../shared/mms/ui'
import { CAMPAIGNS, type Campaign } from '../../shared/mms/data'
import { usePersistent } from '../../shared/mms/store'
import { CARD_TYPES, MCC_GROUPS } from '../../shared/mms/mcc'
import { today } from '../../shared/mms/workflow'

type Props = { initialStep?: number; onDone?: () => void; readOnly?: Campaign; returned?: Campaign }

export function CampaignForm({ initialStep = 0, onDone, readOnly, returned }: Props) {
  const [campaigns, setCampaigns] = usePersistent<Campaign[]>('campaigns', CAMPAIGNS)
  const [step, setStep] = useState(Math.max(0, Math.min(1, initialStep)))
  const [f, setF] = useState<Info>(() => (readOnly || returned ? toInfo((readOnly || returned)!) : EMPTY))
  const [slabs, setSlabs] = useState<Slab[]>(() => (readOnly || returned ? (readOnly || returned)!.slabs.map((s) => ({ min: String(s.min), max: String(s.max), pct: String(s.pct) })) : [{ min: '', max: '', pct: '' }]))
  const [e, setE] = useState<Record<string, string>>({})
  const [slabErr, setSlabErr] = useState('')
  const [done, setDone] = useState(false)
  const ro = !!readOnly
  const set = (k: keyof Info) => (ev: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setF({ ...f, [k]: ev.target.value }); setE({ ...e, [k]: '' }) }

  const validateInfo = () => {
    const x: Record<string, string> = {}
    ;(['code', 'name', 'cardType', 'category', 'scheme', 'maxDiscount', 'budget', 'status', 'startTime', 'endTime', 'validFrom', 'validTo'] as const).forEach((k) => { if (!f[k]) x[k] = 'Required' })
    if (!f.days.length) x.days = 'Select at least one day'
    if (f.code && campaigns.some((c) => c.code === f.code.toUpperCase() && c.code !== returned?.code)) x.code = 'Campaign code already exists'
    if (f.maxDiscount && Number(f.maxDiscount) <= 0) x.maxDiscount = 'Must be greater than 0'
    if (f.budget && f.maxDiscount && Number(f.maxDiscount) > Number(f.budget)) x.maxDiscount = 'Cannot exceed budget'
    if (f.startTime && f.endTime && f.endTime <= f.startTime) x.endTime = 'End time must be after start time'
    if (f.validFrom && f.validTo && f.validTo < f.validFrom) x.validTo = 'Valid To must be on or after Valid From'
    setE(x)
    return Object.keys(x).length === 0
  }
  const validateSlabs = () => {
    for (let i = 0; i < slabs.length; i++) {
      const s = slabs[i]
      if (!s.min || !s.max || !s.pct) return setSlabErr(`Slab ${i + 1}: all fields are required.`), false
      if (Number(s.min) >= Number(s.max)) return setSlabErr(`Slab ${i + 1}: Min must be less than Max.`), false
      if (Number(s.pct) <= 0 || Number(s.pct) > 100) return setSlabErr(`Slab ${i + 1}: Discount % must be between 1 and 100.`), false
      if (i > 0 && Number(s.min) <= Number(slabs[i - 1].max)) return setSlabErr(`Slab ${i + 1}: slabs must not overlap.`), false
    }
    setSlabErr('')
    return true
  }
  const submit = () => {
    if (!validateInfo()) {setStep(0);return}
    if (!validateSlabs()) return
    const next: Campaign = {
      code: f.code.toUpperCase(), name: f.name, cardType: f.cardType, category: f.category, maxDiscount: Number(f.maxDiscount), budget: Number(f.budget), days: f.days, status: 'Pending',
      startTime: f.startTime, endTime: f.endTime, validFrom: f.validFrom, validTo: f.validTo, slabs: slabs.map((s) => ({ min: Number(s.min), max: Number(s.max), pct: Number(s.pct) })), tagged: returned?.tagged ?? [], scheme: f.scheme, desiredStatus:f.status,
      created: returned?.created ?? today(), operation: returned?.operation ?? 'Add', comment: returned ? 'Resubmitted by Maker' : 'New campaign',
    }
    setCampaigns(returned ? campaigns.map(c=>c.code===returned.code?next:c) : [...campaigns,next])
    setDone(true)
  }

  if (done) {
    return (
      <Panel>
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <CheckCircle2 className="h-10 w-10 text-teal" strokeWidth={1.5} />
          <p className="text-[14px] font-medium">Campaign {f.code.toUpperCase()} submitted</p>
          <p className="text-[12px] text-muted">Sent to the Checker's Campaign Pending queue. Tag merchants from Merchant Campaign Tagging.</p>
          <div className="mt-2 flex gap-2">
            <Button variant="outline" onClick={() => { setF(EMPTY); setSlabs([{ min: '', max: '', pct: '' }]); setStep(0); setDone(false) }}>Create Another</Button>
            <Button onClick={onDone}>View Campaigns</Button>
          </div>
        </div>
      </Panel>
    )
  }

  const err = (k: string) => (ro ? undefined : e[k])
  return (
    <Panel bodyClassName="p-0" className={ro ? 'border-0' : ''}>
      {!ro&&!returned&&<div className="flex justify-end px-4 pt-3 sm:px-8"><Button size="sm" variant="outline" onClick={()=>{const d=new Date();const end=new Date(d.getTime()+30*86400000);setF(v=>({...v,code:v.code||'CMP-'+testSuffix(),name:v.name||'Paysys Savings Campaign',cardType:v.cardType||'All',category:v.category||MCC_GROUPS.flatMap(g=>g.options).find(x=>x.startsWith('7372'))||MCC_GROUPS[0].options[0],scheme:v.scheme||'All',maxDiscount:v.maxDiscount||'500',budget:v.budget||'100000',days:v.days.length?v.days:DAYS,status:v.status||'Active',startTime:v.startTime||'09:00',endTime:v.endTime||'21:00',validFrom:v.validFrom||d.toISOString().slice(0,10),validTo:v.validTo||end.toISOString().slice(0,10)}));setSlabs(s=>s.map((x,i)=>({min:x.min||String(i*5001+1),max:x.max||String((i+1)*5001),pct:x.pct||'10'})));setE({});setSlabErr('')}}><WandSparkles className="h-3 w-3"/>Fill Test Data</Button></div>}
      <div className="border-b border-line px-4 py-4 sm:px-8"><Stepper steps={['Campaign Info', 'Bin Allocation']} current={step} onStep={(i) => (ro || i < step) && setStep(i)} /></div>
      {step === 0 ? (
        <div className="grid grid-cols-1 gap-x-6 gap-y-3.5 px-4 py-5 sm:px-8 md:grid-cols-2">
          <Field label="Campaign Code" required error={err('code')}><Input disabled={ro || !!returned} value={f.code} onChange={set('code')} invalid={!!err('code')} placeholder="e.g. CMP-EID25" /></Field>
          <Field label="Campaign Name" required error={err('name')}><Input disabled={ro} value={f.name} onChange={set('name')} invalid={!!err('name')} /></Field>
          <Field label="Card Type" required error={err('cardType')}><Select disabled={ro} options={CARD_TYPES} value={f.cardType} onChange={set('cardType')} invalid={!!err('cardType')} /></Field>
          <Field label="Merchant Category Code" required error={err('category')}><Select disabled={ro} options={[]} groups={MCC_GROUPS} placeholder="Select MCC" value={f.category} onChange={set('category')} invalid={!!err('category')} /></Field>
          <Field label="Maximum Discount per Day" required error={err('maxDiscount')}><Input disabled={ro} type="number" value={f.maxDiscount} onChange={set('maxDiscount')} invalid={!!err('maxDiscount')} /></Field>
          <Field label="Discount Budget" required error={err('budget')}><Input disabled={ro} type="number" value={f.budget} onChange={set('budget')} invalid={!!err('budget')} /></Field>
          <Field label="Days of week" required error={err('days')}>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map((d) => {
                const on = f.days.includes(d)
                return (
                  <button key={d} type="button" disabled={ro} onClick={() => { setF({ ...f, days: on ? f.days.filter((x) => x !== d) : [...f.days, d] }); setE({ ...e, days: '' }) }}
                    className={twMerge('h-7 w-12 rounded-sm border text-[11px] transition-colors duration-150', on ? 'border-brand bg-brand text-white' : 'border-line-strong bg-white text-muted hover:bg-workspace', ro && 'cursor-default')}>{d}</button>
                )
              })}
            </div>
          </Field>
          <Field label="Schemes" required error={err('scheme')}><Select disabled={ro} options={['Visa','Mastercard','UnionPay','PayPak','All']} value={f.scheme} onChange={set('scheme')}/></Field>
          <Field label="Active Status" required error={err('status')}><Select disabled={ro} options={['Active', 'Inactive']} value={f.status} onChange={set('status')} invalid={!!err('status')} /></Field>
          <Field label="Start Time" required error={err('startTime')}><Input disabled={ro} type="time" value={f.startTime} onChange={set('startTime')} invalid={!!err('startTime')} /></Field>
            <Field label="End Time" required error={err('endTime')}><Input disabled={ro} type="time" value={f.endTime} onChange={set('endTime')} invalid={!!err('endTime')} /></Field>
          <Field label="Affect From and To" required error={err('validFrom')||err('validTo')}><div className="grid grid-cols-2 gap-2"><Input aria-label="Start date" disabled={ro} type="date" value={f.validFrom} onChange={set('validFrom')}/><Input aria-label="End date" disabled={ro} type="date" value={f.validTo} onChange={set('validTo')}/></div></Field>

        </div>
      ) : (
        <div className="px-4 py-5 sm:px-8">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="text-[12px] font-medium">Discount Slabs</h4>
            {!ro && <Button size="sm" variant="outline" onClick={() => setSlabs([...slabs, { min: '', max: '', pct: '' }])}><Plus className="h-3 w-3" />Add Slab</Button>}
          </div>
          <div className="flex flex-col gap-2">
            {slabs.map((s, i) => (
              <div key={i} className="grid grid-cols-[28px_1fr_1fr_1fr_24px] items-end gap-2">
                <span className="pb-2 text-[11px] text-muted">{i + 1}</span>
                <Field label={i === 0 ? 'Min Txn Amount' : ''}><Input disabled={ro} type="number" value={s.min} onChange={(ev) => setSlabs(slabs.map((x, j) => (j === i ? { ...x, min: ev.target.value } : x)))} /></Field>
                <Field label={i === 0 ? 'Max Txn Amount' : ''}><Input disabled={ro} type="number" value={s.max} onChange={(ev) => setSlabs(slabs.map((x, j) => (j === i ? { ...x, max: ev.target.value } : x)))} /></Field>
                <Field label={i === 0 ? 'Discount %' : ''}><Input disabled={ro} type="number" value={s.pct} onChange={(ev) => setSlabs(slabs.map((x, j) => (j === i ? { ...x, pct: ev.target.value } : x)))} /></Field>
                <span className="pb-1">{!ro && slabs.length > 1 && <IconAction title="Remove slab" tone="danger" onClick={() => setSlabs(slabs.filter((_, j) => j !== i))}><Trash2 className="h-3.5 w-3.5" /></IconAction>}</span>
              </div>
            ))}
          </div>
          {slabErr && <p className="mt-3 text-[11px] text-danger">{slabErr}</p>}
        </div>
      )}
      <div className="flex justify-end gap-2 border-t border-line px-4 py-3 sm:px-8">
        <Button variant="outline" disabled={step === 0} onClick={() => setStep(0)}>Previous</Button>
        {step === 0 ? <Button onClick={() => (ro || validateInfo()) && setStep(1)}>Next</Button> : !ro && <Button variant="teal" onClick={submit}>Submit</Button>}
      </div>
    </Panel>
  )
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
type Slab = { min: string; max: string; pct: string }
type Info = typeof EMPTY
const EMPTY = { code: '', name: '', cardType: '', category: '', scheme:'', maxDiscount: '', budget: '', days: [] as string[], status: '', startTime: '', endTime: '', validFrom: '', validTo: '' }
function toInfo(c: Campaign): Info {
  return { code: c.code, name: c.name, cardType: c.cardType, category: c.category, scheme:c.scheme??'All', maxDiscount: String(c.maxDiscount), budget: String(c.budget), days: c.days, status: c.desiredStatus ?? (['Pending','Returned'].includes(c.status)?'Active':c.status), startTime: c.startTime, endTime: c.endTime, validFrom: c.validFrom, validTo: c.validTo }
}
