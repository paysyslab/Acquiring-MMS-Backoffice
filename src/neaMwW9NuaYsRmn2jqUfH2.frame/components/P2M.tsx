import React, { useMemo, useState } from 'react'
import { Check, Eye } from 'lucide-react'
import { Button, Confirm, DataTable, Field, FilterPanel, Input, Modal, Notice, PageHeader, ReadField, Select, Status, type Column } from '../../shared/mms/ui'
import { P2M_TXNS, P2M_REJECTED, fmtPKR, inRange, type P2M } from '../../shared/mms/data'
import { useP2MRejected, useP2MRetryQueue, submitP2MRetry } from '../../shared/mms/workflow'

const BLANK = { batch: '', mid: '', tid: '', name: '', txn: '', status: '', from: '', to: '', stan: '', rrn: '', biller: '', bill: '' }

function P2MFilters({ f, setF, onSearch, onReset, statuses }: { f: typeof BLANK; setF: (v: typeof BLANK) => void; onSearch: () => void; onReset: () => void; statuses: string[] }) {
  const inp = (k: keyof typeof BLANK, label: string, type = 'text') => <Field label={label}><Input type={type} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
  return (
    <FilterPanel title="Filter" defaultOpen={false} onSearch={onSearch} onReset={onReset}>
      {inp('batch', 'Batch ID')}
      {inp('mid', 'Merchant ID')}
      {inp('tid', 'Terminal ID')}
      {inp('name', 'Merchant Name')}
      {inp('txn', 'Transaction ID')}
      <Field label="Payment Status"><Select options={statuses} placeholder="All" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} /></Field>
      {inp('from', 'From Date', 'date')}
      {inp('to', 'To Date', 'date')}
      {inp('stan', 'STAN')}
      {inp('rrn', 'RRN')}
      {inp('biller', 'Biller ID')}
      {inp('bill', 'Bill Number')}
    </FilterPanel>
  )
}

function match(t: P2M, q: typeof BLANK) {
  return t.batch.includes(q.batch.toUpperCase()) && t.mid.includes(q.mid) && t.tid.includes(q.tid.toUpperCase()) && t.dba.toLowerCase().includes(q.name.toLowerCase()) &&
    t.id.includes(q.txn.toUpperCase()) && (!q.status || t.status === q.status) && t.stan.includes(q.stan) && t.rrn.includes(q.rrn) &&
    t.billerId.includes(q.biller.toUpperCase()) && t.billNo.includes(q.bill.toUpperCase()) && inRange(t.date, q.from, q.to)
}

const COLS: Column<P2M>[] = [
  { key: 'date', label: 'Txn Date/Time' },
  { key: 'id', label: 'Transaction ID' },
  { key: 'batch', label: 'Batch ID' },
  { key: 'mid', label: 'Merchant ID' },
  { key: 'tid', label: 'TID' },
  { key: 'dba', label: 'Merchant Name' },
  { key: 'payee', label: 'Payee' },
  { key: 'payeeIban', label: 'Payee IBAN' },
  { key: 'sender', label: 'Sender' },
  { key: 'senderAcc', label: 'Sender Account' },
  { key: 'amount', label: 'Amount (PKR)', className: 'text-right', render: (r) => fmtPKR(r.amount) },
  { key: 'mdr', label: 'MDR', className: 'text-right', render: (r) => fmtPKR(r.mdr) },
  { key: 'fed', label: 'FED', className: 'text-right', render: (r) => fmtPKR(r.fed) },
  { key: 'tax', label: 'Tax', className: 'text-right', render: (r) => fmtPKR(r.tax) },
  { key: 'net', label: 'Net Amount', className: 'text-right font-medium', render: (r) => fmtPKR(r.net) },
  { key: 'stan', label: 'STAN' },
  { key: 'rrn', label: 'RRN' },
  { key: 'billerId', label: 'Biller ID' },
  { key: 'billNo', label: 'Bill No.' },
  { key: 'message', label: 'Message' },
  { key: 'msgId', label: 'Message ID' },
  { key: 'paymentId', label: 'Payment ID' },
  { key: 'channel', label: 'Channel' },
  { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> },
]

