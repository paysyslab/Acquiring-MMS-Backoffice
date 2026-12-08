import React, { useState } from 'react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { useMerchantRequests } from '../shared/mms/workflow'
import { MerchantQueue } from './components/MerchantQueue'
import { PendingReview } from './components/PendingReview'
import { ReturnedReview } from './components/ReturnedReview'
import { PayPending } from './components/PayPending'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function CheckerMerchantReview(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, ['c-merchant', 'c-app-merchants'], props.onNavigate)
  const [reqs] = useMerchantRequests()
  const [reviewing, setReviewing] = useState<string | null>(props.openFirstReview ?? args.openFirstReview ? firstOf(screen, reqs) : null)
  const [notice, setNotice] = useState('')
  const go = (s: string) => { setReviewing(null); setNotice(''); nav(s) }

  const cfg = QUEUES[screen]
  const req = reviewing ? reqs.find((r) => r.id === reviewing) : undefined

  return (
    <Shell screen={screen} onNavigate={go} onLogout={props.onLogout}>
      {screen === 'pay-pending' && <PayPending />}
      {cfg && req && cfg.queue === 'pending' && (
        <PendingReview key={req.id} req={req} group={cfg.group} title={cfg.title} onClose={(msg) => { setReviewing(null); if (msg) setNotice(msg) }} />
      )}
      {cfg && req && cfg.queue === 'returned' && (
        <ReturnedReview key={req.id} req={req} group={cfg.group} title={cfg.title} onClose={(msg) => { setReviewing(null); if (msg) setNotice(msg) }} />
      )}
      {cfg && !req && (
        <MerchantQueue key={screen} {...cfg} notice={notice} onNotice={setNotice} onReview={setReviewing} />
      )}
    </Shell>
  )
}

type QueueCfg = { group: string; title: string; source: 'portal' | 'app'; queue: 'pending' | 'returned' }
const QUEUES: Record<string, QueueCfg> = {
  'checker-pending': { group: 'Merchant Management', title: 'Checker Pending', source: 'portal', queue: 'pending' },
  'checker-returned': { group: 'Merchant Management', title: 'Checker Returned', source: 'portal', queue: 'returned' },
  'checker-app-pending': { group: 'App Merchants', title: 'Checker App Pending', source: 'app', queue: 'pending' },
  'returned-app-merchants': { group: 'App Merchants', title: 'Returned App Merchants', source: 'app', queue: 'returned' },
}

function firstOf(screen: string, reqs: ReturnType<typeof useMerchantRequests>[0]) {
  const c = QUEUES[screen]
  return c ? reqs.find((r) => r.source === c.source && r.queue === c.queue && r.status === 'Pending')?.id ?? null : null
}

export const args = {
  screen: 'checker-pending',
  openFirstReview: false,
}

export const argTypes = {
  screen: { control: 'select', options: ['checker-pending', 'checker-returned', 'pay-pending', 'returned-app-merchants', 'checker-app-pending'] },
  openFirstReview: { control: 'boolean' },
}
