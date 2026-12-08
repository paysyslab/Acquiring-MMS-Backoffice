import React from 'react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { MerchantWizard } from './components/MerchantWizard'
import { ViewMerchants } from './components/ViewMerchants'
import { ReturnedMerchants } from './components/ReturnedMerchants'
import { VerificationFailed } from './components/VerificationFailed'
import { MposDevices, MposInventoryImport, MposTaggingImport } from './components/Mpos'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function MerchantManagement(props: Props) {
  const { onNavigate, onLogout } = props
  const [screen, nav] = useScreen(props.screen, args.screen, 'merchant', onNavigate)
  const step = props.wizardStep ?? args.wizardStep
  return (
    <Shell screen={screen} onNavigate={nav} onLogout={onLogout}>
      {screen === 'add-merchant' && <MerchantWizard key="add" initialStep={step - 1} onDone={() => nav('view-merchants')} />}
      {screen === 'view-merchants' && <ViewMerchants />}
      {screen === 'returned-merchants' && <ReturnedMerchants />}
      {screen === 'verification-failed' && <VerificationFailed />}
      {screen === 'mpos-devices' && <MposDevices />}
      {screen === 'mpos-inventory' && <MposInventoryImport />}
      {screen === 'mpos-tagging' && <MposTaggingImport />}
    </Shell>
  )
}

export const args = {
  screen: 'add-merchant',
  wizardStep: 1,
}

export const argTypes = {
  screen: {
    control: 'select',
    options: ['add-merchant', 'view-merchants', 'returned-merchants', 'verification-failed', 'mpos-devices', 'mpos-inventory', 'mpos-tagging'],
  },
  wizardStep: { control: 'radio', options: [1, 2, 3] },
}