const TXN_COLS: Column<P2M>[] = [
  {key:'date',label:'Payment Date'},
  {key:'batch',label:'Batch ID'},
  {key:'id',label:'Transaction ID'},
  {key:'merchant',label:'Merchant Name',render:r=>r.payee},
  {key:'mid',label:'MID'},
  {key:'tid',label:'TID'},
  {key:'dba',label:'Doing Business As'},
  {key:'payee',label:'Payee Acc Title'},
  {key:'payeeIban',label:'Payee IBAN'},
  {key:'sender',label:'Sender Acc Title'},
  {key:'senderAcc',label:'Sender IBAN'},
  {key:'senderBic',label:'Sender BIC',render:r=>r.senderAcc.startsWith('PK')?r.senderAcc.slice(4,8)+'PKKA':'—'},
  {key:'mcc',label:'MCC',render:r=>r.mcc??'—'},
  {key:'stan',label:'Stan'},
  {key:'rrn',label:'RRN'},
  {key:'amount',label:'Transaction Amount',render:r=>fmtPKR(r.amount)},
  {key:'mdrRate',label:'MDR Rate',render:r=>r.amount?(r.mdr/r.amount*100).toFixed(2)+'%':'—'},
  {key:'mdr',label:'MDR Amount',render:r=>fmtPKR(r.mdr)},
  {key:'fedRate',label:'FED Rate',render:r=>r.mdr?(r.fed/r.mdr*100).toFixed(1)+'%':'—'},
  {key:'fed',label:'FED Amount',render:r=>fmtPKR(r.fed)},
  {key:'salesTaxValue',label:'Sales Tax Value',render:r=>r.salesTaxValue??'—'},
  {key:'salesTaxAmount',label:'Sales Tax Amount',render:r=>r.salesTaxAmount==null?'—':fmtPKR(r.salesTaxAmount)},
  {key:'withholdingTaxValue',label:'Withholding Tax Value',render:r=>r.withholdingTaxValue??'—'},
  {key:'deduction',label:'Total Deduction (MDR + FED)',render:r=>fmtPKR(r.mdr+r.fed)},
  {key:'net',label:'Net Amount',render:r=>fmtPKR(r.net)},
  {key:'msgId',label:'Message ID'},
  {key:'paymentId',label:'Payment Message ID'},
  {key:'transactionType',label:'Transaction Type',render:r=>r.transactionType??'—'},
  {key:'channel',label:'Channel'},
  {key:'status',label:'Payment Status',render:r=>r.status==='Accepted'?'Payment Accepted':r.status},
  {key:'billerId',label:'Biller Id'},
  {key:'billNo',label:'Bill Number'},
  {key:'billDueDate',label:'Bill Due Date',render:r=>r.billDueDate??'—'},
]

export function P2MTxns() {
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const rows = useMemo(() => P2M_TXNS.filter((t) => match(t, q)), [q])
  const [detail, setDetail] = useState<P2M | null>(null)
  return (
    <>
      <PageHeader group="QR Operations" title="P2M Txns" />
      <div className="flex flex-col gap-3">
        <P2MFilters f={f} setF={setF} onSearch={() => setQ(f)} onReset={() => { setF(BLANK); setQ(BLANK) }} statuses={['Accepted', 'Pending', 'Rejected']} />
        <DataTable title="Transactions" rows={rows} rowKey={(r) => r.id} minWidth={5100}
          columns={[...TXN_COLS, { key: 'view', label: 'Action', className: 'sticky right-0 bg-white', render: (r) => <Button size="sm" variant="outline" onClick={() => setDetail(r)} aria-label={`View details ${r.id}`}><Eye className="h-3 w-3" />View Details</Button> }]} />
      </div>
      <P2MDetail txn={detail} onClose={() => setDetail(null)} />
    </>
  )
}

