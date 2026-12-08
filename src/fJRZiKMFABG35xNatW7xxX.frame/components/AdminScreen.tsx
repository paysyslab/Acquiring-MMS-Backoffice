import React, { useMemo, useState } from 'react'
import { Eye, Pencil } from 'lucide-react'
import { Button, DataTable, Field, FilterPanel, IconAction, Input, Modal, Notice, PageHeader, Panel, ReadField, Select, Status, TextArea } from '../../shared/mms/ui'
import { DecisionFields } from '../../shared/mms/checker'
import { findTile } from '../../shared/mms/nav'
import { ENTITIES, createRecord, decideRecord, updateRecord, useAdminRecords, validate, type AdminRecord, type Data, type EntityKey } from '../../shared/mms/admin'

type View = 'add' | 'view' | 'returned' | 'checker'
type Props = { entity: EntityKey; view: View; onNavigate: (s: string) => void }

export function AdminScreen({ entity, view, onNavigate }: Props) {
  const def = ENTITIES[entity]
  const [records] = useAdminRecords(entity)
  const meta = findTile(`${entity}-${view}`)
  const title = meta?.tile.label ?? def.title
  const group = view === 'checker' ? 'Administration' : def.title
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [q, setQ] = useState({ text: '', status: '' })
  const [f, setF] = useState({ text: '', status: '' })
  const [detail, setDetail] = useState<AdminRecord | null>(null)
  const [edit, setEdit] = useState<AdminRecord | null>(null)
  const [review, setReview] = useState<AdminRecord | null>(null)
  const [decision, setDecision] = useState<'' | 'Approve' | 'Return' | 'Reject'>('')
  const [comment, setComment] = useState('')
  const [err, setErr] = useState('')

  const shown = (d: Data, k: string) => {
    const fd = def.fields.find((x) => x.key === k)
    const v = d[k] ?? ''
    if (fd?.type === 'multi') return v.split('|').filter(Boolean).join(', ') || '—'
    if (fd?.type === 'number' && v && Number(v) >= 1000) return Number(v).toLocaleString('en-PK')
    return v || '—'
  }
  const rows = useMemo(() => {
    const base = view === 'view' ? records.filter((r) => r.state !== 'Rejected' && !(r.reqOp === 'Add' && r.reqStatus))
      : view === 'returned' ? records.filter((r) => r.reqStatus === 'Returned' || r.reqStatus === 'Rejected')
        : records.filter((r) => r.reqStatus === 'Pending')
    return base.filter((r) => (!q.text || Object.values(r.data).join(' ').toLowerCase().includes(q.text.toLowerCase()) || r.id.toLowerCase().includes(q.text.toLowerCase())) && (!q.status || r.state === q.status))
  }, [records, view, q])
  const cols = def.columns.map((k) => ({ key: k, label: def.fields.find((x) => x.key === k)!.label, className: k === 'permissions' ? 'max-w-[260px] truncate' : undefined, render: (r: AdminRecord) => shown(view === 'checker' || view === 'returned' ? r.draft ?? r.data : r.data, k) }))
  const reqLabel = (r: AdminRecord) => (r.reqStatus === 'Pending' ? (r.reqOp === 'Update' ? 'Update Pending' : 'Pending Approval') : r.state)

  if (view === 'add') {
    return (
      <>
        <PageHeader group={group} title={title} />
        {notice && <div className="mb-3"><Notice tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Notice></div>}
        <Panel>
          <RecordForm entity={entity} submitLabel="Submit for Approval" onCancel={() => onNavigate(`${entity}-view`)}
            onSubmit={(d, c) => { const res = createRecord(entity, d, c); if (res.ok) setNotice({ tone: 'success', text: res.message }); return res }} />
        </Panel>
      </>
    )
  }

  return (
    <>
      <PageHeader group={group} title={title} />
      <div className="flex flex-col gap-3">
        <FilterPanel onSearch={() => setQ(f)} onReset={() => { setF({ text: '', status: '' }); setQ({ text: '', status: '' }) }}>
          <Field label="Search"><Input value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} placeholder={`ID or any ${def.singular.toLowerCase()} detail`} /></Field>
          {view === 'view' && <Field label="Status"><Select options={['Active', 'Inactive']} placeholder="All" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} /></Field>}
        </FilterPanel>
        {notice && <Notice tone={notice.tone} onClose={() => setNotice(null)}>{notice.text}</Notice>}
        <DataTable title={`${title} (${rows.length})`} rows={rows} rowKey={(r) => r.id} minWidth={Math.max(900, def.columns.length * 150 + 400)}
          emptyText={view === 'checker' ? 'No requests pending' : view === 'returned' ? 'No returned records' : 'No records found'}
          columns={[
            { key: 'id', label: 'ID', render: (r) => r.id },
            ...(view === 'checker' ? [{ key: 'op', label: 'Operation', render: (r: AdminRecord) => r.reqOp ?? '—' }] : []),
            ...cols,
            ...(view === 'view' ? [{ key: 'req', label: 'Request', render: (r: AdminRecord) => (r.reqStatus ? <Status value={r.reqStatus === 'Pending' ? 'Pending' : r.reqStatus} /> : '—') }] : []),
            ...(view === 'returned' ? [{ key: 'cc', label: 'Checker Comment', className: 'max-w-[240px] whitespace-normal text-[11px] text-danger', render: (r: AdminRecord) => r.checkerComment ?? '—' }, { key: 'rs', label: 'Status', render: (r: AdminRecord) => <Status value={r.reqStatus!} /> }] : []),
            ...(view === 'checker' ? [{ key: 'mc', label: 'Admin Comment', className: 'max-w-[220px] truncate', render: (r: AdminRecord) => r.makerComment || '—' }, { key: 'up', label: 'Submitted', render: (r: AdminRecord) => r.updatedOn }] : []),
            { key: 'a', label: 'Action', render: (r: AdminRecord) => {
              if (view === 'checker') return <Button size="sm" onClick={() => { setReview(r); setDecision(''); setComment(''); setErr('') }}>Review</Button>
              if (view === 'returned') return r.reqStatus === 'Rejected' ? <span className="text-[11px] text-muted">Closed</span> : <Button size="sm" variant="outline" onClick={() => setEdit(r)}><Pencil className="h-3 w-3" />Edit &amp; Resubmit</Button>
              const why = r.reqStatus === 'Pending' ? 'A request is awaiting Checker approval.' : r.reqStatus === 'Returned' ? 'A returned request is open — correct it from the returned list.' : ''
              return (
                <div className="flex items-center gap-1">
                  <IconAction title="View details" onClick={() => setDetail(r)}><Eye className="h-3.5 w-3.5" /></IconAction>
                  <span title={why || 'Update'}><Button size="sm" variant="outline" disabled={!!why} onClick={() => setEdit(r)}><Pencil className="h-3 w-3" />Update</Button></span>
                </div>
              )
            } },
          ]} />
      </div>

      <Modal open={!!detail} onClose={() => setDetail(null)} title={`${def.singular} — ${detail?.id ?? ''}`} width="max-w-2xl" footer={<Button variant="ghost" onClick={() => setDetail(null)}>Close</Button>}>
        {detail && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
              {def.fields.map((fd) => <div key={fd.key} className={fd.type === 'multi' ? 'col-span-2 sm:col-span-3' : ''}><ReadField label={fd.label} value={<span className="whitespace-normal">{shown(detail.data, fd.key)}</span>} /></div>)}
              <ReadField label="State" value={<Status value={reqLabel(detail)} />} /><ReadField label="Created" value={detail.createdOn} /><ReadField label="Updated" value={detail.updatedOn} />
            </div>
            <DataTable title="History" rows={detail.history.map((h, i) => ({ ...h, k: String(i) }))} rowKey={(r) => r.k} minWidth={520} pageSize={5} emptyText="No changes recorded"
              columns={[{ key: 'on', label: 'Date / Time' }, { key: 'action', label: 'Action' }, { key: 'by', label: 'By' }, { key: 'comment', label: 'Comment', className: 'max-w-[220px] truncate' }]} />
          </div>
        )}
      </Modal>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={`${view === 'returned' ? 'Edit & Resubmit' : 'Update'} ${def.singular} — ${edit?.id ?? ''}`} width="max-w-3xl">
        {edit && (
          <>
            {edit.checkerComment && edit.reqStatus === 'Returned' && <p className="mb-3 text-[11.5px] text-danger"><b>Checker comments:</b> {edit.checkerComment}</p>}
            <RecordForm entity={entity} selfId={edit.id} initial={edit.draft ?? edit.data} lockKeys={edit.reqOp === 'Add' && edit.reqStatus === 'Returned' ? [] : def.fields.filter((x) => x.lockOnEdit).map((x) => x.key)}
              submitLabel={view === 'returned' ? 'Resubmit' : 'Submit for Approval'} onCancel={() => setEdit(null)}
              onSubmit={(d, c) => { const res = updateRecord(entity, edit.id, d, c); if (res.ok) { setNotice({ tone: 'success', text: res.message }); setEdit(null) } return res }} />
            {view === 'view' && <p className="mt-2 text-[11px] text-muted">The record keeps its current values until the Checker approves the update.</p>}
          </>
        )}
      </Modal>

      <Modal open={!!review} onClose={() => setReview(null)} title={`Review ${def.singular} — ${review?.id ?? ''}`} width="max-w-2xl"
        footer={<><Button variant="ghost" onClick={() => setReview(null)}>Cancel</Button><Button onClick={() => {
          if (!decision) return setErr('Select a decision.')
          const res = decideRecord(entity, review!.id, decision, comment)
          if (!res.ok) return setErr(res.message)
          setNotice({ tone: 'success', text: res.message }); setReview(null)
        }}>Submit</Button></>}>
        {review && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <ReadField label="Operation" value={review.reqOp} /><ReadField label="Submitted" value={review.updatedOn} /><ReadField label="Admin comment" value={review.makerComment || '—'} />
            </div>
            <table className="w-full text-[12px]">
              <thead><tr className="border-b border-line text-left text-[11px] text-muted"><th className="py-1.5 font-normal">Field</th>{review.reqOp === 'Update' && <th className="py-1.5 font-normal">Current</th>}<th className="py-1.5 font-normal">{review.reqOp === 'Update' ? 'Requested' : 'Value'}</th></tr></thead>
              <tbody>
                {def.fields.map((fd) => {
                  const now = shown(review.data, fd.key); const next = shown(review.draft ?? review.data, fd.key)
                  const changed = review.reqOp === 'Update' && now !== next
                  return (
                    <tr key={fd.key} className="border-b border-line/70 align-top">
                      <td className="py-1.5 pr-3 text-muted">{fd.label}</td>
                      {review.reqOp === 'Update' && <td className={`py-1.5 pr-3 ${changed ? 'text-muted line-through' : ''}`}>{now}</td>}
                      <td className={`py-1.5 ${changed ? 'font-medium text-brand' : 'text-ink'}`}>{next}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <DecisionFields audience="Admin" name={`adm-${entity}`} options={['Approve', 'Return', 'Reject'] as ('Approve' | 'Return' | 'Reject')[]} approveValue="Approve" value={decision} onChange={(d) => { setDecision(d); setErr('') }} comment={comment} onComment={(c) => { setComment(c); setErr('') }} error={err} />
          </div>
        )}
      </Modal>
    </>
  )
}

/** Form generated from the entity's field definitions, with field-level validation. */
function RecordForm({ entity, initial, selfId, lockKeys = [], submitLabel, onSubmit, onCancel }: {
  entity: EntityKey; initial?: Data; selfId?: string; lockKeys?: string[]; submitLabel: string
  onSubmit: (d: Data, comment: string) => { ok: boolean; message: string }; onCancel: () => void
}) {
  const def = ENTITIES[entity]
  const blank = Object.fromEntries(def.fields.map((x) => [x.key, x.key === 'status' ? 'Active' : ''])) as Data
  const [d, setD] = useState<Data>(() => ({ ...blank, ...(initial ?? {}) }))
  const [comment, setComment] = useState('')
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [formErr, setFormErr] = useState('')
  const set = (k: string, v: string) => { setD({ ...d, [k]: v }); setErrs({ ...errs, [k]: '' }); setFormErr('') }
  const submit = () => {
    const e = validate(entity, d, selfId)
    if (Object.keys(e).length) { setErrs(e); setFormErr(e._form ?? 'Fix the highlighted fields.'); return }
    const res = onSubmit(d, comment)
    if (!res.ok) return setFormErr(res.message)
    if (!initial) { setD(blank); setComment('') }
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-x-6 gap-y-3.5 md:grid-cols-2">
        {def.fields.map((fd) => {
          const locked = lockKeys.includes(fd.key)
          if (fd.type === 'multi') {
            const val = (d[fd.key] ?? '').split('|').filter(Boolean)
            return (
              <Field key={fd.key} label={fd.label} required={fd.required} error={errs[fd.key]} className="md:col-span-2">
                <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 rounded-sm border border-line p-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {fd.options!.map((o) => (
                    <label key={o} className="flex cursor-pointer items-center gap-2 text-[12px]">
                      <input type="checkbox" className="accent-brand" checked={val.includes(o)} onChange={(e) => set(fd.key, (e.target.checked ? [...val, o] : val.filter((x) => x !== o)).join('|'))} />{o}
                    </label>
                  ))}
                </div>
              </Field>
            )
          }
          return (
            <Field key={fd.key} label={fd.label} required={fd.required} error={errs[fd.key]}>
              {fd.type === 'select'
                ? <Select options={fd.options!} value={d[fd.key]} disabled={locked} onChange={(e) => set(fd.key, e.target.value)} invalid={!!errs[fd.key]} />
                : <Input type={fd.type === 'number' ? 'number' : fd.type === 'date' ? 'date' : 'text'} value={d[fd.key]} disabled={locked} readOnly={locked} onChange={(e) => set(fd.key, e.target.value)} invalid={!!errs[fd.key]} />}
            </Field>
          )
        })}
        <Field label="Comment" className="md:col-span-2"><TextArea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Optional note for the Checker" /></Field>
      </div>
      {formErr && <p role="alert" className="text-[11px] text-danger">{formErr}</p>}
      <div className="flex justify-end gap-2 border-t border-line pt-3">
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button variant="teal" onClick={submit}>{submitLabel}</Button>
      </div>
    </div>
  )
}
