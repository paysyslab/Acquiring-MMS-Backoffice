import React, { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { twMerge } from 'tailwind-merge'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { Button, DataTable, Field, FilterPanel, Input, PageHeader, Panel, Select, Status } from '../shared/mms/ui'
import { POS_TXNS, REJECTED_POS, type PosTxn } from '../shared/mms/data2'
import { fmtPKR, inRange } from '../shared/mms/data'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function TransactionMonitoring(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, 'monitoring', props.onNavigate)
  return (
    <Shell screen={screen} onNavigate={nav} onLogout={props.onLogout}>
      {screen === 'pos-trans-status' && <PosStates initialTab={props.tab ?? args.tab} />}
      {screen === 'rejected-pos' && <RejectedPos />}
      {screen === 'transaction-summary' && <TxnSummary />}
    </Shell>
  )
}

export const args = {
  screen: 'pos-trans-status',
  tab: 'All',
}

export const argTypes = {
  screen: { control: 'radio', options: ['pos-trans-status', 'rejected-pos', 'transaction-summary'] },
  tab: { control: 'select', options: ['All', 'Approved', 'Declined', 'Reversed', 'Voided'] },
}

/* ---------- POS Tranx States View ---------- */

const TABS = ['All', 'Approved', 'Declined', 'Reversed', 'Voided']
const POS_BLANK = { from: '', to: '', mid: '', tid: '', rrn: '', stan: '' }
const match = (t: PosTxn, q: typeof POS_BLANK) => inRange(t.date, q.from, q.to) && t.mid.includes(q.mid) && t.tid.includes(q.tid.toUpperCase()) && t.rrn.includes(q.rrn) && t.stan.includes(q.stan)

function PosStates({ initialTab }: { initialTab: string }) {
  const [tab, setTab] = useState(TABS.includes(initialTab) ? initialTab : 'All')
  const [f, setF] = useState(POS_BLANK)
  const [q, setQ] = useState(POS_BLANK)
  const rows = useMemo(() => POS_TXNS.filter((t) => (tab === 'All' || t.state === tab) && match(t, q)), [tab, q])
  const total = rows.reduce((s, r) => s + r.amount, 0)
  const inp = (k: keyof typeof POS_BLANK, label: string, type = 'text') => <Field label={label}><Input type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
  return (
    <>
      <PageHeader group="Transaction Monitoring" title="POS Tranx States View" />
      <div className="flex flex-col gap-3">
        <Panel bodyClassName="p-0">
          <div className="flex overflow-x-auto border-b border-line px-2" role="tablist">
            {TABS.map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)}
                className={twMerge('relative whitespace-nowrap px-3.5 py-2.5 text-[11.5px] transition-colors duration-150', tab === t ? 'font-medium text-brand' : 'text-muted hover:text-ink')}>
                {t}
                {tab === t && <span className="absolute inset-x-3 -bottom-px h-0.5 bg-brand" />}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-x-6 gap-y-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {inp('from', 'From Date', 'date')}
            {inp('to', 'To Date', 'date')}
            {inp('mid', 'Merchant ID')}
            {inp('tid', 'Terminal ID')}
            {inp('rrn', 'RRN')}
            {inp('stan', 'STAN')}
          </div>
          <div className="flex justify-end gap-2 px-4 pb-4">
            <Button variant="ghost" onClick={() => { setF(POS_BLANK); setQ(POS_BLANK) }}>Reset</Button>
            <Button onClick={() => setQ(f)}><Search className="h-3.5 w-3.5" />Search</Button>
          </div>
        </Panel>
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <div className="rounded-sm border border-line bg-white px-4 py-3">
            <div className="text-[11px] text-muted">Total Transactions</div>
            <div data-testid="total-count" className="mt-0.5 text-[18px] font-medium text-brand">{rows.length}</div>
          </div>
          <div className="rounded-sm border border-line bg-white px-4 py-3">
            <div className="text-[11px] text-muted">Total Amount</div>
            <div data-testid="total-amount" className="mt-0.5 text-[18px] font-medium text-teal">PKR {fmtPKR(total)}</div>
          </div>
        </div>
        <DataTable title={`${tab} Transactions`} rows={rows} rowKey={(r) => r.id} minWidth={1400} emptyText="No records found"
          columns={[
            { key: 'id', label: 'Transaction ID' },
            { key: 'mid', label: 'Merchant MID' },
            { key: 'name', label: 'Merchant Name' },
            { key: 'dba', label: 'Doing Business As' },
            { key: 'auth', label: 'Auth ID' },
            { key: 'rrn', label: 'RRN' },
            { key: 'stan', label: 'STAN' },
            { key: 'amount', label: 'Amount', className: 'text-right', render: (r) => fmtPKR(r.amount) },
            { key: 'card', label: 'Card Number' },
            { key: 'date', label: 'Transaction Date' },
          ]}
        />
      </div>
    </>
  )
}

/* ---------- Rejected POS Transactions ---------- */

const REJ_BLANK = { mid: '', tid: '', rrn: '', stan: '' }