/** Read-only detail of one P2M transaction. Closing returns to the list with its filters intact. */
function P2MDetail({ txn: t, onClose }: { txn: P2M | null; onClose: () => void }) {
  const pkr = (n: number) => `PKR ${fmtPKR(n)}`
  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section className="border-t border-line pt-3 first:border-t-0 first:pt-0">
      <h4 className="mb-2 text-[12px] font-medium text-ink">{title}</h4>
      <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">{children}</div>
    </section>
  )
  return (
    <Modal open={!!t} onClose={onClose} title={`Transaction Details — ${t?.id ?? ''}`} width="max-w-3xl" footer={<Button variant="ghost" onClick={onClose}>Close</Button>}>
      {t && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-[20px] font-medium text-ink">{pkr(t.amount)}</span>
            <Status value={t.status} />
          </div>
          <Section title="Transaction">
            <ReadField label="Transaction ID" value={t.id} />
            <ReadField label="Date / Time" value={t.date} />
            <ReadField label="Batch ID" value={t.batch} />
            <ReadField label="Channel" value={t.channel} />
            <ReadField label="RRN" value={t.rrn} />
            <ReadField label="STAN" value={t.stan} />
            {t.billerId !== '—' && <ReadField label="Biller ID" value={t.billerId} />}
            {t.billNo !== '—' && <ReadField label="Bill Number" value={t.billNo} />}
            <div className="col-span-2 sm:col-span-3"><ReadField label="Message" value={t.message} /></div>
          </Section>
          <Section title="Merchant">
            <ReadField label="MID" value={t.mid} />
            <ReadField label="TID" value={t.tid} />
            <ReadField label="Merchant / DBA" value={t.dba} />
          </Section>
          <Section title="Payer and Payee">
            <ReadField label="Payer (Sender)" value={t.sender} />
            <ReadField label="Payer Account" value={<span className="font-mono">{t.senderAcc}</span>} />
            <span className="hidden sm:block" />
            <ReadField label="Payee" value={t.payee} />
            <ReadField label="Payee IBAN" value={<span className="font-mono">{t.payeeIban}</span>} />
          </Section>
          <Section title="Amounts">
            <ReadField label="Amount" value={pkr(t.amount)} />
            <ReadField label="MDR" value={pkr(t.mdr)} />
            <ReadField label="FED" value={pkr(t.fed)} />
            <ReadField label="Tax" value={pkr(t.tax)} />
            <ReadField label="Net Amount" value={<b>{pkr(t.net)}</b>} />
          </Section>
          <Section title="Messages">
            <ReadField label="Message ID" value={t.msgId} />
            <ReadField label="Payment Message ID" value={t.paymentId} />
          </Section>
        </div>
      )}
    </Modal>
  )
}

const REJECTED_COLS = TXN_COLS.filter(c=>c.key!=='batch').map(c=>c.key==='mdrRate'?{...c,label:'MDR (Rate)'}:c.key==='status'?{...c,render:(r:P2M)=>r.status==='Rejected'?'Payment Rejected':r.status}:c)

export function P2MRejected() {
  const [list] = useP2MRejected()
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [sel, setSel] = useState<string[]>([])
  const [confirm, setConfirm] = useState(false)
  const [notice, setNotice] = useState('')
  const rows = useMemo(() => list.filter((t) => match(t, q)), [list, q])
  const eligible = sel.filter(id=>rows.some(t=>t.id===id))
  return (
    <>
      <PageHeader group="QR Operations" title="P2M Rejected Txns" />
      <div className="flex flex-col gap-3">
        <P2MFilters f={f} setF={setF} onSearch={() => {setQ(f);setSel([])}} onReset={() => { setF(BLANK); setQ(BLANK);setSel([]) }} statuses={['Rejected']} />
        {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
        <DataTable
          title="Rejected Transactions"
          actions={<Button variant="teal" disabled={!eligible.length} onClick={() => setConfirm(true)}><Check className="h-3.5 w-3.5" />Initiate Payment</Button>}
          rows={rows} rowKey={(r) => r.id} selectable selected={sel} onSelectedChange={setSel} minWidth={5000}
          emptyText="No rejected transactions"
          columns={REJECTED_COLS}
        />
      </div>
      <Confirm
        open={confirm}
        message={`Initiate payment for ${eligible.length} rejected transaction(s)? They will be sent for Checker approval.`}
        confirmLabel="Initiate Payment"
        onCancel={() => setConfirm(false)}
        onConfirm={() => { submitP2MRetry(eligible); setNotice(`${eligible.length} transaction(s) sent to the Checker for payment approval.`); setSel([]); setConfirm(false) }}
      />
    </>
  )
}

export function P2MRejReturned() {
  const [queue] = useP2MRetryQueue()
  const [rejected] = useP2MRejected()
  const rows = queue.filter(t=>t.retryStatus==='Rejected' && rejected.some(r=>r.id===t.id))
    .filter((t,i,l)=>l.findIndex(r=>r.id===t.id)===i)
  return (
    <>
      <PageHeader group="QR Operations" title="P2M Rej. Returned Txns" />
      <div className="flex flex-col gap-3">
        <DataTable rows={rows} rowKey={(r) => r.id} minWidth={5000} columns={REJECTED_COLS} emptyText="No Records Found." />
      </div>
    </>
  )
}
