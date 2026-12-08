import React, { useMemo, useState } from 'react'
import { Button, Confirm, DataTable, Field, FilterPanel, Input, Notice, PageHeader, Status } from '../../shared/mms/ui'
import { useMerchantRequests, activatePay, type MerchantRequest } from '../../shared/mms/workflow'

export function PayPending() {
  const [reqs] = useMerchantRequests()
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [confirm, setConfirm] = useState<MerchantRequest | null>(null)
  const [notice, setNotice] = useState('')
  const rows = useMemo(() => reqs.filter((r) => r.pay === 'Pay Pending' && match(r, q)), [reqs, q])

  return (
    <>
      <PageHeader group="Merchant Management" title="Pay Pending" />
      <div className="flex flex-col gap-3">
        <FilterPanel title="Search Merchant" onSearch={() => setQ(f)} onReset={() => { setF(BLANK); setQ(BLANK) }}>
          <Field label="Merchant Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="CNIC"><Input value={f.cnic} onChange={(e) => setF({ ...f, cnic: e.target.value })} /></Field>
          <Field label="Mobile Number"><Input value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value })} /></Field>
          <Field label="MID"><Input value={f.mid} onChange={(e) => setF({ ...f, mid: e.target.value })} /></Field>
        </FilterPanel>
        {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
        <DataTable title="Pay Pending Merchants" rows={rows} rowKey={(r) => r.id} minWidth={1400} emptyText="No records found"
          columns={[
            { key: 'mid', label: 'MID' },
            { key: 'name', label: 'Merchant Name', render: (r) => r.form.merchantName },
            { key: 'dba', label: 'DBA', render: (r) => r.form.dba },
            { key: 'cnic', label: 'CNIC', render: (r) => r.form.cnic },
            { key: 'mobile', label: 'Mobile Number', render: (r) => r.form.contact },
            { key: 'bank', label: 'Bank', render: () => 'Bank AL Habib Limited' },
            { key: 'iban', label: 'Account / IBAN', render: (r) => <span className="font-mono text-[11px]">{r.form.iban}</span> },
            { key: 'decidedOn', label: 'Approved On' },
            { key: 'status', label: 'Status', render: (r) => <Status value={r.pay ?? ''} /> },
            { key: 'operation', label: 'Operation' },
            { key: 'a', label: 'Action', render: (r) => <Button size="sm" variant="teal" onClick={() => setConfirm(r)}>Activate</Button> },
          ]}
        />
      </div>
      <Confirm open={!!confirm} title="Activate payout" confirmLabel="Activate"
        message={<>Mark the payout account for <b>{confirm?.form.dba}</b> ({confirm?.form.iban}) as active?</>}
        onCancel={() => setConfirm(null)}
        onConfirm={() => { const res = activatePay(confirm!.id); setNotice(res.message); setConfirm(null) }} />
    </>
  )
}

const BLANK = { name: '', cnic: '', mobile: '', mid: '' }
function match(r: MerchantRequest, q: typeof BLANK) {
  const has = (v: string, s: string) => v.toLowerCase().replace(/-/g, '').includes(s.trim().toLowerCase().replace(/-/g, ''))
  return has(r.form.merchantName, q.name) && has(r.form.cnic, q.cnic) && has(r.form.contact, q.mobile) && has(r.mid, q.mid)
}
