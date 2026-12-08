import React, { useMemo, useState } from 'react'
import { Store, Pencil, Download, KeyRound, RefreshCw, Ban, Unlink, Link2 } from 'lucide-react'
import { Button, DataTable, Field, FilterPanel, Input, Modal, Notice, PageHeader, ReadField, Status, IconAction, downloadCsv } from '../../shared/mms/ui'
import { MerchantAccess } from './MerchantAccess'
import { MERCHANTS, TERMINALS, inRange, type Merchant } from '../../shared/mms/data'
import { usePersistent } from '../../shared/mms/store'
import { useMerchantRequests, useReturnedMerchants, usePortalStates, portalOf, type PortalAction, type ReturnedRow } from '../../shared/mms/workflow'
import { MerchantWizard } from './MerchantWizard'
import { acquirersLabel, natureLabel } from '../../shared/mms/onboarding'

const BLANK = { mid: '', dba: '', sic: '', cnic: '', iban: '', branch: '', ntn: '', email: '', mobile: '', from: '', to: '' }

export function ViewMerchants() {
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [detail, setDetail] = useState<Merchant | null>(null)
  const [termFor, setTermFor] = useState<Merchant | null>(null)
  const [notice, setNotice] = useState('')
  const [merchants] = usePersistent<Merchant[]>('merchants', MERCHANTS)
  const [reqs] = useMerchantRequests()
  const [returned] = useReturnedMerchants()
  const [editing, setEditing] = useState<Merchant | null>(null)
  const [reviewing, setReviewing] = useState<ReturnedRow | null>(null)
  const [access, setAccess] = useState<Merchant | null>(null)
  const [initialAction, setInitialAction] = useState<PortalAction | undefined>()
  const [portalMap] = usePortalStates()
  const openAccess = (m: Merchant, action: PortalAction) => { setInitialAction(action); setAccess(m) }

  /** Why a merchant cannot be edited right now, or '' when it can. */
  const editBlock = (m: Merchant) => {
    if (m.status !== 'Active' && m.status !== 'Inactive') return `Only Active or Inactive merchants can be edited (status: ${m.status}).`
    if (reqs.some((r) => r.mid === m.mid && r.source === 'portal' && r.status === 'Pending')) return 'An edit request is awaiting Checker approval.'
    if (returned.some((r) => r.mid === m.mid && r.status === 'Returned')) return 'A returned request is open — correct it from Returned Merchants.'
    return ''
  }

  const rows = useMemo(() => merchants.filter((m) =>
    m.mid.includes(q.mid) && m.dba.toLowerCase().includes(q.dba.toLowerCase()) && natureLabel(m).toLowerCase().includes(q.sic.trim().toLowerCase()) && m.cnic.includes(q.cnic) && m.iban.includes(q.iban.toUpperCase()) &&
    m.branch.includes(q.branch) && m.ntn.includes(q.ntn) && m.email.includes(q.email.toLowerCase()) && m.mobile.includes(q.mobile) && (m.created === 'Today' ? !q.from && !q.to : inRange(m.created, q.from, q.to))), [q, merchants])

  const counts = useMemo(() => ({
    Active: rows.filter((r) => r.status === 'Active').length,
    Inactive: rows.filter((r) => r.status === 'Inactive').length,
    Blocked: rows.filter((r) => r.status === 'Blocked').length,
  }), [rows])

  const field = (k: keyof typeof BLANK, label: string, type = 'text') => (
    <Field label={label}><Input type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
  )

  if (reviewing) {
    return <MerchantWizard key={`review-${reviewing.mid}`} mode="review" seed={reviewing} returnedRow={reviewing}
      seedForm={reviewing.reqId ? reqs.find(r=>r.id===reviewing.reqId)?.form : undefined}
      risk={reviewing.risk} comments={reviewing.comments} onCancel={()=>setReviewing(null)}
      onDone={()=>{setNotice(`${reviewing.dba} resubmitted to Checker Returned.`);setReviewing(null)}} />
  }

  if (editing) {
    return (
      <MerchantWizard key={`edit-${editing.mid}`} mode="edit" seed={editing}
        onCancel={() => setEditing(null)}
        onDone={() => { setNotice(`Edit request for ${editing.dba} sent to the Checker. The record updates once approved.`); setEditing(null) }} />
    )
  }

  return (
    <>
      <PageHeader group="Merchant Management" title="View Merchants" />
      <div className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-[1fr_230px]">
        <FilterPanel onSearch={() => setQ(f)} onReset={() => { setF(BLANK); setQ(BLANK) }}>
          {field('mid', 'MID')}
          {field('dba', 'DBA')}
          {field('sic', 'Nature Of Business / SIC')}
          {field('cnic', 'CNIC')}
          {field('iban', 'IBAN')}
          {field('branch', 'Branch Code')}
          {field('ntn', 'NTN')}
          {field('email', 'Email')}
          {field('mobile', 'Mobile')}
          {field('from', 'From Date', 'date')}
          {field('to', 'To Date', 'date')}
        </FilterPanel>
        <StatusPie counts={counts} />
      </div>

      {notice && <div className="mb-3"><Notice onClose={() => setNotice('')}>{notice}</Notice></div>}

      <DataTable
        title={`Merchants (${rows.length})`}
        actions={<Button variant="outline" disabled={!rows.length} onClick={() => { const ok = downloadCsv('merchants_export.csv', ['Created On', 'Acquirers', 'Merchant', 'Doing Business As', 'Nature Of Business (SIC)', 'MID', 'CNIC/NTN', 'Contact Number', 'City', 'Payee', 'Payee Address', 'Email', 'Branch Code', 'Bank BIC', 'IBAN', 'Monthly Revenue', 'Terminals', 'Status', 'Portal Access'], rows.map((m) => { const p = portalOf(portalMap,m.mid); return [m.created, acquirersLabel(m), m.name, m.dba, natureLabel(m), m.mid, m.cnic || m.ntn, m.mobile, m.city, m.payee ?? '', m.payeeAddress ?? '', m.email, m.branch, m.iban.slice(4,8), m.iban, m.monthlyRevenue ?? '', String(m.terminals), m.status, p.portal === 'Disabled' ? 'Disabled' : p.locked ? 'Locked' : 'Granted'] })); setNotice(ok ? `${rows.length} merchant record(s) exported (filtered list).` : 'Export could not be downloaded.') }}><Download className="h-3.5 w-3.5" />Export</Button>}
        rows={rows}
        rowKey={(r) => r.mid}
        minWidth={2850}
        columns={[
          { key: 'created', label: 'Created On' },
          { key: 'scheme', label: 'Acquirers', render: (r) => <span className="rounded border border-brand/20 bg-brand-soft px-2 py-1 text-brand whitespace-nowrap">{acquirersLabel(r)}</span> },
          { key: 'name', label: 'Merchant', render: (r) => <button className="text-left hover:underline" onClick={() => setDetail(r)}>{r.name}</button> },
          { key: 'dba', label: 'Doing Business As' },
          { key: 'sic', label: 'Nature Of Business (SIC)', render: (r) => r.sicCode ? <span><span className="font-mono">{r.sicCode}</span> – {r.sicDescription}</span> : <span className="text-muted">{r.nature} (no SIC code)</span> },
          { key: 'mid', label: 'MID' },
          { key: 'cnic', label: 'CNIC/NTN', render: (r) => r.cnic || r.ntn || '—' },
          { key: 'mobile', label: 'Contact Number' },
          { key: 'city', label: 'City' },
          { key: 'payee', label: 'Payee', render: (r) => r.payee ?? '—' },
          { key: 'payeeAddress', label: 'Payee Address', render: (r) => r.payeeAddress ?? '—' },
          { key: 'email', label: 'Email' },
          { key: 'branch', label: 'Branch Code' },
          { key: 'bic', label: 'Bank BIC', render: (r) => r.iban.slice(4,8) || '—' },
          { key: 'iban', label: 'IBAN' },
          { key: 'monthlyRevenue', label: 'Monthly Revenue', render: (r) => r.monthlyRevenue ? Number(r.monthlyRevenue).toLocaleString('en-PK') : '—' },
          { key: 'terminals', label: 'Terminals', render: (r) => <Button size="sm" onClick={() => setTermFor(r)}>View Terminals</Button> },
          { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> },
          { key: 'portal', label: 'Portal Access', render: (r) => { const p = portalOf(portalMap,r.mid); return <button className="rounded border border-line px-2 py-1 text-xs" onClick={() => { setInitialAction(undefined); setAccess(r) }}>{p.portal === 'Disabled' ? 'Disabled' : p.locked ? 'Locked' : 'Granted'}</button> } },
          {
            key: 'actions', label: 'Action', render: (r) => {
              const why = editBlock(r)
              const p = portalOf(portalMap,r.mid)
              return <div className="flex flex-col items-start gap-1.5 whitespace-nowrap">
                <span title={why || 'Update merchant'}><Button size="sm" disabled={!!why} onClick={() => setEditing(r)} aria-label={`Edit merchant ${r.dba}`}><RefreshCw className="h-3 w-3" />Update</Button></span>
                {why.startsWith('An edit') && <span className="text-[10.5px] text-amber">Edit pending</span>}
                <Button size="sm" variant="outline" onClick={()=>{const rr=returned.find(x=>x.mid===r.mid&&x.status==='Returned');if(rr)setReviewing(rr);else setDetail(r)}}><RefreshCw className="h-3 w-3"/>Review</Button>
                <Button size="sm" variant="teal" disabled={p.portal === 'Disabled'} onClick={() => openAccess(r,'Reset 2FA')}><RefreshCw className="h-3 w-3" />Reset 2FA</Button>
                <Button size="sm" variant={p.locked ? 'outline' : 'danger'} onClick={() => openAccess(r,p.locked ? 'Unlock' : 'Lock')}><Ban className="h-3 w-3" />{p.locked ? 'Unlock Merchant Portal' : 'Lock Merchant Portal'}</Button>
                <Button size="sm" variant={p.linked ? 'danger' : 'outline'} onClick={() => openAccess(r,p.linked ? 'Delink' : 'Relink')}>{p.linked ? <Unlink className="h-3 w-3" /> : <Link2 className="h-3 w-3" />}{p.linked ? 'Delink' : 'Relink'}</Button>
              </div>
            },
          },
        ]}
      />

      <Modal open={!!detail} onClose={() => setDetail(null)} title={`Merchant Details — ${detail?.mid ?? ''}`} width="max-w-3xl" footer={<Button variant="ghost" onClick={() => setDetail(null)}>Close</Button>}>
        {detail && (
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-3">
            <ReadField label="MID" value={detail.mid} />
            <ReadField label="DBA" value={detail.dba} />
            <ReadField label="Merchant Name" value={detail.name} />
            <ReadField label="Acquiring Schemes" value={acquirersLabel(detail)} />
            <ReadField label="Product Code" value={detail.productCode ?? 'Not recorded'} />
            <ReadField label="Nature Of Business (SIC)" value={natureLabel(detail)} />
            <ReadField label="Merchant Type" value={detail.type} />
            <ReadField label="CNIC" value={detail.cnic} />
            <ReadField label="NTN" value={detail.ntn} />
            <ReadField label="IBAN" value={detail.iban} />
            <ReadField label="Branch Code" value={detail.branch} />
            <ReadField label="City" value={detail.city} />
            <ReadField label="Mobile" value={detail.mobile} />
            <ReadField label="Email" value={detail.email} />
            <ReadField label="Terminals" value={detail.terminals} />
            <ReadField label="Status" value={<Status value={detail.status} />} />
          </div>
        )}
      </Modal>

      {access && <MerchantAccess key={access.mid + (initialAction ?? '')} merchant={access} initialAction={initialAction} onClose={() => setAccess(null)} />}
      <SelectTerminals merchant={termFor} onClose={() => setTermFor(null)} onConfirm={(n) => { setNotice(`${n} terminal(s) selected for ${termFor?.dba}.`); setTermFor(null) }} />
    </>
  )
}

