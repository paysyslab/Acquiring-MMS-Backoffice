import React, { useEffect, useMemo, useState } from 'react'
import { Search, AlertTriangle, CheckCircle2, WandSparkles } from 'lucide-react'
import { Button, Confirm, Field, Input, Modal, PageHeader, Panel, Stepper, DataTable } from '../../shared/mms/ui'
import { MERCHANTS, type Merchant } from '../../shared/mms/data'
import { submitMerchant, resubmitMerchant, submitMerchantUpdate, riskFor, type ReturnedRow, type MerchantForm } from '../../shared/mms/workflow'
import { DocumentsPanel, type MerchantDoc } from '../../shared/mms/documents'
import { fillMerchantTestData } from '../../shared/mms/testData'
import { AttributeInput, SchemeSelector } from '../../shared/mms/AttributeFields'
import {
  INITIAL_PRODUCT_CODE, finalizeForm, isCardScheme, isValidValue, migrateForm, pipelineFor, readValue, reconcile, resolveProductCode, simulateAccountTitle, staleValues, validateFields, writeValue,
  type LegacyPending, type ProductCode, type StepDef,
} from '../../shared/mms/onboarding'

type Props = {
  initialStep?: number
  onDone?: () => void
  onCancel?: () => void
  mode?: 'add' | 'review' | 'edit'
  risk?: string[]
  comments?: string
  seed?: Partial<Merchant>
  /** The returned record being corrected (review mode). */
  returnedRow?: ReturnedRow
  /** Full form captured on an earlier request, used instead of the merchant record when available. */
  seedForm?: MerchantForm
}

