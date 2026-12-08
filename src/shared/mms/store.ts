import { useCallback, useSyncExternalStore } from 'react'

/**
 * Demo store shared by every screen and both roles (Maker and Checker).
 * Values live in memory for as long as the prototype is open, so they survive
 * logout / login and role switches, and are mirrored to sessionStorage so a
 * reload of the same browser tab keeps them too. Nothing leaves the browser.
 */
const PREFIX = 'bahl-mms:v2:'
const values = new Map<string, unknown>()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }

function storage(): Storage | null {
  try { return typeof window !== 'undefined' ? window.sessionStorage : null } catch { return null }
}

function ensure<T>(key: string, initial: T | (() => T)) {
  if (values.has(key)) return
  const raw = storage()?.getItem(PREFIX + key)
  if (raw != null) {
    try { values.set(key, JSON.parse(raw)); return } catch { /* fall through to seed */ }
  }
  values.set(key, typeof initial === 'function' ? (initial as () => T)() : initial)
}

function write(key: string, value: unknown) {
  values.set(key, value)
  try { storage()?.setItem(PREFIX + key, JSON.stringify(value)) } catch { /* quota / sandbox: memory still holds it */ }
}

/** Read a value outside React (seeding it if needed). */
export function getValue<T>(key: string, initial: T | (() => T)): T {
  ensure(key, initial)
  return values.get(key) as T
}

/** Update a value outside React and notify every screen using it. */
export function setValue<T>(key: string, initial: T | (() => T), next: T | ((prev: T) => T)) {
  ensure(key, initial)
  const prev = values.get(key) as T
  write(key, typeof next === 'function' ? (next as (p: T) => T)(prev) : next)
  emit()
}

export function usePersistent<T>(key: string, initial: T | (() => T)) {
  ensure(key, initial)
  const value = useSyncExternalStore(subscribe, () => { ensure(key, initial); return values.get(key) as T }, () => values.get(key) as T)
  const set = useCallback((next: T | ((prev: T) => T)) => {
    const prev = values.get(key) as T
    write(key, typeof next === 'function' ? (next as (p: T) => T)(prev) : next)
    emit()
  }, [key])
  return [value, set] as const
}

/** Clears every demo record (both roles) back to its seed data. */
export function resetDemoData() {
  const s = storage()
  if (s) {
    for (let i = s.length - 1; i >= 0; i--) {
      const k = s.key(i)
      if (k && k.startsWith(PREFIX)) s.removeItem(k)
    }
  }
  values.clear()
  emit()
}
