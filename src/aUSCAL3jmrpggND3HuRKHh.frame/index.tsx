import React from 'react'
import { Shell } from '../shared/mms/Shell'
import { groupsFor } from '../shared/mms/nav'

type Props = { onNavigate?: (screen: string) => void; onLogout?: () => void }

export default function Home({ onNavigate, onLogout }: Props) {
  return (
    <Shell screen="home" onNavigate={onNavigate} onLogout={onLogout}>
      <div className="flex flex-col gap-6 pb-6">
        {groupsFor('maker').map((g) => (
          <section key={g.key}>
            <div className="mb-2.5 flex items-center gap-3">
              <h2 className="shrink-0 text-[11px] font-medium uppercase tracking-wide text-[#3d5470]">{g.title}</h2>
              <span className="h-px flex-1 bg-line-strong" />
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {g.tiles.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => onNavigate?.(t.key)}
                  className="flex h-[92px] flex-col items-center justify-center gap-2 rounded-sm border border-line bg-white px-2 text-center transition-[border-color,background-color] duration-150 hover:border-icon/60 hover:bg-[#fbfcfe]"
                >
                  <t.icon className="h-6 w-6 text-icon" strokeWidth={1.4} />
                  <span className="text-[11px] leading-snug text-ink">{t.label}</span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Shell>
  )
}