function SelectTerminals({ merchant, onClose, onConfirm }: { merchant: Merchant | null; onClose: () => void; onConfirm: (n: number) => void }) {
  const [sel, setSel] = useState<string[]>([])
  const rows = merchant ? TERMINALS.filter((t) => t.mid === merchant.mid) : []
  return (
    <Modal
      open={!!merchant}
      onClose={() => { setSel([]); onClose() }}
      title="Select Terminals"
      width="max-w-3xl"
      footer={<><Button variant="ghost" onClick={() => { setSel([]); onClose() }}>Cancel</Button><Button disabled={!sel.length} onClick={() => { onConfirm(sel.length); setSel([]) }}>Confirm</Button></>}
    >
      <p className="mb-3 text-[12px] text-muted">{merchant?.mid} · {merchant?.dba}</p>
      <DataTable rows={rows} rowKey={(r) => r.tid} selectable selected={sel} onSelectedChange={setSel} minWidth={560} pageSize={6}
        columns={[{ key: 'tid', label: 'TID' }, { key: 'serial', label: 'Serial No.' }, { key: 'model', label: 'Model' }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]}
      />
    </Modal>
  )
}

function StatusPie({ counts }: { counts: Record<string, number> }) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1
  const colors: Record<string, string> = { Active: '#0f9d8f', Inactive: '#9aa4b1', Blocked: '#d23f3f' }
  let offset = 0
  const C = 2 * Math.PI * 15.9155
  return (
    <section className="flex items-center gap-4 rounded-sm border border-line bg-white p-4 lg:flex-col lg:items-start">
      <div className="text-[12px] font-medium text-ink">Merchant Status</div>
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 42 42" className="h-[84px] w-[84px] -rotate-90">
          {Object.entries(counts).map(([k, v]) => {
            const len = (v / total) * C
            const el = <circle key={k} cx="21" cy="21" r="15.9155" fill="none" stroke={colors[k]} strokeWidth="10" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} />
            offset += len
            return el
          })}
        </svg>
        <ul className="space-y-1 text-[11px]">
          {Object.entries(counts).map(([k, v]) => (
            <li key={k} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: colors[k] }} />{k}<span className="ml-1 font-medium text-ink">{v}</span></li>
          ))}
        </ul>
      </div>
    </section>
  )
}
