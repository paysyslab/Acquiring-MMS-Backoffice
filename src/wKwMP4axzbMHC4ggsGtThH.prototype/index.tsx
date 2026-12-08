import React, { useState } from 'react'
import { SessionRole } from '../shared/mms/Shell'

import Login from '../nrYWPLjz6nbMEdmBhqPje6.frame'
import Home from '../aUSCAL3jmrpggND3HuRKHh.frame'
import MerchantManagement from '../gVvuNAd9f7SmhZwdxgeXKW.frame'
import AppMerchants from '../j1L5STG51jXXoDtZbYcD55.frame'
import BulkOperations from '../qKddgmSJUdC1Qozpy8TheW.frame'
import TerminalManagement from '../vLZZvcrcLsmzyZFAwd18Zq.frame'
import QrOperations from '../neaMwW9NuaYsRmn2jqUfH2.frame'
import SoundboxManagement from '../jA16pzTQjmwXHdNqA9fJYp.frame'
import MdrManagement from '../hUaRTMQUEdAv2pXmhzGvAK.frame'
import DiscountManagement from '../vzFcQDKaV3YNjaFa52eFsA.frame'
import RefundShortcharge from '../gnDfG5ARZeFrEy6DNd5CiL.frame'
import VoidTransaction from '../exYqedmT2gqxbBMQBaMQfw.frame'
import SalesRepresentative from '../qf5BMoPyDP35fKKAyB6BUJ.frame'
import ManualClearing from '../nBLzE59a332WYDsc3sJe5N.frame'
import TransactionMonitoring from '../hLiDzxjRL9zJwJaGkLBDbP.frame'
import RecoveryModule from '../kCeN8jn5ayq1u1R8E8FEo2.frame'
import CheckerHome from '../dpkp1tpuaRJ7TQkt7TzJtv.frame'
import AdminHome from '../kfvp1DUobKsebtud3C2ceb.frame'
import CheckerMerchantReview from '../nG68GyDokwivXxdqsZCe6M.frame'
import CheckerBulkReview from '../uz5XDQUxsLamfjoVxBF3mp.frame'
import CheckerDeviceReview from '../aTVdEsUkqExzKptrLrRbVX.frame'
import CheckerPricingReview from '../gV5nxWPrNQUqUrN46z1up4.frame'
import CheckerTransactionReview from '../kCtNtkQW9njbUjXUefPKBP.frame'
import CheckerOperationsReview from '../ghHS1Lt8jnAarrDMpbUAb8.frame'
import Administration from '../fJRZiKMFABG35xNatW7xxX.frame'
import PosDisputeManagement from '../b7qx65z9azSiYcNrJzufrU.frame'
import { ADMIN_HOME, CHECKER_HOME, HOME_OF, canOpen, findTile, isHomeScreen, roleOf, type Role } from '../shared/mms/nav'

const LOGIN = 'nrYWPLjz6nbMEdmBhqPje6'
const HOME = 'aUSCAL3jmrpggND3HuRKHh'
const C_HOME = 'dpkp1tpuaRJ7TQkt7TzJtv'
const A_HOME = 'kfvp1DUobKsebtud3C2ceb'
const HOME_FRAME: Record<Role, string> = { maker: HOME, checker: C_HOME, admin: A_HOME }

/** The size every frame draws at, unless one exports its own. */
export const viewport = 'web'

