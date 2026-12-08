import React, { useMemo, useState } from 'react'
import { Eye, Users } from 'lucide-react'
import { Button, DataTable, Field, FilterPanel, IconAction, Input, Modal, PageHeader, Select, Status, fmtNum } from '../../shared/mms/ui'
import { CAMPAIGNS, MERCHANTS, type Campaign } from '../../shared/mms/data'
import { usePersistent } from '../../shared/mms/store'
import { CampaignForm } from './CampaignForm'

const BLANK = { code: '', name: '', status: '' }

export function ViewCampaign() {
  const [campaigns] = usePersistent<Campaign[]>('campaigns', CAMPAIGNS)
  const [f, setF] = useState(BLANK)
  const [q, setQ] = useState(BLANK)
  const [view, setView] = useState<Campaign | null>(null)
  const [tagged, setTagged] = useState<Campaign | null>(null)
  const rows = useMemo(() => campaigns.filter((c) => c.code.includes(q.code.toUpperCase()) && c.name.toLowerCase().includes(q.name.toLowerCase()) && (!q.status || c.status === q.status)), [campaigns, q])

  return (
    <>
      <PageHeader group="Discount Management" title="View Campaign" />
      <div className="flex flex-col gap-3">
        <FilterPanel onSearch={() => setQ(f)} onReset={() => { setF(BLANK); setQ(BLANK) }}>
          <Field label="Campaign Code"><Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></Field>
          <Field label="Campaign Name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Status"><Select options={['Active', 'Inactive', 'Pending']} placeholder="All" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} /></Field>
        </FilterPanel>
        <DataTable title="Campaigns" rows={rows} rowKey={(r) => r.code} minWidth={1100}
          columns={[
            {key:'code',label:'Code'},{key:'name',label:'Name'},{key:'budget',label:'Discount Budget',render:r=>fmtNum(r.budget)},{key:'status',label:'Update Status',render:r=><Status value={r.status}/>},
            {
              key: 'a', label: 'Action', render: (r) => (
                <div className="flex flex-col items-start gap-1">
                  <Button size="sm" variant="outline" onClick={()=>setView(r)}><Eye className="h-3.5 w-3.5"/>View</Button>
                  <Button size="sm" variant="outline" onClick={()=>setTagged(r)}><Users className="h-3.5 w-3.5"/>Tagged Merchants</Button>
                </div>
              ),
            },
          ]}
        />
      </div>
      <Modal open={!!view} onClose={() => setView(null)} title={`Campaign Details — ${view?.code ?? ''}`} width="max-w-4xl" footer={<Button variant="ghost" onClick={() => setView(null)}>Close</Button>}>
        {view && <CampaignForm key={view.code} readOnly={view} />}
      </Modal>
      <Modal open={!!tagged} onClose={() => setTagged(null)} title={`Tagged Merchants — ${tagged?.code ?? ''}`} width="max-w-3xl" footer={<Button variant="ghost" onClick={() => setTagged(null)}>Close</Button>}>
        <DataTable rows={MERCHANTS.filter((m) => tagged?.tagged.includes(m.mid))} rowKey={(r) => r.mid} pageSize={6} minWidth={560} emptyText="No merchants tagged"
          columns={[{ key: 'mid', label: 'MID' }, { key: 'dba', label: 'DBA' }, { key: 'city', label: 'City' }, { key: 'status', label: 'Status', render: (r) => <Status value={r.status} /> }]}
        />
      </Modal>
    </>
  )
}
