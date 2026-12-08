import React, { useMemo, useState } from 'react'
import { AlertTriangle, ArrowLeft } from 'lucide-react'
import { Button, PageHeader, Panel, ReadField, Stepper } from '../../shared/mms/ui'
import { DecisionFields } from '../../shared/mms/checker'
import { DocumentsPanel } from '../../shared/mms/documents'
import { AttributeRead, SchemeSummary } from '../../shared/mms/AttributeFields'
import { effectiveProductCode, migrateForm, pipelineFor } from '../../shared/mms/onboarding'
import { decideMerchant, type Decision, type MerchantRequest } from '../../shared/mms/workflow'

type Props = { req: MerchantRequest; group: string; title: string; onClose: (message?: string) => void }

/** Checker review of a new / updated merchant: the Maker's steps for the request's product code, read-only, then a decision. */
export function PendingReview({ req, group, title, onClose }: Props) {
  const [step, setStep] = useState(0)
  const f = useMemo(() => migrateForm(req.form), [req.form])
  const productCode = effectiveProductCode(f)
  const pipe = useMemo(() => pipelineFor(f, productCode), [f, productCode])
  const steps = pipe.steps
  const cur = steps[Math.min(step, steps.length - 1)]
  const last = steps.length - 1
  const [decision, setDecision] = useState<Decision | ''>('')
  const [comment, setComment] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = () => {
    if (busy) return
    if (!decision) return setErr('Select a decision.')
    setBusy(true)
    const res = decideMerchant(req.id, decision, comment)
    if (!res.ok) { setBusy(false); return setErr(res.message) }
    onClose(res.message)
  }

  return (
    <>
      <PageHeader group={group} title={`${title} — Review`} actions={<Button variant="ghost" onClick={() => onClose()}><ArrowLeft className="h-3.5 w-3.5" />Back to list</Button>} />

      <div className="mb-3 flex flex-wrap gap-x-8 gap-y-2 rounded-sm border border-line bg-white px-4 py-2.5">
        <ReadField label="Request ID" value={req.id} />
        {req.appRef && <ReadField label="Application Ref." value={req.appRef} />}
        <ReadField label="Operation" value={req.operation} />
        <ReadField label="Submitted" value={req.date} />
        <ReadField label="MID" value={req.mid} />
        <div className="min-w-0 flex-1"><ReadField label="Maker comment" value={req.makerComment} /></div>
      </div>

      {req.risk.length > 0 && (
        <section className="mb-3 rounded-sm border border-danger/40 bg-danger-soft">
          <div className="flex items-center gap-2 border-b border-danger/20 px-4 py-2 text-[12px] font-medium text-danger"><AlertTriangle className="h-4 w-4" />Risk Summary</div>
          <ul className="list-disc space-y-1 px-8 py-2.5 text-[12px] text-[#9b2c2c]">{req.risk.map((r) => <li key={r}>{r}</li>)}</ul>
        </section>
      )}

      <Panel bodyClassName="p-0">
        <div className="border-b border-line px-4 py-4 sm:px-8"><Stepper steps={steps.map((s) => s.name)} current={step} onStep={(i) => i < step && setStep(i)} compact={steps.length > 6} /></div>
        <div className="grid grid-cols-1 gap-x-6 gap-y-4 px-4 py-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-3">
          {cur.fields.map((a) => a.type === 'schemes'
            ? <SchemeSummary key={a.key} form={f} productCode={productCode} />
            : <AttributeRead key={a.key} attr={a} form={f} highlight={a.key === 'cnicExpiry' && req.risk.some((r) => r.startsWith('CNIC'))} />,
          )}
          {cur.documents && <div className="sm:col-span-2 lg:col-span-3"><DocumentsPanel docs={f.docs ?? []} types={pipe.docTypes} required={pipe.requiredDocs} title="Submitted documents" /></div>}
        </div>
        {step === last && (
          <div className="border-t border-line bg-[#fafbf9] px-4 py-4 sm:px-8">
            <h3 className="mb-3 text-[13px] font-medium text-ink">Review Decision</h3>
            <div className="max-w-xl">
              <DecisionFields name={`d-${req.id}`} options={['Approve', 'Return', 'Reject'] as Decision[]} approveValue="Approve" value={decision} onChange={(d) => { setDecision(d); setErr('') }} comment={comment} onComment={(c) => { setComment(c); setErr('') }} error={err} disabled={busy} />
            </div>
          </div>
        )}
        <div className="flex flex-wrap justify-between gap-2 border-t border-line px-4 py-3 sm:px-8">
          <Button variant="ghost" onClick={() => onClose()}>Cancel</Button>
          <div className="flex gap-2">
            <Button variant="outline" disabled={step === 0} onClick={() => setStep(step - 1)}>Previous</Button>
            {step < last ? <Button onClick={() => setStep(step + 1)}>Next</Button> : <Button variant="teal" disabled={busy} onClick={submit}>Submit</Button>}
          </div>
        </div>
      </Panel>
    </>
  )
}