function RejectedPos() {
  const [f, setF] = useState(REJ_BLANK)
  const [q, setQ] = useState<typeof REJ_BLANK | null>(null)
  const rows = useMemo(() => (q ? REJECTED_POS.filter((t) => t.mid.includes(q.mid) && t.tid.includes(q.tid.toUpperCase()) && t.rrn.includes(q.rrn) && t.stan.includes(q.stan)) : []), [q])
  return (
    <>
      <PageHeader group="Transaction Monitoring" title="Rejected POS Transactions" />
      <div className="flex flex-col gap-3">
        <FilterPanel onSearch={() => setQ(f)} onReset={() => { setF(REJ_BLANK); setQ(null) }}>
          <Field label="Merchant MID"><Input value={f.mid} onChange={(e) => setF({ ...f, mid: e.target.value })} /></Field>
          <Field label="Terminal ID"><Input value={f.tid} onChange={(e) => setF({ ...f, tid: e.target.value })} /></Field>
          <Field label="RRN"><Input value={f.rrn} onChange={(e) => setF({ ...f, rrn: e.target.value })} /></Field>
          <Field label="STAN"><Input value={f.stan} onChange={(e) => setF({ ...f, stan: e.target.value })} /></Field>
        </FilterPanel>
        <DataTable title="Rejected Transactions" rows={rows} rowKey={(r) => r.id} minWidth={1900} emptyText="No records found"
          columns={[
            { key: 'mid', label: 'MID' },
            { key: 'tid', label: 'TID' },
            { key: 'name', label: 'Merchant Name' },
            { key: 'dba', label: 'Doing Business As' },
            { key: 'amount', label: 'Transaction Amount', className: 'text-right', render: (r) => fmtPKR(r.amount) },
            { key: 'date', label: 'Transaction Date' },
            { key: 'rrn', label: 'RRN' },
            { key: 'stan', label: 'STAN' },
            { key: 'channel', label: 'Payment Channel' },
            { key: 'method', label: 'Payment Method' },
            { key: 'acqId', label: 'Acquiring ID' },
            { key: 'resp', label: 'Response Code' },
            { key: 'respDesc', label: 'Response Description', className: 'text-danger' },
          ]}
        />
      </div>
    </>
  )
}

/* ---------- Transaction Summary ---------- */

const SUM_BLANK = { from: '', to: '', txStatus: '', settlement: '', stan: '', rrn: '', mid: '', tid: '' }

function TxnSummary() {
  const [f, setF] = useState(SUM_BLANK)
  const [q, setQ] = useState(SUM_BLANK)
  const rows = useMemo(() => POS_TXNS.filter((t) => inRange(t.date, q.from, q.to) && (!q.txStatus || t.state === q.txStatus) && (!q.settlement || t.settlement === q.settlement) && t.stan.includes(q.stan) && t.rrn.includes(q.rrn) && t.mid.includes(q.mid) && t.tid.includes(q.tid.toUpperCase())), [q])
  const inp = (k: keyof typeof SUM_BLANK, label: string, type = 'text') => <Field label={label}><Input type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
  return (
    <>
      <PageHeader group="Transaction Monitoring" title="Transaction Summary" />
      <div className="flex flex-col gap-3">
        <FilterPanel onSearch={() => setQ(f)} onReset={() => { setF(SUM_BLANK); setQ(SUM_BLANK) }}>
          {inp('from', 'From', 'date')}
          {inp('to', 'To', 'date')}
          <Field label="Transaction Status"><Select options={['Approved', 'Declined', 'Reversed', 'Voided']} placeholder="All" value={f.txStatus} onChange={(e) => setF({ ...f, txStatus: e.target.value })} /></Field>
          <Field label="Settlement Status"><Select options={['Settled', 'Unsettled', 'Not Applicable']} placeholder="All" value={f.settlement} onChange={(e) => setF({ ...f, settlement: e.target.value })} /></Field>
          {inp('stan', 'STAN')}
          {inp('rrn', 'RRN')}
          {inp('mid', 'MID')}
          {inp('tid', 'TID')}
        </FilterPanel>
        <DataTable title="Transaction Summary" rows={rows} rowKey={(r) => r.id} minWidth={1600} emptyText="No records found"
          columns={[
            { key: 'date', label: 'Date' },
            { key: 'tid', label: 'Terminal ID' },
            { key: 'auth', label: 'Auth ID' },
            { key: 'batch', label: 'Batch ID' },
            { key: 'name', label: 'Merchant Name' },
            { key: 'rrn', label: 'RRN' },
            { key: 'stan', label: 'STAN' },
            { key: 'state', label: 'Transaction Status', render: (r) => <Status value={r.state} /> },
            { key: 'settlement', label: 'Payment Status', render: (r) => <Status value={r.settlement} /> },
            { key: 'respDesc', label: 'Response Description' },
            { key: 'amount', label: 'Amount', className: 'text-right', render: (r) => fmtPKR(r.amount) },
            { key: 'settleDate', label: 'Settlement Date' },
          ]}
        />
      </div>
    </>
  )
}