export function MerchantWizard({ initialStep = 0, onDone, onCancel, mode = 'add', risk, comments, seed, returnedRow, seedForm }: Props) {
  const isEdit = mode === 'edit'
  const [init] = useState(() => initialState(mode, seed, seedForm))
  const [f, setF] = useState<MerchantForm>(init.form)
  const [productCode, setProductCode] = useState<ProductCode>(init.productCode)
  const pipe = useMemo(() => pipelineFor(f, productCode), [f, productCode])
  const steps = pipe.steps

  // useStepNavigation: track the step by its stepNo; if it disappears, reset to the first step.
  const [stepNo, setStepNo] = useState(() => steps[Math.min(steps.length - 1, Math.max(0, initialStep))].stepNo)
  const found = steps.findIndex((s) => s.stepNo === stepNo)
  useEffect(() => { if (found < 0) setStepNo(steps[0].stepNo) }, [found, steps])
  const index = Math.max(0, found)
  const step = steps[index]
  const isLast = index === steps.length - 1

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitErr, setSubmitErr] = useState('')
  const [parentOpen, setParentOpen] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<{ candidate: MerchantForm; code: ProductCode; lost: string[] } | null>(null)

  // Missing documents are not a risk while adding: the Documents step blocks submission until they are uploaded.
  // In edit mode they can go through, so flag them on the Documents step only.
  const liveRisk = useMemo(
    () => riskFor({ ...f, productCode }).filter((r) => !r.startsWith('Mandatory documents missing') || (mode === 'edit' && !!step.documents)),
    [f, productCode, mode, step],
  )

  const setField = (key: string, value: string) => {
    let next = writeValue(f, key, value)
    // A value fetched from this field (e.g. account title from the IBAN) is stale once the field changes.
    for (const a of pipe.fields) if (a.fetchFrom === key && readValue(next, a.key)) next = writeValue(next, a.key, '')
    setF(reconcile(next, productCode))
    setErrors((e) => ({ ...e, [key]: '' }))
  }

  // Simulated account-title fetch: runs locally after a short delay once the account number is valid. No API call.
  const fetched = pipe.fields.find((a) => a.fetchFrom)
  const source = fetched ? readValue(f, fetched.fetchFrom!).trim() : ''
  const target = fetched ? readValue(f, fetched.key) : ''
  const [fetching, setFetching] = useState(false)
  useEffect(() => {
    if (!fetched || !source || target || !isValidValue('ibanOrWallet', source, f)) return
    setFetching(true)
    const t = setTimeout(() => {
      setF((cur) => writeValue(cur, fetched.key, simulateAccountTitle(cur, MERCHANTS)))
      setFetching(false)
      setErrors((e) => ({ ...e, [fetched.key]: '' }))
    }, 600)
    return () => { clearTimeout(t); setFetching(false) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetched?.key, source, target])

  const applySchemes = (candidate: MerchantForm, code: ProductCode) => {
    const next = reconcile(candidate, code)
    setF(next)
    setProductCode(code)
    setErrors((e) => ({ ...e, schemes: '' }))
    // Keep the Maker on the step that holds the Scheme field, whichever step that is in the new configuration.
    const home = pipelineFor(next, code).steps.find((s) => s.fields.some((a) => a.type === 'schemes'))
    if (home) setStepNo(home.stepNo)
  }
  // Multi-select: a legacy acceptance is settled only by choosing a scheme of that kind, or by removing it explicitly.
  const changeSchemes = (next: string[], drop?: keyof LegacyPending) => {
    const p: LegacyPending = { ...(f.legacyPending ?? {}) }
    if (next.some(isCardScheme)) delete p.card
    if (next.includes('RAAST-QR')) delete p.qr
    if (drop) delete p[drop]
    const legacyPending = p.card || p.qr ? p : undefined
    const candidate: MerchantForm = { ...f, schemes: next, legacyPending }
    const code = resolveProductCode(next, legacyPending)
    const lost = staleValues(candidate, code, productCode)
    if (lost.length) setConfirm({ candidate, code, lost })
    else applySchemes(candidate, code)
  }

  const validateStep = (s: StepDef): Record<string, string> => {
    const e = validateFields(s.fields, f)
    if (s.fields.some((a) => a.type === 'schemes')) {
      if (f.legacyPending?.card) e.schemes = 'Select the card scheme(s) for this merchant, or remove card acceptance'
      else if (f.legacyPending?.qr) e.schemes = 'Select RAAST-QR, or remove QR acceptance'
      else if (!(f.schemes ?? []).length) e.schemes = 'Select at least one scheme'
    }
    if (s.documents && mode === 'add') {
      const miss = pipe.requiredDocs.filter((t) => !(f.docs ?? []).some((d) => d.type === t))
      if (miss.length) e.docs = `Upload the mandatory documents: ${miss.join(', ')}`
    }
    return e
  }
  const next = () => {
    const e = validateStep(step)
    setErrors(e)
    if (Object.keys(e).length) return
    setStepNo(steps[index + 1].stepNo)
  }
  const prev = () => { setErrors({}); setSubmitErr(''); setStepNo(steps[index - 1].stepNo) }

  const submit = () => {
    if (done) return
    // Every applicable step is validated again, so a step can never be skipped.
    for (const s of steps) {
      const e = validateStep(s)
      if (Object.keys(e).length) { setStepNo(s.stepNo); setErrors(e); return }
    }
    const final = finalizeForm(f, productCode)
    if (isEdit) {
      const res = submitMerchantUpdate(seed!.mid!, final)
      if (!res.ok) return setSubmitErr(res.message)
      return setDone(res.id!)
    }
    const ref = mode === 'review' && returnedRow ? resubmitMerchant(returnedRow, final) : submitMerchant(final)
    setDone(ref)
  }

  const title = mode === 'review' ? 'Review Returned Merchant' : isEdit ? 'Edit Merchant' : 'Add Merchant'

  if (done) {
    return (
      <>
        <PageHeader group="Merchant Management" title={title} />
        <Panel>
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <CheckCircle2 className="h-10 w-10 text-teal" strokeWidth={1.5} />
            <p className="text-[14px] font-medium text-ink">{mode === 'review' ? 'Merchant resubmitted' : isEdit ? 'Edit request submitted' : 'Merchant request submitted'}</p>
            <p className="max-w-md text-[12px] text-muted">Request <b className="text-ink">{done}</b> for <b className="text-ink">{f.dba || f.merchantName}</b> ({finalizeForm(f, productCode).scheme}) has been sent to the Checker&apos;s <b className="text-ink">{mode === 'review' ? 'Checker Returned' : 'Checker Pending'}</b> queue.{isEdit && ' The merchant record will change once the Checker approves.'}</p>
            <div className="mt-2 flex gap-2">
              {mode === 'add' && <Button variant="outline" onClick={() => { const s = initialState('add'); setF(s.form); setProductCode(s.productCode); setStepNo(1); setErrors({}); setDone(null) }}>Add Another</Button>}
              <Button onClick={onDone}>{mode === 'review' ? 'Back to Returned Merchants' : isEdit ? 'Back to View Merchants' : 'View Merchants'}</Button>
            </div>
          </div>
        </Panel>
      </>
    )
  }

  return (
    <>
      <PageHeader group="Merchant Management" title={title} actions={mode === 'add' ? <Button size="sm" variant="outline" onClick={()=>{const result=fillMerchantTestData(f);setF(result.form);setProductCode(result.code);setErrors({});setSubmitErr('')}}><WandSparkles className="h-3.5 w-3.5"/>Fill Test Data</Button> : undefined} />

      {mode === 'review' && risk && (
        <section className="mb-3 rounded-sm border border-danger/40 bg-danger-soft">
          <div className="flex items-center gap-2 border-b border-danger/20 px-4 py-2 text-[12px] font-medium text-danger"><AlertTriangle className="h-4 w-4" />Risk Summary</div>
          <ul className="list-disc space-y-1 px-8 py-2.5 text-[12px] text-[#9b2c2c]">
            {risk.map((r) => <li key={r}>{r}</li>)}
          </ul>
          {comments && <p className="border-t border-danger/20 px-4 py-2 text-[11.5px] text-[#9b2c2c]"><b>Checker comments:</b> {comments}</p>}
        </section>
      )}

      {mode !== 'review' && liveRisk.length > 0 && (
        <section className="mb-3 rounded-sm border border-amber/50 bg-[#fff7e8]" aria-live="polite">
          <div className="flex items-center gap-2 border-b border-amber/30 px-4 py-2 text-[12px] font-medium text-[#8a5a10]"><AlertTriangle className="h-4 w-4" />Risk Summary</div>
          <ul className="list-disc space-y-1 px-8 py-2.5 text-[12px] text-[#7a5212]">{liveRisk.map((r) => <li key={r}>{r}</li>)}</ul>
          <p className="border-t border-amber/30 px-4 py-1.5 text-[11px] text-[#7a5212]">Flagged items are shown to the Checker and need individual review.</p>
        </section>
      )}

      <Panel bodyClassName="p-0">
        <div className="border-b border-line px-4 py-4 sm:px-8">
          <Stepper steps={steps.map((s) => s.name)} current={index} onStep={(i) => i < index && (setErrors({}), setStepNo(steps[i].stepNo))} compact={steps.length > 6} />
        </div>

        <div className="grid grid-cols-1 gap-x-6 gap-y-3.5 px-4 py-5 sm:px-8 md:grid-cols-2">
          {step.fields.some((a) => a.type === 'schemes') && isEdit && <Field label="MID" className="md:col-span-2"><Input readOnly disabled value={seed?.mid ?? f.midValue} aria-readonly /></Field>}
          {step.fields.map((a) => a.type === 'schemes'
            ? <SchemeSelector key={a.key} label={a.label} placeholder={a.placeholder} value={f.schemes ?? []} onChange={(s) => changeSchemes(s)} onDropPending={(k) => changeSchemes(f.schemes ?? [], k)} pending={f.legacyPending} legacyScheme={f.legacyScheme} error={errors.schemes} />
            : <AttributeInput key={a.key} attr={a} form={f} onChange={setField} error={errors[a.key]} locked={isEdit && a.lockOnEdit} onLookup={() => setParentOpen(true)} busy={fetching && a.key === fetched?.key} />,
          )}
          {step.documents && (
            <div className="md:col-span-2">
              <DocumentsPanel docs={f.docs ?? []} types={pipe.docTypes} required={pipe.requiredDocs}
                onChange={(docs: MerchantDoc[]) => { setF({ ...f, docs }); setErrors((e) => ({ ...e, docs: '' })) }}
                error={errors.docs} title={mode === 'add' ? 'Documents (mandatory items marked *)' : 'Documents'} />
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-between gap-2 border-t border-line px-4 py-3 sm:px-8">
          <div>{onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}</div>
          <div className="flex gap-2">
            <Button variant="outline" disabled={index === 0} onClick={prev}>Previous</Button>
            {submitErr && <span role="alert" className="self-center text-[11px] text-danger">{submitErr}</span>}
            {!isLast ? <Button onClick={next}>Next</Button> : <Button variant="teal" onClick={submit}>{mode === 'review' ? 'Resubmit' : isEdit ? 'Submit for Approval' : 'Submit'}</Button>}
          </div>
        </div>
      </Panel>

      <ParentMerchantModal open={parentOpen} onClose={() => setParentOpen(false)} onPick={(m) => { setField('parent', `${m.mid} — ${m.dba}`); setParentOpen(false) }} />
      <Confirm open={!!confirm} title="Change acquiring schemes" confirmLabel="Change schemes" tone="danger"
        onCancel={() => setConfirm(null)}
        onConfirm={() => { if (confirm) applySchemes(confirm.candidate, confirm.code); setConfirm(null) }}
        message={confirm && (
          <>
            The new selection ({(confirm.candidate.schemes ?? []).join(', ') || 'none'}) no longer uses details already entered. These will be cleared:
            <span className="mt-2 block text-muted">{confirm.lost.join(', ')}</span>
          </>
        )} />
    </>
  )
}

function ParentMerchantModal({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (m: Merchant) => void }) {
  const [mid, setMid] = useState('')
  const [dba, setDba] = useState('')
  const [q, setQ] = useState({ mid: '', dba: '' })
  const rows = useMemo(() => MERCHANTS.filter((m) => m.mid.includes(q.mid) && m.dba.toLowerCase().includes(q.dba.toLowerCase())), [q])
  return (
    <Modal open={open} onClose={onClose} title="Select Parent Merchant" width="max-w-3xl">
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="MID"><Input value={mid} onChange={(e) => setMid(e.target.value)} placeholder="Search by MID" /></Field>
        <Field label="DBA"><Input value={dba} onChange={(e) => setDba(e.target.value)} placeholder="Search by DBA" /></Field>
        <Button onClick={() => setQ({ mid, dba })}><Search className="h-3.5 w-3.5" />Search</Button>
      </div>
      <DataTable
        rows={rows}
        rowKey={(r) => r.mid}
        pageSize={6}
        minWidth={560}
        columns={[
          { key: 'mid', label: 'MID' },
          { key: 'dba', label: 'DBA' },
          { key: 'city', label: 'City' },
          { key: 'pick', label: 'Action', render: (r) => <Button size="sm" variant="outline" onClick={() => onPick(r)}>Select</Button> },
        ]}
      />
    </Modal>
  )
}

/** Opening state: the stored form brought to the scheme-aware shape, and the product code it resolves to. */
function initialState(mode: 'add' | 'review' | 'edit', seed?: Partial<Merchant>, seedForm?: MerchantForm): { form: MerchantForm; productCode: ProductCode } {
  const raw: MerchantForm = {
    ...EMPTY, ...(seed ? fromMerchant(seed) : {}), ...(seedForm ?? {}),
    ...(mode === 'edit' && seed?.mid ? { midType: 'Manual', midValue: seed.mid, status: seed.status === 'Inactive' ? 'Inactive' : 'Active' } : {}),
  }
  const form = migrateForm(raw)
  const chosen = (form.schemes ?? []).length > 0 || !!form.legacyPending
  // A new merchant starts on the RAAST-QR attributes (the source's initial fetch) until schemes are picked.
  const productCode = chosen ? resolveProductCode(form.schemes ?? [], form.legacyPending) : INITIAL_PRODUCT_CODE
  return { form: reconcile(form, productCode), productCode }
}

const EMPTY: MerchantForm = {
  parent: '', scheme: '', merchantName: '', dba: '', nature: '', merchantType: '', ntnFlag: false, ntn: '', cnic: '', cnicExpiry: '', ntnExpiry: '',
  contact: '', email: '', signatory: '', limitType: '',
  payee: '', branch: '', iban: '', virtualIban: false, accountTitle: '',
  revenue: '', city: '', settlement: '', midType: 'System Generated', midValue: '', address: '', aliasType: '', legalEntity: '', status: 'Active',
  existingCustomer: false, cif: '', registrationNo: '', outlets: '1', perTxnLimit: '', dailyLimit: '', monthlyLimit: '', settlementAccount: 'Own BAHL Account',
  docs: [], schemes: [], attrs: {},
}

function fromMerchant(m: Partial<Merchant>): Partial<MerchantForm> {
  return {
    scheme: m.scheme ?? '', merchantName: m.name ?? '', dba: m.dba ?? '', nature: m.nature ?? '', merchantType: m.type ?? '', ntnFlag: !!m.ntn, ntn: m.ntn ?? '',
    cnic: m.cnic ?? '', cnicExpiry: '2024-12-31', contact: m.mobile ?? '', email: m.email ?? '', signatory: 'Ahmed Raza',
    payee: m.payee ?? m.name ?? '', limitType: m.limitType ?? 'Micro', branch: m.branch ?? '', iban: m.iban ?? '', accountTitle: (m.name ?? '').toUpperCase(),
    revenue: m.monthlyRevenue ?? '850000', city: m.city ?? '', settlement: 'T+1', address: `Shop 12, Main Boulevard, ${m.city ?? ''}`,
    // Legal entity is never inferred from Merchant Type: a record without one asks the Maker to choose.
    legalEntity: m.legalEntity ?? '', registrationNo: m.registrationNo ?? '', sicCode: m.sicCode ?? '', sicDescription: m.sicDescription ?? '',
    // Records made before scheme selection have no `schemes`: leave it out so the legacy string is migrated instead.
    ...(m.schemes ? { schemes: m.schemes, productCode: m.productCode, attrs: m.attrs, legacyPending: m.legacyPending } : { schemes: undefined }),
  }
}
