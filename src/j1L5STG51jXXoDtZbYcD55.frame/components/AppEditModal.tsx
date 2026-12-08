import React, { useEffect, useState } from 'react'
import { Button, Field, Input, Modal, ReadField, Select, TextArea } from '../../shared/mms/ui'
import { CITIES, NATURE } from '../../shared/mms/data'
import { DocumentsPanel } from '../../shared/mms/documents'
import { updateAppForm, forwardApp, resubmitApp, type MerchantForm, type MerchantRequest } from '../../shared/mms/workflow'

type Props = { req: MerchantRequest | null; returned: boolean; onClose: () => void; onResult: (tone: 'success' | 'error', text: string) => void }

/** Edit an app merchant application while it is with the Maker (Maker Pending or Returned). */
export function AppEditModal({ req, returned, onClose, onResult }: Props) {
  const [f, setF] = useState<MerchantForm | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [note, setNote] = useState('')
  useEffect(() => { setF(req ? { ...req.form } : null); setErrors({}); setNote('') }, [req])

  const set = (k: keyof MerchantForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => { setF({ ...f!, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }) }
  const validate = () => {
    const e: Record<string, string> = {}
    REQUIRED.forEach(([k]) => { if (!String(f![k] ?? '').trim()) e[k] = 'This field is required' })
    if (f!.email && !/^\S+@\S+\.\S+$/.test(f!.email)) e.email = 'Enter a valid email'
    if (f!.iban && !/^PK\d{2}[A-Z]{4}\d{16}$/.test(f!.iban.replace(/\s/g, '').toUpperCase())) e.iban = 'IBAN must be 24 characters, e.g. PK00BAHL0000000000000000'
    if (f!.cnic && !/^\d{5}-\d{7}-\d$/.test(f!.cnic)) e.cnic = 'CNIC format 00000-0000000-0'
    setErrors(e)
    return Object.keys(e).length === 0
  }
  const save = (andSend: boolean) => {
    if (!validate()) return
    const clean = { ...f!, iban: f!.iban.replace(/\s/g, '').toUpperCase() }
    const res = updateAppForm(req!.id, clean)
    if (!res.ok || !andSend) return onResult(res.ok ? 'success' : 'error', res.message)
    const sent = returned ? resubmitApp(req!.id, note || 'Details corrected and resubmitted') : forwardApp(req!.id, note || 'Details verified and updated by maker')
    onResult(sent.ok ? 'success' : 'error', sent.ok ? `${req!.appRef} saved and ${returned ? 'resubmitted to the Checker' : 'submitted to the Checker'}.` : sent.message)
  }

  return (
    <Modal open={!!req && !!f} onClose={onClose} title={`Edit Merchant — ${req?.appRef ?? ''}`} width="max-w-3xl"
      footer={<>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="outline" onClick={() => save(false)}>Save</Button>
        <Button variant="teal" onClick={() => save(true)}>{returned ? 'Save & Resubmit' : 'Save & Submit to Checker'}</Button>
      </>}>
      {req && f && (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 rounded-sm border border-line bg-[#fafbf9] p-3 sm:grid-cols-4">
            <ReadField label="Application Ref." value={req.appRef} />
            <ReadField label="MID" value={req.mid} />
            <ReadField label="Channel" value={req.channel} />
            <ReadField label="Submitted On" value={req.date} />
          </div>
          {req.checkerComment && req.status === 'Returned' && <p className="mb-3 text-[11.5px] text-danger"><b>Checker comments:</b> {req.checkerComment}</p>}
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            <Field label="Merchant Name" required error={errors.merchantName}><Input value={f.merchantName} onChange={set('merchantName')} invalid={!!errors.merchantName} /></Field>
            <Field label="DBA (Doing Business As)" required error={errors.dba}><Input value={f.dba} onChange={set('dba')} invalid={!!errors.dba} /></Field>
            <Field label="CNIC" required error={errors.cnic}><Input value={f.cnic} onChange={set('cnic')} invalid={!!errors.cnic} placeholder="00000-0000000-0" /></Field>
            <Field label="Contact Number" required error={errors.contact}><Input value={f.contact} onChange={set('contact')} invalid={!!errors.contact} /></Field>
            <Field label="Email" required error={errors.email}><Input value={f.email} onChange={set('email')} invalid={!!errors.email} /></Field>
            <Field label="Nature of Business" required error={errors.nature}><Select options={NATURE} value={f.nature} onChange={set('nature')} invalid={!!errors.nature} /></Field>
            <Field label="Bank Account / IBAN" required error={errors.iban}><Input value={f.iban} onChange={set('iban')} invalid={!!errors.iban} /></Field>
            <Field label="Branch Code" required error={errors.branch}><Input value={f.branch} onChange={set('branch')} invalid={!!errors.branch} /></Field>
            <Field label="City" required error={errors.city}><Select options={CITIES} value={f.city} onChange={set('city')} invalid={!!errors.city} /></Field>
            <Field label="Business Address" required error={errors.address}><Input value={f.address} onChange={set('address')} invalid={!!errors.address} /></Field>
            <div className="sm:col-span-2"><DocumentsPanel docs={f.docs ?? []} onChange={(docs) => setF({ ...f, docs })} /></div>
            <Field label="Maker comment" className="sm:col-span-2"><TextArea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note for the Checker" /></Field>
          </div>
        </>
      )}
    </Modal>
  )
}

const REQUIRED: [keyof MerchantForm][] = [['merchantName'], ['dba'], ['cnic'], ['contact'], ['email'], ['nature'], ['iban'], ['branch'], ['city'], ['address']]
