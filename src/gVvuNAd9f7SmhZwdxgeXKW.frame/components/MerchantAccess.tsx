import React, { useState } from 'react'
import { Button, DataTable, Field, Modal, Notice, ReadField, Status, TextArea } from '../../shared/mms/ui'
import { applyPortalAction, portalOf, usePortalStates, type PortalAction } from '../../shared/mms/workflow'
import type { Merchant } from '../../shared/mms/data'

/** Merchant portal access: enable/disable, lock/unlock, reset 2FA, delink/relink — each with a reason and audit trail. */
export function MerchantAccess({ merchant, onClose, initialAction }: { merchant: Merchant | null; onClose: () => void; initialAction?: PortalAction }) {
  const [map] = usePortalStates()
  const [action, setAction] = useState<PortalAction | null>(initialAction ?? null)
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const s = merchant ? portalOf(map, merchant.mid) : null
  const close = () => { setAction(null); setReason(''); setErr(''); setMsg(''); onClose() }
  const apply = () => {
    const res = applyPortalAction(merchant!.mid, action!, reason)
    if (!res.ok) return setErr(res.message)
    setMsg(res.message); setAction(null); setReason(''); setErr('')
  }
  const actions: { a: PortalAction; show: boolean; tone?: 'danger' }[] = s ? [
    { a: 'Enable Portal', show: s.portal === 'Disabled' },
    { a: 'Disable Portal', show: s.portal === 'Enabled', tone: 'danger' },
    { a: 'Lock', show: !s.locked, tone: 'danger' },
    { a: 'Unlock', show: s.locked },
    { a: 'Reset 2FA', show: s.portal === 'Enabled' },
    { a: 'Delink', show: s.linked, tone: 'danger' },
    { a: 'Relink', show: !s.linked },
  ] : []

  return (
    <Modal open={!!merchant} onClose={close} title={`Portal Access — ${merchant?.dba ?? ''}`} width="max-w-2xl" footer={<Button variant="ghost" onClick={close}>Close</Button>}>
      {merchant && s && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <ReadField label="MID" value={merchant.mid} />
            <ReadField label="Portal" value={<Status value={s.portal === 'Enabled' ? 'Active' : 'Disabled'} />} />
            <ReadField label="Login" value={<Status value={s.locked ? 'Locked' : 'Unlocked'} />} />
            <ReadField label="Device / App link" value={<Status value={s.linked ? 'Linked' : 'Delinked'} />} />
            <ReadField label="Last 2FA reset" value={s.twofaResetOn ?? '—'} />
          </div>
          {msg && <Notice onClose={() => setMsg('')}>{msg}</Notice>}
          <div className="flex flex-wrap gap-2">
            {actions.filter((x) => x.show).map((x) => (
              <Button key={x.a} size="sm" variant={action === x.a ? (x.tone === 'danger' ? 'danger' : 'primary') : 'outline'} onClick={() => { setAction(x.a); setErr('') }}>{x.a}</Button>
            ))}
          </div>
          {action && (
            <div className="rounded-sm border border-line bg-[#fafbf9] p-3">
              <Field label={`Reason for ${action}`} required><TextArea value={reason} onChange={(e) => { setReason(e.target.value); setErr('') }} placeholder="Recorded in the audit trail" /></Field>
              {err && <p role="alert" className="mt-2 text-[11px] text-danger">{err}</p>}
              <div className="mt-3 flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => { setAction(null); setReason(''); setErr('') }}>Cancel</Button>
                <Button size="sm" variant={action.startsWith('Disable') || action === 'Lock' || action === 'Delink' ? 'danger' : 'primary'} onClick={apply}>Confirm {action}</Button>
              </div>
            </div>
          )}
          <DataTable title="Access history" rows={s.log.map((l, i) => ({ ...l, k: String(i) }))} rowKey={(r) => r.k} minWidth={520} pageSize={5} emptyText="No access changes recorded"
            columns={[{ key: 'on', label: 'Date / Time' }, { key: 'action', label: 'Action' }, { key: 'by', label: 'By' }, { key: 'reason', label: 'Reason', className: 'max-w-[220px] truncate' }]} />
        </div>
      )}
    </Modal>
  )
}
