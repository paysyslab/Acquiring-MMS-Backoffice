import { useEffect, useState } from 'react'
import { roleOf, screensOf, type ModuleKey } from './nav'

/** Keeps a module frame's current sub-screen, following the prototype when it drives it. */
export function useScreen(screenProp: string | undefined, fallback: string, module: ModuleKey | ModuleKey[], onNavigate?: (s: string) => void) {
  const own = screensOf(module)
  const initial = screenProp && own.includes(screenProp) ? screenProp : fallback
  const [cur, setCur] = useState(initial)
  useEffect(() => { if (screenProp && own.includes(screenProp)) setCur(screenProp) }, [screenProp])
  const nav = (s: string) => {
    // A frame shared by two roles (Admin and Checker) never switches its viewer into the other role's screens.
    if (own.includes(s) && roleOf(s) === roleOf(cur)) setCur(s)
    onNavigate?.(s)
  }
  return [cur, nav] as const
}