type ScreenProps = { screen?: string; onNavigate: (s: string) => void; onLogout: () => void }
const MODULES: Record<string, { frame: string; C: React.ComponentType<ScreenProps>; first: string }> = {
  merchant: { frame: 'gVvuNAd9f7SmhZwdxgeXKW', C: MerchantManagement, first: 'add-merchant' },
  'app-merchants': { frame: 'j1L5STG51jXXoDtZbYcD55', C: AppMerchants, first: 'maker-pending' },
  bulk: { frame: 'qKddgmSJUdC1Qozpy8TheW', C: BulkOperations, first: 'bulk-onboarding' },
  terminal: { frame: 'vLZZvcrcLsmzyZFAwd18Zq', C: TerminalManagement, first: 'add-view-terminal' },
  qr: { frame: 'neaMwW9NuaYsRmn2jqUfH2', C: QrOperations, first: 'p2m-txns' },
  soundbox: { frame: 'jA16pzTQjmwXHdNqA9fJYp', C: SoundboxManagement, first: 'soundbox-inventory' },
  mdr: { frame: 'hUaRTMQUEdAv2pXmhzGvAK', C: MdrManagement, first: 'mdr-profile' },
  discount: { frame: 'vzFcQDKaV3YNjaFa52eFsA', C: DiscountManagement, first: 'create-campaign' },
  refund: { frame: 'gnDfG5ARZeFrEy6DNd5CiL', C: RefundShortcharge, first: 'refund' },
  void: { frame: 'exYqedmT2gqxbBMQBaMQfw', C: VoidTransaction, first: 'initiate-void' },
  'sales-rep': { frame: 'qf5BMoPyDP35fKKAyB6BUJ', C: SalesRepresentative, first: 'add-representative' },
  clearing: { frame: 'nBLzE59a332WYDsc3sJe5N', C: ManualClearing, first: 'initiate-clearing' },
  monitoring: { frame: 'hLiDzxjRL9zJwJaGkLBDbP', C: TransactionMonitoring, first: 'pos-trans-status' },
  recovery: { frame: 'kCeN8jn5ayq1u1R8E8FEo2', C: RecoveryModule, first: 'initiate-recovery' },
  // Checker modules
  'c-merchant': { frame: 'nG68GyDokwivXxdqsZCe6M', C: CheckerMerchantReview, first: 'checker-pending' },
  'c-app-merchants': { frame: 'nG68GyDokwivXxdqsZCe6M', C: CheckerMerchantReview, first: 'checker-pending' },
  'c-bulk': { frame: 'uz5XDQUxsLamfjoVxBF3mp', C: CheckerBulkReview, first: 'review-merchant-files' },
  'c-terminal': { frame: 'aTVdEsUkqExzKptrLrRbVX', C: CheckerDeviceReview, first: 'checker-review-terminal' },
  'c-soundbox': { frame: 'aTVdEsUkqExzKptrLrRbVX', C: CheckerDeviceReview, first: 'checker-review-terminal' },
  'c-mdr': { frame: 'gV5nxWPrNQUqUrN46z1up4', C: CheckerPricingReview, first: 'mdr-inbox' },
  'c-discount': { frame: 'gV5nxWPrNQUqUrN46z1up4', C: CheckerPricingReview, first: 'mdr-inbox' },
  'c-qr': { frame: 'kCtNtkQW9njbUjXUefPKBP', C: CheckerTransactionReview, first: 'checker-p2m-rejected' },
  'c-refund': { frame: 'kCtNtkQW9njbUjXUefPKBP', C: CheckerTransactionReview, first: 'checker-p2m-rejected' },
  'c-void': { frame: 'ghHS1Lt8jnAarrDMpbUAb8', C: CheckerOperationsReview, first: 'void-pending' },
  'c-sales-rep': { frame: 'ghHS1Lt8jnAarrDMpbUAb8', C: CheckerOperationsReview, first: 'void-pending' },
  'c-clearing': { frame: 'ghHS1Lt8jnAarrDMpbUAb8', C: CheckerOperationsReview, first: 'void-pending' },
  'c-recovery': { frame: 'ghHS1Lt8jnAarrDMpbUAb8', C: CheckerOperationsReview, first: 'void-pending' },
  // Admin modules (Admin creates/updates/resubmits; Checker decides from c-admin / c-dispute)
  admin: { frame: 'fJRZiKMFABG35xNatW7xxX', C: Administration, first: 'aggregator-add' },
  'c-admin': { frame: 'fJRZiKMFABG35xNatW7xxX', C: Administration, first: 'aggregator-checker' },
  dispute: { frame: 'b7qx65z9azSiYcNrJzufrU', C: PosDisputeManagement, first: 'dispute-search' },
  'c-dispute': { frame: 'b7qx65z9azSiYcNrJzufrU', C: PosDisputeManagement, first: 'dispute-checker' },
}
type Props = { start?: string }

export default function Prototype({ start }: Props) {
  const [role, setRole] = useState<Role>(() => roleOf(firstScreen(start)))
  const [route, setRoute] = useState<{ frame: string; screen: string }>(() => ({ frame: start ?? LOGIN, screen: firstScreen(start) }))
  const home = (r: Role) => ({ frame: HOME_FRAME[r], screen: HOME_OF[r] })

  const navigate = (screen: string) => {
    // Any home link goes to the signed-in role's own dashboard.
    if (isHomeScreen(screen)) return setRoute(home(role))
    // Admin may also open all Maker screens; Checker remains separate.
    if (!canOpen(role, screen)) return
    const mod = findTile(screen)?.group.module
    const m = mod && MODULES[mod]
    if (m) setRoute({ frame: m.frame, screen })
  }
  const logout = () => setRoute({ frame: LOGIN, screen: '' })
  const login = (r: Role) => {
    setRole(r)
    setRoute(home(r))
  }

  if (route.frame === LOGIN) return <Login onLogin={login} />
  // Route guard at render: whatever the route holds, a screen outside the role falls back to its dashboard.
  const allowed = canOpen(role, route.screen)
  const frame = allowed ? route.frame : HOME_FRAME[role]
  const entry = Object.values(MODULES).find((m) => m.frame === frame)
  return <SessionRole.Provider value={role}>{frame === C_HOME ? <CheckerHome onNavigate={navigate} onLogout={logout} /> : frame === A_HOME ? <AdminHome onNavigate={navigate} onLogout={logout} /> : allowed && entry ? <entry.C screen={route.screen || undefined} onNavigate={navigate} onLogout={logout} /> : <Home onNavigate={navigate} onLogout={logout} />}</SessionRole.Provider>
}

function firstScreen(frame?: string): string {
  if (frame === C_HOME) return CHECKER_HOME
  if (frame === A_HOME) return ADMIN_HOME
  const entry = Object.values(MODULES).find((m) => m.frame === frame)
  return entry ? entry.first : 'home'
}
