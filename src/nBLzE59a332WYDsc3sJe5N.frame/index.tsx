import React, { useMemo, useState } from 'react'
import { Eye, Search, RotateCcw, Send } from 'lucide-react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { usePersistent } from '../shared/mms/store'
import { submitClearing, useClearingBatches, returnedClearingRows } from '../shared/mms/workflow'
import { Button, Confirm, DataTable, Field, IconAction, Input, Modal, Notice, PageHeader, Panel, ReadField } from '../shared/mms/ui'
import { CLEARING_TXNS, RETURNED_CLEARINGS, type ReturnedClearing } from '../shared/mms/data2'
import { fmtPKR, inRange } from '../shared/mms/data'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function ManualClearing(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, 'clearing', props.onNavigate)
  const [cleared] = usePersistent<string[]>('cleared-rrns', [])
  const [batches] = useClearingBatches()
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState<typeof BLANK | null>(null)
  const [dateErr, setDateErr] = useState('')
  const [sel, setSel] = useState<string[]>([])
  const [confirm, setConfirm] = useState(false)
  const [notice, setNotice] = useState('')
  const [view, setView] = useState<ReturnedClearing | null>(null)

  const rows = useMemo(() => (q ? CLEARING_TXNS.filter((t) => !cleared.includes(t.rrn) && !batches.some(b=>b.status==='Pending'&&b.rrns.includes(t.rrn)) && t.stan.includes(q.stan) && t.rrn.includes(q.rrn) && t.mid.includes(q.mid) && t.tid.includes(q.tid.toUpperCase()) && inRange(t.date, q.from, q.to)) : []), [q, cleared,batches])
  const search = () => {
    if (f.from && f.to && f.to < f.from) return setDateErr('To date must be on or after From date')
    setDateErr(''); setSel([]); setQ(f)
  }
  const inp = (k: keyof typeof BLANK, label: string, type = 'text') => <Field label={label} error={k === 'to' ? dateErr : undefined}><Input type={type} value={f[k]} invalid={k === 'to' && !!dateErr} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>

  return (
    <Shell screen={screen} onNavigate={(s) => { setNotice(''); nav(s) }} onLogout={props.onLogout}>
      {screen === 'initiate-clearing' && (
        <>
          <PageHeader group="Manual Clearing" title="Initiate Clearing" />
          <div className="flex flex-col gap-3">
            <Panel>
              <div className="grid grid-cols-1 gap-x-6 gap-y-3 md:grid-cols-2">
                {inp('from', 'From', 'date')}
                {inp('to', 'To', 'date')}
                {inp('stan', 'STAN')}
                {inp('rrn', 'RRN')}
                {inp('mid', 'MID')}
                {inp('tid', 'TID')}
              </div>
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <Button variant="teal" disabled={!rows.length} onClick={()=>setSel(rows.every(r=>sel.includes(r.rrn))?[]:rows.map(r=>r.rrn))}>{rows.length&&rows.every(r=>sel.includes(r.rrn))?'Deselect All':'Select All'}</Button>
                <Button variant="teal" disabled={!sel.length} onClick={() => setConfirm(true)}>Settle</Button>
                <Button onClick={search}><Search className="h-3.5 w-3.5" />Search</Button>
              </div>
            </Panel>
            {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
            <DataTable title="Transactions" rows={rows} rowKey={(r) => r.rrn} selectable selected={sel} onSelectedChange={setSel} minWidth={1450} emptyText="No records found"
              columns={[
                { key: 'mid', label: 'MID' },
                { key: 'tid', label: 'TID' },
                { key: 'date', label: 'Transaction Date' },
                { key: 'name', label: 'Merchant Name' },
                { key: 'dba', label: 'Doing Business As' },
                { key: 'amount', label: 'Transaction Amount', className: 'text-right', render: (r) => fmtPKR(r.amount) },
                { key: 'rrn', label: 'RRN' },
                { key: 'stan', label: 'STAN' },
                { key: 'acqId', label: 'Acquiring IIN' },
                { key: 'resp', label: 'Response Code' },
              ]}
            />
          </div>
          <Confirm open={confirm} message={`Initiate manual clearing for ${sel.length} transaction(s)? They will be sent for approval.`}
            onCancel={() => setConfirm(false)}
            onConfirm={() => {
              const eligible=sel.filter(rrn=>rows.some(r=>r.rrn===rrn));if(!eligible.length){setConfirm(false);return}
              const batch = submitClearing(eligible)
              setNotice(`Clearing batch ${batch} created for ${eligible.length} transaction(s) and sent to the Checker's Clearing Pending queue.`)
              setSel([]); setConfirm(false)
            }}
          />
        </>
      )}

      {screen === 'returned-clearing' && (
        <>
          <PageHeader group="Manual Clearing" title="Returned Clearings" />
          <DataTable title="Returned Clearings" rows={returnedClearingRows(batches)} rowKey={(r) => r.batch + r.rrn} minWidth={1150} emptyText="No records found"
            columns={[
              { key: 'batch', label: 'Batch ID' },
              { key: 'date', label: 'Date' },
              { key: 'mid', label: 'MID' },
              { key: 'tid', label: 'TID' },
              { key: 'auth', label: 'Auth Code' },
              { key: 'rrn', label: 'RRN' },
              { key: 'stan', label: 'STAN' },
              { key: 'reference', label: 'Reference' },
              { key: 'a', label: 'Action', render: (r) => <IconAction title="View" onClick={() => setView(r)}><Eye className="h-3.5 w-3.5" /></IconAction> },
            ]}
          />
          <Modal open={!!view} onClose={() => setView(null)} title={`Returned Clearing — ${view?.batch ?? ''}`} footer={<Button variant="ghost" onClick={() => setView(null)}>Close</Button>}>
            {view && (
              <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                <ReadField label="Batch ID" value={view.batch} /><ReadField label="Reference" value={view.reference} />
                <ReadField label="MID" value={view.mid} /><ReadField label="TID" value={view.tid} />
                <ReadField label="RRN" value={view.rrn} /><ReadField label="STAN" value={view.stan} />
                <ReadField label="Auth Code" value={view.auth} /><ReadField label="Amount" value={fmtPKR(view.amount)} />
                <div className="col-span-2"><ReadField label="Returned Comments" value={<span className="whitespace-normal text-danger">{view.comments}</span>} /></div>
              </div>
            )}
          </Modal>
        </>
      )}
    </Shell>
  )
}

export const args = {
  screen: 'initiate-clearing',
}

export const argTypes = {
  screen: { control: 'radio', options: ['initiate-clearing', 'returned-clearing'] },
}

const BLANK = { from: '', to: '', stan: '', rrn: '', mid: '', tid: '' }
