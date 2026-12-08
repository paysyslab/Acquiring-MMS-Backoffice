import React from 'react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { P2MTxns, P2MRejected, P2MRejReturned } from './components/P2M'
import { GenerateQr } from './components/GenerateQr'
import { ManualSettlements } from './components/ManualSettlements'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function QrOperations(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, 'qr', props.onNavigate)
  return (
    <Shell screen={screen} onNavigate={nav} onLogout={props.onLogout}>
      {screen === 'p2m-txns' && <P2MTxns />}
      {screen === 'p2m-rejected' && <P2MRejected />}
      {screen === 'p2m-rej-returned' && <P2MRejReturned />}
      {screen === 'generate-qr' && <GenerateQr />}
      {screen === 'manual-settlements' && <ManualSettlements />}
    </Shell>
  )
}

export const args = {
  screen: 'p2m-txns',
}

export const argTypes = {
  screen: { control: 'select', options: ['p2m-txns', 'p2m-rejected', 'p2m-rej-returned', 'generate-qr', 'manual-settlements'] },
}
