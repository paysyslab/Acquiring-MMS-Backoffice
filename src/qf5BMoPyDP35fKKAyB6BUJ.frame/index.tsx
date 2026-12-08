import React, { useMemo, useState } from 'react'
import { Eye } from 'lucide-react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { usePersistent } from '../shared/mms/store'
import { Button, DataTable, Field, FilterPanel, IconAction, Input, Modal, Notice, PageHeader, Panel, ReadField, Select, Status, YesNo, type Column } from '../shared/mms/ui'
import { REPS, type Rep } from '../shared/mms/data2'
import { CITIES } from '../shared/mms/data'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function SalesRepresentative(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, 'sales-rep', props.onNavigate)
  const [reps] = usePersistent<Rep[]>('reps', REPS)
  const [pending, setPending] = usePersistent<Rep[]>('reps-pending', [])
  const [editing, setEditing] = useState<Rep | null>(null)
  const [notice, setNotice] = useState('')
  const go = (s: string) => { setEditing(null); setNotice(''); nav(s) }

  const submit = (r: Rep) => {
    setPending([{ ...r, id: `P${Date.now()}`, date: todayLabel(), approval: 'Pending' }, ...pending])
    setNotice(`${r.operation === 'Add' ? 'Representative' : 'Update for'} ${r.name} submitted for approval. See Representative Pending.`)
    setEditing(null)
  }

  return (
    <Shell screen={screen} onNavigate={go} onLogout={props.onLogout}>
      {screen === 'add-representative' && (
        <>
          <PageHeader group="Sales Representative" title="Representative" />
          {notice && <div className="mb-3"><Notice onClose={() => setNotice('')}>{notice}</Notice></div>}
          <RepForm key="add" taken={[...reps, ...pending].map((r) => r.empId)} onSubmit={submit} />
        </>
      )}

      {screen === 'representative-pending' && (
        <RepList title="Representative Pending" rows={pending} pendingView emptyText="No records found" />
      )}

      {screen === 'view-representative' && (editing ? (
        <>
          <PageHeader group="Sales Representative" title="Representative" />
          <RepForm
            key={editing.empId}
            initial={editing}
            taken={[]}
            blocked={pending.some((p) => p.empId === editing.empId) ? 'An update for this representative is already pending approval.' : ''}
            onCancel={() => setEditing(null)}
            onSubmit={submit}
          />
        </>
      ) : (
        <>
          {notice && <div className="mb-3"><Notice onClose={() => setNotice('')}>{notice}</Notice></div>}
          <RepList title="View Representative" rows={reps} onUpdate={setEditing} emptyText="No records found" />
        </>
      ))}
    </Shell>
  )
}

export const args = {
  screen: 'add-representative',
}

export const argTypes = {
  screen: { control: 'radio', options: ['add-representative', 'representative-pending', 'view-representative'] },
}

/* ---------- Form ---------- */

function RepForm({ initial, taken, blocked, onSubmit, onCancel }: { initial?: Rep; taken: string[]; blocked?: string; onSubmit: (r: Rep) => void; onCancel?: () => void }) {
  const isUpdate = !!initial
  const [f, setF] = useState(() => initial ? { name: initial.name, empId: initial.empId, contact: initial.contact, email: initial.email, joining: initial.joining, city: initial.city, status: initial.status, active: initial.active } : EMPTY)
  const [e, setE] = useState<Record<string, string>>({})
  const set = (k: keyof typeof EMPTY) => (ev: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setF({ ...f, [k]: ev.target.value }); setE({ ...e, [k]: '' }) }

  const submit = () => {
    const x: Record<string, string> = {}
    if (!f.name.trim()) x.name = 'Sales Person Name is required'
    if (!f.empId.trim()) x.empId = 'Employee ID is required'
    else if (!isUpdate && taken.includes(f.empId.trim().toUpperCase())) x.empId = 'Employee ID already exists'
    if (!/^03\d{2}-?\d{7}$/.test(f.contact.trim())) x.contact = 'Enter a valid mobile number, e.g. 0321-1234567'
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) x.email = 'Enter a valid email address'
    if (!f.joining) x.joining = 'Joining Date is required'
    else if (f.joining > new Date().toISOString().slice(0, 10)) x.joining = 'Joining Date cannot be in the future'
    if (!f.city) x.city = 'Select a city'
    if (!f.status) x.status = 'Select a status'
    setE(x)
    if (Object.keys(x).length || blocked) return
    onSubmit({ id: '', date: '', name: f.name.trim(), empId: f.empId.trim().toUpperCase(), contact: f.contact.trim(), email: f.email.trim(), joining: f.joining, city: f.city, status: f.status, active: f.active, operation: isUpdate ? 'Update' : 'Add', approval: 'Pending' })
  }

  return (
    <Panel>
      {blocked && <div className="mb-4"><Notice tone="error">{blocked}</Notice></div>}
      <div className="grid grid-cols-1 gap-x-6 gap-y-3.5 md:grid-cols-2">
        <Field label="Sales Person Name" required error={e.name}><Input value={f.name} invalid={!!e.name} onChange={set('name')} /></Field>
        <Field label="Employee ID" required error={e.empId}><Input value={f.empId} invalid={!!e.empId} onChange={set('empId')} readOnly={isUpdate} disabled={isUpdate} placeholder="e.g. BAHL-10001" /></Field>
        <Field label="Contact Number" required error={e.contact}><Input value={f.contact} invalid={!!e.contact} onChange={set('contact')} placeholder="03XX-XXXXXXX" /></Field>
        <Field label="Email Address" required error={e.email}><Input value={f.email} invalid={!!e.email} onChange={set('email')} placeholder="name@example.pk" /></Field>
        <Field label="Joining Date" required error={e.joining}><Input type="date" value={f.joining} invalid={!!e.joining} onChange={set('joining')} /></Field>
        <Field label="City" required error={e.city}><Select options={CITIES} value={f.city} invalid={!!e.city} onChange={set('city')} /></Field>
        <Field label="Status" required error={e.status}><Select options={['Active', 'Inactive']} value={f.status} invalid={!!e.status} onChange={set('status')} /></Field>
        {isUpdate && <Field label="Active"><YesNo name="rep-active" value={f.active} onChange={(v) => setF({ ...f, active: v })} /></Field>}
      </div>
      <div className="mt-5 flex justify-end gap-2 border-t border-line pt-3">
        {onCancel && <Button variant="ghost" onClick={onCancel}>Cancel</Button>}
        <Button onClick={submit}>Submit</Button>
      </div>
    </Panel>
  )
}

