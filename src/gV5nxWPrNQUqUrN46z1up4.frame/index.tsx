import React, { useState } from 'react'
import { Eye, ClipboardCheck } from 'lucide-react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { Button, DataTable, Drawer, Field, IconAction, Modal, Notice, PageHeader, ReadField, TextArea } from '../shared/mms/ui'
import { fmtPKR, type MdrProfile } from '../shared/mms/data'
import { useMdrProfiles, useCampaigns, decideMdr } from '../shared/mms/workflow'
import { CampaignReview } from './components/CampaignReview'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function CheckerPricingReview(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, ['c-mdr', 'c-discount'], props.onNavigate)
  const [profiles] = useMdrProfiles()
  const [campaigns] = useCampaigns()
  const [view, setView] = useState<MdrProfile | null>(null)
  const [review, setReview] = useState<MdrProfile | null>(null)
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [campaign, setCampaign] = useState<string | null>(null)
  const go = (s: string) => { setNotice(''); setCampaign(null); nav(s) }

  const inbox = profiles.filter((p) => p.status === 'Pending')
  const pendingCampaigns = campaigns.filter((c) => c.status === 'Pending')
  const val = (p: { type: string; value: number }) => (p.type === 'Percentage' ? `${p.value}%` : `PKR ${p.value}`)
  const closeReview = () => { setReview(null); setReason(''); setErr(''); setBusy(false) }
  const decide = (d: 'Approve' | 'Reject') => {
    if (busy) return
    setBusy(true)
    const res = decideMdr(review!.id, d, reason)
    if (!res.ok) { setBusy(false); return setErr(res.message) }
    setNotice(res.message); closeReview()
  }

  const camp = campaign ? campaigns.find((c) => c.code === campaign) : undefined

  return (
    <Shell screen={screen} onNavigate={go} onLogout={props.onLogout}>
      {screen === 'mdr-inbox' && (
        <>
          <PageHeader group="MDR Management" title="MDR Profile Inbox" />
          <div className="flex flex-col gap-3">
            {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
            <DataTable title={`Pending MDR Profiles (${inbox.length})`} rows={inbox} rowKey={(r) => r.id} minWidth={760} emptyText="No MDR profiles pending"
              columns={[
                { key: 'req', label: 'Request ID', render: (r) => `REQ-${r.id}` },
                { key: 'name', label: 'Profile Name' },
                { key: 'updated', label: 'Updated On', render: (r) => r.updated ?? r.created },
                { key: 'operation', label: 'Operation', render: (r) => r.operation ?? 'Add' },
                { key: 'a', label: 'Action', render: (r) => (
                  <div className="flex gap-1">
                    <IconAction title="View MDR details" onClick={() => setView(r)}><Eye className="h-3.5 w-3.5" /></IconAction>
                    <IconAction title="Review" tone="teal" onClick={() => { closeReview(); setReview(r) }}><ClipboardCheck className="h-3.5 w-3.5" /></IconAction>
                  </div>
                ) },
              ]}
            />
          </div>

          <Modal open={!!view} onClose={() => setView(null)} title={`MDR Details — ${view?.name ?? ''}`} width="max-w-3xl" footer={<Button variant="ghost" onClick={() => setView(null)}>Close</Button>}>
            {view && (
              <DataTable rows={view.slabs.map((s, i) => ({ ...s, i: String(i) }))} rowKey={(r) => r.i} minWidth={620} pageSize={10}
                columns={[
                  { key: 'min', label: 'Slab Low', render: (r) => fmtPKR(r.min) },
                  { key: 'max', label: 'Slab High', render: (r) => fmtPKR(r.max) },
                  { key: 'type', label: 'MDR Type' },
                  { key: 'value', label: 'MDR Value', render: (r) => val(r) },
                  { key: 'minCap', label: 'Minimum Cap', render: (r) => (r.minCap != null ? `PKR ${fmtPKR(r.minCap)}` : '—') },
                  { key: 'maxCap', label: 'Maximum Cap', render: (r) => (r.maxCap != null ? `PKR ${fmtPKR(r.maxCap)}` : '—') },
                ]}
              />
            )}
          </Modal>

          <Drawer open={!!review} onClose={closeReview} title="MDR PROFILE CHECKER REVIEW" width="sm:max-w-md"
            footer={<><Button variant="danger" disabled={busy} onClick={() => decide('Reject')}>Reject</Button><Button disabled={busy} onClick={() => decide('Approve')}>Approve</Button></>}>
            {review && (
              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2"><ReadField label="Profile Name" value={review.name} /></div>
                  <ReadField label="Settlement Amount" value={fmtPKR(review.settlement)} />
                  <ReadField label="Operation" value={review.operation ?? 'Add'} />
                  <ReadField label="MDR Type" value={review.type} />
                  <ReadField label="MDR Value" value={val(review)} />
                </div>
                <div>
                  <h4 className="mb-2 text-[12px] font-medium text-ink">Slabs</h4>
                  <div className="divide-y divide-line rounded-sm border border-line">
                    {review.slabs.map((s, i) => (
                      <div key={i} className="grid grid-cols-3 gap-2 px-3 py-2">
                        <ReadField label="Slab Low" value={fmtPKR(s.min)} /><ReadField label="Slab High" value={fmtPKR(s.max)} /><ReadField label="MDR Value" value={val(s)} />
                      </div>
                    ))}
                  </div>
                </div>
                {review.comment && <ReadField label="Maker comment" value={review.comment} />}
                <Field label="Reason" required><TextArea value={reason} onChange={(e) => { setReason(e.target.value); setErr('') }} placeholder="Required to reject" /></Field>
                {err && <p role="alert" className="text-[11px] text-danger">{err}</p>}
              </div>
            )}
          </Drawer>
        </>
      )}

      {screen === 'campaign-pending' && (camp ? (
        <CampaignReview key={camp.code} campaign={camp} onClose={(msg) => { setCampaign(null); if (msg) setNotice(msg) }} />
      ) : (
        <>
          <PageHeader group="Discount Management" title="Campaign Pending" />
          <div className="flex flex-col gap-3">
            {notice && <Notice onClose={() => setNotice('')}>{notice}</Notice>}
            <DataTable title={`Campaigns Pending (${pendingCampaigns.length})`} rows={pendingCampaigns} rowKey={(r) => r.code} minWidth={760} emptyText="No campaigns pending"
              columns={[
                { key: 'created', label: 'Creation Date', render: (r) => r.created ?? r.validFrom },
                { key: 'code', label: 'Campaign Code' },
                { key: 'name', label: 'Campaign Name' },
                { key: 'operation', label: 'Operation', render: (r) => r.operation ?? 'Add' },
                { key: 'comment', label: 'Comment', className: 'max-w-[260px] truncate', render: (r) => r.comment ?? '—' },
                { key: 'a', label: 'Action', render: (r) => <Button size="sm" onClick={() => setCampaign(r.code)}>Review</Button> },
              ]}
            />
          </div>
        </>
      ))}
    </Shell>
  )
}

export const args = {
  screen: 'mdr-inbox',
}

export const argTypes = {
  screen: { control: 'radio', options: ['mdr-inbox', 'campaign-pending'] },
}
