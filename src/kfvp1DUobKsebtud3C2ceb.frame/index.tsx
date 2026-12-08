import React from 'react'
import { twMerge } from 'tailwind-merge'
import { Shell } from '../shared/mms/Shell'
import { groupsFor, ADMIN_HOME } from '../shared/mms/nav'
import { useAdminCounts } from '../shared/mms/admin'

type Props = { onNavigate?: (screen: string) => void; onLogout?: () => void }

/** Admin dashboard: the eight Admin modules. Returned tiles carry the count waiting for correction. */
export default function AdminHome({ onNavigate, onLogout }: Props) {
  const { tiles, awaiting, returned } = useAdminCounts()
  return (
    <Shell screen={ADMIN_HOME} onNavigate={onNavigate} onLogout={onLogout}>
      <div className="flex flex-col gap-6 pb-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h1 className="text-[15px] font-medium text-ink">Admin Dashboard</h1>
          <p className="text-[12px] text-muted">
            <b className={twMerge('text-[15px] font-medium', returned > 0 ? 'text-danger' : 'text-brand')}>{returned}</b> returned for correction
            <span className="mx-2 text-faint">·</span>
            <b className="text-[15px] font-medium text-ink">{awaiting}</b> awaiting Checker
          </p>
        </div>
        {groupsFor('admin').map((g) => (
          <section key={g.key}>
            <div className="mb-2.5 flex items-center gap-3">
              <h2 className="shrink-0 text-[11px] font-medium uppercase tracking-wide text-[#3d5470]">{g.title}</h2>
              <span className="h-px flex-1 bg-line-strong" />
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {g.tiles.map((t) => {
                const isReturned = t.key.endsWith('-returned')
                const n = tiles[t.key] ?? 0
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => onNavigate?.(t.key)}
                    className="relative flex h-[92px] flex-col items-center justify-center gap-2 rounded-sm border border-line bg-white px-2 text-center transition-[border-color,background-color] duration-150 hover:border-icon/60 hover:bg-[#fbfcfe]"
                  >
                    {n > 0 && (
                      <span
                        title={isReturned ? `${n} returned by Checker` : `${n} awaiting Checker`}
                        className={twMerge('absolute right-1.5 top-1.5 min-w-5 rounded-full px-1.5 text-[10px] font-medium leading-[18px]', isReturned ? 'bg-danger-soft text-danger' : 'bg-workspace text-muted')}
                      >{n}</span>
                    )}
                    <t.icon className="h-6 w-6 text-icon" strokeWidth={1.4} />
                    <span className="text-[11px] leading-snug text-ink">{t.label}</span>
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </div>
    </Shell>
  )
}
