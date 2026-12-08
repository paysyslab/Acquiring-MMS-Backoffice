import React, { useMemo, useState } from 'react'
import { AlertTriangle, ArrowLeft } from 'lucide-react'
import { Button, Checkbox, DataTable, Field, PageHeader, Panel, ReadField, Select, Stepper } from '../../shared/mms/ui'
import { DecisionFields } from '../../shared/mms/checker'
import { DocumentsPanel } from '../../shared/mms/documents'
import { decideMerchant, type Decision, type MerchantRequest } from '../../shared/mms/workflow'
import { fmtPKR } from '../../shared/mms/data'
import { AttributeRead, SchemeSummary } from '../../shared/mms/AttributeFields'
import { effectiveProductCode, migrateForm, natureLabel, pipelineFor, type StepDef } from '../../shared/mms/onboarding'
import { profileOf } from './profile'

type Props = { req: MerchantRequest; group: string; title: string; onClose: (message?: string) => void }

/** Checker review of a resubmitted (returned) merchant: the verification wizard, plus one step per scheme-specific configuration step. */
export function ReturnedReview({ req, group, title, onClose }: Props) {
  const f = useMemo(() => migrateForm(req.form), [req.form])
  const p = useMemo(() => profileOf(req), [req])
  const productCode = effectiveProductCode(f)
  const pipe = useMemo(() => pipelineFor(f, productCode), [f, productCode])
  const steps = useMemo(() => [
    ...BASE_STEPS.slice(0, 6),
    ...pipe.steps.filter((s) => !s.common).map((s) => ({ key: `scheme-${s.stepNo}`, name: s.name, scheme: s })),
    BASE_STEPS[6],
  ], [pipe])
  const [step, setStep] = useState(0)
  const cur = steps[Math.min(step, steps.length - 1)]
  const key = cur.key
  const last = steps.length - 1
  const [flags, setFlags] = useState<Record<string, string>>(() => ({
    existingCustomer: '', biometric: '',
    nadra: 'Yes', pep: 'No', sanction: req.risk.length ? '' : 'Clear',
    autoSettlement: 'Yes', splitSettlement: 'No',
    docsComplete: '', siteVisit: '',
  }))
  const [docs, setDocs] = useState<Record<string, boolean>>({})
  const [decision, setDecision] = useState<Decision | ''>('')
  const [comment, setComment] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const flag = (k: string) => (e: React.ChangeEvent<HTMLSelectElement>) => { setFlags({ ...flags, [k]: e.target.value }); setErr('') }

  const REQUIRED_FLAGS: Record<string, string[]> = { verification: ['existingCustomer', 'biometric'], kyc: ['nadra', 'pep', 'sanction'], settlement: ['autoSettlement', 'splitSettlement'], final: ['docsComplete', 'siteVisit'] }
  const next = () => {
    const missing = (REQUIRED_FLAGS[key] ?? []).filter((k) => !flags[k])
    if (missing.length) return setErr('Answer every verification flag on this step to continue.')
    setErr(''); setStep(step + 1)
  }
  const submit = () => {
    if (busy) return
    const missing = REQUIRED_FLAGS.final.filter((k) => !flags[k])
    if (missing.length) return setErr('Answer every verification flag on this step.')
    if (!decision) return setErr('Select a decision.')
    if (decision === 'Approve' && DOCS.some((d) => !docs[d])) return setErr('Verify every document before approving.')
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
        <ReadField label="MID" value={req.mid} />
        <ReadField label="Resubmitted" value={req.date} />
        <div className="min-w-0 flex-1"><ReadField label="Previous checker comment" value={<span className="text-danger">{req.checkerComment}</span>} /></div>
        <div className="min-w-0 flex-1"><ReadField label="Maker comment" value={req.makerComment} /></div>
      </div>

      {req.risk.length > 0 && (
        <section className="mb-3 rounded-sm border border-danger/40 bg-danger-soft">
          <div className="flex items-center gap-2 border-b border-danger/20 px-4 py-2 text-[12px] font-medium text-danger"><AlertTriangle className="h-4 w-4" />Risk Summary</div>
          <ul className="list-disc space-y-1 px-8 py-2.5 text-[12px] text-[#9b2c2c]">{req.risk.map((r) => <li key={r}>{r}</li>)}</ul>
        </section>
      )}

      <Panel bodyClassName="p-0">
        <div className="thin-scroll overflow-x-auto border-b border-line px-4 py-4 sm:px-8">
          <div className="min-w-[720px]"><Stepper steps={steps.map((s) => s.name)} current={step} onStep={(i) => i < step && setStep(i)} compact={steps.length > 7} /></div>
        </div>
        <div className="px-4 py-5 sm:px-8">
          <h3 className="mb-4 text-[13px] font-medium text-ink">Step {step + 1} · {cur.name}</h3>
          <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            {key === 'verification' && (
              <>
                <Field label="Existing BAHL account holder?" required><Select options={['Yes', 'No']} value={flags.existingCustomer} onChange={flag('existingCustomer')} /></Field>
                <Field label="Biometric verification performed?" required><Select options={['Yes', 'No', 'Not Applicable']} value={flags.biometric} onChange={flag('biometric')} /></Field>
              </>
            )}
            {key === 'profile' && (
              <>
                <SchemeSummary form={f} productCode={productCode} />
                <ReadField label="Parent Merchant" value={f.parent} />
                <ReadField label="Merchant Name" value={f.merchantName} />
                <ReadField label="Title" value={p.title} />
                <ReadField label="Date of Birth" value={p.dob} />
                <ReadField label="Place of Birth" value={p.placeOfBirth} />
                <ReadField label="Father Name" value={p.fatherName} />
                <ReadField label="Mother Name" value={p.motherName} />
                <ReadField label="DBA" value={f.dba} />
                <ReadField label="Establishment Date" value={p.establishmentDate} />
                <ReadField label="Email" value={f.email} />
                <ReadField label="Province/State" value={p.province} />
                <ReadField label="Merchant City/Location" value={p.location} />
                <div className="sm:col-span-2"><ReadField label="Residential Address" value={p.residentialAddress} /></div>
                <div className="sm:col-span-2"><ReadField label="Business Address" value={f.address} /></div>
                <ReadField label="Region" value={p.region} />
                <ReadField label="City" value={f.city} />
                <ReadField label="Contact Number" value={f.contact} />
                <ReadField label="Email Address" value={f.email} />
                <ReadField label="Fax Number" value={p.fax} />
              </>
            )}
            {key === 'business' && (
              <>
                <ReadField label="Nature Of Business (SIC)" value={natureLabel(f)} />
                <ReadField label="Number of Outlets" value={p.outlets} />
                <ReadField label="NTN" value={f.ntn || 'Not provided'} />
                <ReadField label="Merchant Type" value={f.merchantType} />
                <ReadField label="Expected Monthly Revenue (PKR)" value={fmtPKR(Number(f.revenue || 0))} />
                <ReadField label="Annual Revenue (PKR)" value={fmtPKR(p.annualRevenue)} />
                <ReadField label="Business Type / Legal Entity" value={p.businessType} />
                <ReadField label="Registration No. (SECP)" value={p.registrationNo} />
                <ReadField label="Settlement Type" value={f.settlement} />
                <ReadField label="Business Classification" value={p.classification} />
                <ReadField label="MCC" value={f.attrs?.mcc || p.mcc} />
              </>
            )}
            {key === 'kyc' && (
              <>
                <ReadField label="KYC Type" value={p.kycStatus} />
                <ReadField label="Risk Profile" value={<span className={p.riskProfile === 'High' ? 'text-danger' : ''}>{p.riskProfile}</span>} />
                <ReadField label="Authorized Signatory / Proprietor" value={f.signatory} />
                <ReadField label="Signatory CNIC" value={f.cnic} />
                <ReadField label="CNIC Expiry" value={f.cnicExpiry} />
                <ReadField label="Other Signatory" value={p.otherSignatory || 'None'} />
                <ReadField label="Other Signatory Contact" value={p.otherSignatoryContact || '—'} />
                <ReadField label="Contact Number" value={f.contact} />
                <div className="sm:col-span-2 lg:col-span-4">
                  <DataTable title="Proprietor / Partner Details" rows={p.proprietors} rowKey={(r) => r.cnic} minWidth={640} pageSize={5}
                    columns={[{ key: 'role', label: 'Role' }, { key: 'name', label: 'Name' }, { key: 'cnic', label: 'CNIC' }, { key: 'expiry', label: 'CNIC Expiry' }, { key: 'share', label: 'Share %' }, { key: 'mobile', label: 'Mobile' }]} />
                </div>
                <Field label="NADRA verisys verified?" required><Select options={['Yes', 'No']} value={flags.nadra} onChange={flag('nadra')} /></Field>
                <Field label="Politically exposed person (PEP)?" required><Select options={['Yes', 'No']} value={flags.pep} onChange={flag('pep')} /></Field>
                <Field label="Sanction screening" required><Select options={['Clear', 'Partial Match', 'Match']} value={flags.sanction} onChange={flag('sanction')} /></Field>
              </>
            )}
            {key === 'payee' && (
              <>
                <ReadField label="Payee Name" value={f.payee} />
                <ReadField label="Bank Name" value={p.bankName} />
                <ReadField label="Branch Code" value={f.branch} />
                <ReadField label="Account Number" value={<span className="font-mono">{p.accountNumber}</span>} />
                <div className="sm:col-span-2"><ReadField label="IBAN" value={<span className="font-mono">{f.iban}</span>} /></div>
                <ReadField label="Virtual IBAN" value={f.virtualIban ? 'Yes' : 'No'} />
                <ReadField label="Virtual IBAN No." value={p.virtualIbanNo || '—'} />
                <ReadField label="Account Title" value={f.accountTitle} />
                <ReadField label="Payee Mobile" value={p.payeeMobile} />
                <ReadField label="Settlement Frequency" value={p.settlementFrequency} />
                <ReadField label="Settlement Mode" value={p.settlementMode} />
              </>
            )}
            {key === 'settlement' && (
              <>
                <Field label="Auto settlement?" required><Select options={['Yes', 'No']} value={flags.autoSettlement} onChange={flag('autoSettlement')} /></Field>
                <Field label="Split settlement?" required><Select options={['Yes', 'No']} value={flags.splitSettlement} onChange={flag('splitSettlement')} /></Field>
                <ReadField label="Settlement Type" value={f.settlement} />
                <ReadField label="Settlement Cut-off" value={p.cutoff} />
                <ReadField label="Limit Type" value={f.limitType} />
                <ReadField label="Per Transaction Limit (PKR)" value={fmtPKR(p.perTxnLimit)} />
                <ReadField label="Daily Limit (PKR)" value={fmtPKR(p.dailyLimit)} />
                <ReadField label="Monthly Limit (PKR)" value={fmtPKR(p.monthlyLimit)} />
                <ReadField label="Chargeback Reserve %" value={`${p.reserve}%`} />
              </>
            )}
            {cur.scheme && (
              <>
                <div className="sm:col-span-2 lg:col-span-4"><SchemeSummary form={f} productCode={productCode} /></div>
                {cur.scheme.fields.map((a) => <AttributeRead key={a.key} attr={a} form={f} />)}
              </>
            )}
            {key === 'final' && (
              <>
                <Field label="Documents complete?" required><Select options={['Yes', 'No']} value={flags.docsComplete} onChange={flag('docsComplete')} /></Field>
                <Field label="Site visit conducted?" required><Select options={['Yes', 'No', 'Waived']} value={flags.siteVisit} onChange={flag('siteVisit')} /></Field>
                <ReadField label="Limit Status" value={f.limitType === 'Standard' ? 'Within standard limits' : 'Requires approval'} />
                <ReadField label="Merchant Status" value={f.status} />
              </>
            )}
          </div>

          {key === 'final' && (
            <div className="mt-5 grid grid-cols-1 gap-6 border-t border-line pt-5 lg:grid-cols-2">
              <div>
                <DocumentsPanel docs={f.docs ?? []} types={pipe.docTypes} required={pipe.requiredDocs} title="Submitted documents" />
                <h4 className="mb-2 mt-3 text-[12px] font-medium text-ink">Document verification</h4>
                <div className="flex flex-col gap-2">
                  {DOCS.map((d) => <Checkbox key={d} label={d} checked={!!docs[d]} onChange={(v) => { setDocs({ ...docs, [d]: v }); setErr('') }} />)}
                </div>
              </div>
              <DecisionFields name={`d7-${req.id}`} options={['Approve', 'Return', 'Reject'] as Decision[]} approveValue="Approve" value={decision} onChange={(d) => { setDecision(d); setErr('') }} comment={comment} onComment={(c) => { setComment(c); setErr('') }} disabled={busy} />
            </div>
          )}
          {err && <p role="alert" className="mt-3 text-[11px] text-danger">{err}</p>}
        </div>

        <div className="flex flex-wrap justify-between gap-2 border-t border-line px-4 py-3 sm:px-8">
          <Button variant="ghost" onClick={() => onClose()}>Cancel</Button>
          <div className="flex gap-2">
            <Button variant="outline" disabled={step === 0} onClick={() => { setErr(''); setStep(step - 1) }}>Previous</Button>
            {step < last ? <Button onClick={next}>Next</Button> : <Button variant="teal" disabled={busy} onClick={submit}>Submit</Button>}
          </div>
        </div>
      </Panel>
    </>
  )
}

type ReviewStep = { key: string; name: string; scheme?: StepDef }
const BASE_STEPS: ReviewStep[] = [
  { key: 'verification', name: 'Verification' }, { key: 'profile', name: 'Merchant Profile' }, { key: 'business', name: 'Business Details' },
  { key: 'kyc', name: 'KYC & Signatories' }, { key: 'payee', name: 'Payee & Bank' }, { key: 'settlement', name: 'Settlement & Limits' }, { key: 'final', name: 'Final Verification' },
]
const DOCS = ['CNIC copy (front/back) verified', 'Account maintenance certificate verified', 'Proof of business verified', 'Signed merchant agreement verified']
