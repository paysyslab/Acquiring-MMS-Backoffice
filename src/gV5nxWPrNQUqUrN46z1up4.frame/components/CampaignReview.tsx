import React, { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { twMerge } from 'tailwind-merge'
import { Button, DataTable, Field, PageHeader, Panel, ReadField, Stepper, TextArea } from '../../shared/mms/ui'
import { fmtPKR, type Campaign } from '../../shared/mms/data'
import { decideCampaign } from '../../shared/mms/workflow'

/** Campaign Pending review (Checker guide p.14–15): Campaign Info → Slab Allocation → Approve. */
export function CampaignReview({ campaign: c, onClose }: { campaign: Campaign; onClose: (message?: string) => void }) {
  const [step, setStep] = useState(0)
  const [approve, setApprove] = useState<'' | 'Yes' | 'No'>('')
  const [comment, setComment] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = () => {
    if (busy) return
    if (!approve) return setErr('Select Yes or No.')
    setBusy(true)
    const res = decideCampaign(c.code, approve === 'Yes', comment)
    if (!res.ok) { setBusy(false); return setErr(res.message) }
    onClose(res.message)
  }

  return (
    <>
      <PageHeader group="Discount Management" title={`Campaign Pending — ${c.code}`} actions={<Button variant="ghost" onClick={() => onClose()}><ArrowLeft className="h-3.5 w-3.5" />Back to list</Button>} />
      <Panel bodyClassName="p-0">
        <div className="border-b border-line px-4 py-4 sm:px-8"><Stepper steps={['Campaign Info', 'Slab Allocation', 'Approve']} current={step} onStep={(i) => i < step && setStep(i)} /></div>
        <div className="px-4 py-5 sm:px-8">
          {step === 0 && (
            <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              <ReadField label="Campaign Code" value={c.code} />
              <ReadField label="Campaign Name" value={c.name} />
              <ReadField label="Card Type" value={c.cardType} />
              <ReadField label="Merchant Category" value={c.category} />
              <ReadField label="Maximum Discount (PKR)" value={fmtPKR(c.maxDiscount)} />
              <ReadField label="Budget (PKR)" value={fmtPKR(c.budget)} />
              <ReadField label="Days" value={c.days.join(', ')} />
              <ReadField label="Start / End Time" value={`${c.startTime} – ${c.endTime}`} />
              <ReadField label="Valid From / To" value={`${c.validFrom} → ${c.validTo}`} />
              <ReadField label="Operation" value={c.operation ?? 'Add'} />
              <div className="sm:col-span-2"><ReadField label="Maker comment" value={c.comment} /></div>
            </div>
          )}
          {step === 1 && (
            <DataTable rows={c.slabs.map((s, i) => ({ ...s, i: String(i) }))} rowKey={(r) => r.i} minWidth={520} pageSize={10}
              columns={[
                { key: 'n', label: 'Slab', render: (_r, i) => i + 1 },
                { key: 'min', label: 'Min Txn Amount (PKR)', render: (r) => fmtPKR(r.min) },
                { key: 'max', label: 'Max Txn Amount (PKR)', render: (r) => fmtPKR(r.max) },
                { key: 'pct', label: 'Discount %', render: (r) => `${r.pct}%` },
              ]}
            />
          )}
          {step === 2 && (
            <div className="flex max-w-xl flex-col gap-4">
              <Field label="Approve" required>
                <div role="radiogroup" className="flex gap-5 py-1 text-[12px]">
                  {(['Yes', 'No'] as const).map((v) => (
                    <label key={v} className="flex cursor-pointer items-center gap-1.5">
                      <input type="radio" name={`approve-${c.code}`} checked={approve === v} onChange={() => { setApprove(v); setErr('') }} className="accent-brand" />{v}
                    </label>
                  ))}
                </div>
              </Field>
              <Field label="Comment" required={approve === 'No'}>
                <TextArea value={comment} onChange={(e) => { setComment(e.target.value); setErr('') }} placeholder={approve === 'No' ? 'Required — returned to the Maker' : 'Optional'} />
              </Field>
              {err && <p role="alert" className="text-[11px] text-danger">{err}</p>}
            </div>
          )}
        </div>
        <div className="flex flex-wrap justify-between gap-2 border-t border-line px-4 py-3 sm:px-8">
          <Button variant="ghost" onClick={() => onClose()}>Cancel</Button>
          <div className="flex gap-2">
            <Button variant="outline" disabled={step === 0} onClick={() => setStep(step - 1)}>Previous</Button>
            {step < 2 ? <Button onClick={() => setStep(step + 1)}>Next</Button> : <Button variant="teal" disabled={busy} onClick={submit} className={twMerge(busy && 'opacity-60')}>Submit</Button>}
          </div>
        </div>
      </Panel>
    </>
  )
}