/* ---------- Lists ---------- */

function RepList({ title, rows, pendingView, onUpdate, emptyText }: { title: string; rows: Rep[]; pendingView?: boolean; onUpdate?: (r: Rep) => void; emptyText: string }) {
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [view, setView] = useState<Rep | null>(null)
  const list = useMemo(() => rows.filter((r) => r.name.toLowerCase().includes(q.name.toLowerCase()) && r.contact.replace('-', '').includes(q.mobile.replace('-', '')) && r.empId.includes(q.empId.toUpperCase())), [rows, q])
  const cols: Column<Rep>[] = [
    { key: 'date', label: 'Date' },
    { key: 'name', label: 'Sales Person Name' },
    { key: 'empId', label: 'Employee ID' },
    { key: 'joining', label: 'Joining Date' },
    { key: 'contact', label: 'Sale Person Contact' },
    { key: 'city', label: 'City' },
    ...(pendingView ? [{ key: 'operation', label: 'Operation' } as Column<Rep>] : []),
    { key: 'status', label: 'Status', render: (r) => <Status value={pendingView ? r.approval : r.status} /> },

    {
      key: 'a', label: 'Action', render: (r) => pendingView
        ? <IconAction title="View" onClick={() => setView(r)}><Eye className="h-3.5 w-3.5" /></IconAction>
        : <Button size="sm" variant="outline" onClick={() => onUpdate?.(r)}>Update</Button>,
    },
  ]
  return (
    <>
      <PageHeader group="Sales Representative" title={title} />
      <div className="flex flex-col gap-3">
        <FilterPanel title="Filter" defaultOpen={false} onSearch={() => setQ(f)} onReset={() => { setF(BLANK); setQ(BLANK) }}>
          <Field label="Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Mobile Number"><Input value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} /></Field>
          <Field label="Employee ID"><Input value={f.empId} onChange={(e) => setF({ ...f, empId: e.target.value })} /></Field>
        </FilterPanel>
        <DataTable title={title} rows={list} rowKey={(r) => r.id} minWidth={1150} columns={cols} emptyText={emptyText} />
      </div>
      <Modal open={!!view} onClose={() => setView(null)} title="Representative Details" footer={<Button variant="ghost" onClick={() => setView(null)}>Close</Button>}>
        {view && (
          <div className="grid grid-cols-2 gap-x-6 gap-y-3">
            <ReadField label="Sales Person Name" value={view.name} /><ReadField label="Employee ID" value={view.empId} />
            <ReadField label="Contact Number" value={view.contact} /><ReadField label="Email Address" value={view.email} />
            <ReadField label="Joining Date" value={view.joining} /><ReadField label="City" value={view.city} />
            <ReadField label="Status" value={view.status} /><ReadField label="Operation" value={view.operation} />{view.comment&&<ReadField label="Checker Comment" value={view.comment}/>}
          </div>
        )}
      </Modal>
    </>
  )
}

const EMPTY = { name: '', empId: '', contact: '', email: '', joining: '', city: '', status: '', active: true }
const BLANK = { name: '', mobile: '', empId: '' }
function todayLabel() {
  const d = new Date()
  return `${String(d.getDate()).padStart(2, '0')}-${d.toLocaleString('en', { month: 'short' })}-${d.getFullYear()}`
}
