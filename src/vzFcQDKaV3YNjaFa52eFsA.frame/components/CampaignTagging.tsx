import React, { useMemo, useState } from 'react'
import { Plus, Trash2, Search, Users, Download } from 'lucide-react'
import { Button, DataTable, Field, IconAction, Input, Modal, Notice, PageHeader, Panel, Select, UploadZone } from '../../shared/mms/ui'
import { CAMPAIGNS, MERCHANTS, TERMINALS, type Campaign } from '../../shared/mms/data'
import { usePersistent } from '../../shared/mms/store'
import { readSheet, templateHeaders, validateSheet, valueOf } from '../../shared/mms/bulk'
import { useMerchants } from '../../shared/mms/workflow'
import { requestWorkbook } from '../../shared/mms/templateDownloads'

export function CampaignTagging() {
  const [campaigns, setCampaigns] = usePersistent<Campaign[]>('campaigns', CAMPAIGNS)
  const [code, setCode] = useState('')
  const [mid, setMid] = useState('')
  const [midErr, setMidErr] = useState('')
  const [file, setFile] = useState<File|null>(null)
  const [busy,setBusy]=useState(false)
  const [merchants]=useMerchants()
  const [notice, setNotice] = useState('')
  const [modal, setModal] = useState(false)
  const campaign = campaigns.find((c) => c.code === code)

  const addMids = (mids: string[]) => {
    if (!campaign) return
    const fresh = [...new Set(mids)].filter(m=>!campaign.tagged.includes(m)&&merchants.some(x=>x.mid===m))
    setCampaigns(campaigns.map((c) => (c.code === code ? { ...c, tagged: [...c.tagged, ...fresh] } : c)))
    setNotice(fresh.length ? `${fresh.length} merchant(s) tagged to ${code}.` : 'Selected merchants are already tagged to this campaign.')
  }
  const addSingle = () => {
    const m = merchants.find((x) => x.mid === mid.trim())
    if (!m) return setMidErr('MID not found.')
    if (campaign?.tagged.includes(m.mid)) return setMidErr('MID is already tagged to this campaign.')
    setMidErr(''); addMids([m.mid]); setMid('')
  }
  const remove = (m: string) => setCampaigns(campaigns.map((c) => (c.code === code ? { ...c, tagged: c.tagged.filter((x) => x !== m) } : c)))
  const mapped = campaign ? merchants.filter((m) => campaign.tagged.includes(m.mid)) : []

  return (
    <>
      <PageHeader group="Discount Management" title="Merchant Campaign Tagging" actions={<Button variant="teal" onClick={()=>setNotice(requestWorkbook('merchant_campaign_tagging_template.xlsx'))}><Download className="h-4 w-4"/>Download Template</Button>}/>
      <div className="flex flex-col gap-3">
        {!campaign&&notice&&<Notice onClose={()=>setNotice("")}>{notice}</Notice>}
        <Panel title="Select Campaign">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Campaign Name" required><Select options={campaigns.map((c) => c.code)} value={code} onChange={(e) => { setCode(e.target.value); setNotice(''); setMidErr('') }} placeholder="Select campaign" /></Field>
            {campaign && <><Field label="Campaign Name"><Input disabled value={campaign.name} /></Field><Field label="Validity"><Input disabled value={`${campaign.validFrom} → ${campaign.validTo}`} /></Field></>}
          </div>
        </Panel>

        {!campaign ? (
          null
        ) : (
          <>
            {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <Panel title="Add MID" actions={<Button size="sm" variant="outline" onClick={() => setModal(true)}><Users className="h-3 w-3" />Select Merchants</Button>}>
                <div className="flex items-end gap-2">
                  <Field label="MID" error={midErr} className="flex-1"><Input value={mid} invalid={!!midErr} onChange={(e) => { setMid(e.target.value); setMidErr('') }} placeholder="Enter MID" /></Field>
                  <Button onClick={addSingle} disabled={!mid.trim()} className={midErr ? 'mb-[18px]' : ''}><Plus className="h-3.5 w-3.5" />Add</Button>
                </div>
              </Panel>
              <Panel title="Bulk Upload">
                <input type="file" accept=".xlsx,.xls,.csv" onChange={e=>setFile(e.target.files?.[0]??null)}/>
                <div className="mt-3 flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setFile(null)}>Reset</Button>
                  <Button disabled={!file||busy} onClick={async()=>{if(!file)return;setBusy(true);try{if(file.size>5*1024*1024){setNotice('File size must not exceed 5 MB.');return}const r=validateSheet(file.name,templateHeaders('merchant_campaign_tagging_template.xlsx'),await readSheet(file));if(r.headerErrors.length){setNotice(r.headerErrors.join('; '));return}const invalid=r.records.filter(x=>x.errors.length||!merchants.some(m=>m.mid===valueOf(r,x,'mid')));if(invalid.length){setNotice('Invalid merchant record(s) on rows: '+invalid.map(x=>x.row).join(', '));return}addMids(r.records.map(x=>valueOf(r,x,'mid')));setFile(null)}catch{setNotice('Unable to read selected spreadsheet.')}finally{setBusy(false)}}}>{busy?'Uploading…':'Upload'}</Button>
                </div>
              </Panel>
            </div>
            <DataTable title={`Mapped Merchants (${mapped.length})`} rows={mapped} rowKey={(r) => r.mid} minWidth={720} emptyText="No merchants tagged to this campaign yet"
              columns={[
                { key: 'mid', label: 'MID' },
                { key: 'dba', label: 'DBA' },
                { key: 'city', label: 'City' },
                { key: 'terminals', label: 'Terminals' },
                { key: 'a', label: 'Action', render: (r) => <IconAction title="Remove" tone="danger" onClick={() => remove(r.mid)}><Trash2 className="h-3.5 w-3.5" /></IconAction> },
              ]}
            />
          </>
        )}
      </div>
      <SelectMerchants open={modal} onClose={() => setModal(false)} onConfirm={(mids) => { addMids(mids); setModal(false) }} />
    </>
  )
}

function SelectMerchants({ open, onClose, onConfirm }: { open: boolean; onClose: () => void; onConfirm: (mids: string[]) => void }) {
  const [mid, setMid] = useState('')
  const [dba, setDba] = useState('')
  const [q, setQ] = useState({ mid: '', dba: '' })
  const [sel, setSel] = useState<string[]>([])
  const [tsel, setTsel] = useState<string[]>([])
  const rows = useMemo(() => MERCHANTS.filter((m) => m.mid.includes(q.mid) && m.dba.toLowerCase().includes(q.dba.toLowerCase())), [q])
  const terms = TERMINALS.filter((t) => sel.includes(t.mid))
  const close = () => { setSel([]); setTsel([]); onClose() }
  return (
    <Modal open={open} onClose={close} title="Select Merchants" width="max-w-4xl"
      footer={<><Button variant="ghost" onClick={close}>Cancel</Button><Button disabled={!sel.length} onClick={() => { onConfirm(sel); setSel([]); setTsel([]) }}>Add Selected ({sel.length})</Button></>}
    >
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field label="MID"><Input value={mid} onChange={(e) => setMid(e.target.value)} /></Field>
        <Field label="DBA"><Input value={dba} onChange={(e) => setDba(e.target.value)} /></Field>
        <Button onClick={() => setQ({ mid, dba })}><Search className="h-3.5 w-3.5" />Search</Button>
      </div>
      <DataTable rows={rows} rowKey={(r) => r.mid} selectable selected={sel} onSelectedChange={(s) => { setSel(s); setTsel(tsel.filter((t) => TERMINALS.find((x) => x.tid === t && s.includes(x.mid)))) }} pageSize={5} minWidth={560}
        columns={[{ key: 'mid', label: 'MID' }, { key: 'dba', label: 'DBA' }, { key: 'city', label: 'City' }, { key: 'terminals', label: 'Terminals' }]}
      />
      {sel.length > 0 && (
        <div className="mt-4">
          <h4 className="mb-2 text-[12px] font-medium">Terminal Selection <span className="font-normal text-muted">(optional — all terminals apply if none selected)</span></h4>
          <DataTable rows={terms} rowKey={(r) => r.tid} selectable selected={tsel} onSelectedChange={setTsel} pageSize={5} minWidth={520}
            columns={[{ key: 'tid', label: 'TID' }, { key: 'mid', label: 'MID' }, { key: 'dba', label: 'DBA' }, { key: 'model', label: 'Model' }]}
          />
        </div>
      )}
    </Modal>
  )
}
