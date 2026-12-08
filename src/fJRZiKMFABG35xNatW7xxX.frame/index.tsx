import React from 'react'
import { Shell } from '../shared/mms/Shell'
import { useScreen } from '../shared/mms/useScreen'
import { AdminScreen } from './components/AdminScreen'
import type { EntityKey } from '../shared/mms/admin'

type Props = Partial<typeof args> & { onNavigate?: (screen: string) => void; onLogout?: () => void }

/** Admin and Checker screens for the configurable admin modules; the screen key carries entity and view. */
export default function Administration(props: Props) {
  const [screen, nav] = useScreen(props.screen, args.screen, ['admin', 'c-admin'], props.onNavigate)
  const [entity, view] = screen.split('-') as [EntityKey, 'add' | 'view' | 'returned' | 'checker']
  return (
    <Shell screen={screen} onNavigate={nav} onLogout={props.onLogout}>
      <AdminScreen key={screen} entity={entity} view={view} onNavigate={nav} />
    </Shell>
  )
}

export const args = {
  screen: 'aggregator-add',
}

export const argTypes = {
  screen: {
    control: 'select',
    options: [
      'aggregator-add', 'aggregator-view', 'aggregator-returned', 'limit-add', 'limit-view', 'limit-returned',
      'city-add', 'city-view', 'city-returned', 'user-add', 'user-view', 'user-returned', 'role-add', 'role-view', 'role-returned',
      'bin-add', 'bin-view', 'bin-returned', 'tax-add', 'tax-view', 'tax-returned',
      'aggregator-checker', 'limit-checker', 'city-checker', 'user-checker', 'role-checker', 'bin-checker', 'tax-checker',
    ],
  },
}
