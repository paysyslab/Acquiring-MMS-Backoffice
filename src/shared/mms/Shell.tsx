import React, { createContext, useContext, useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Menu, ChevronDown, LogOut, User, UserCog, KeyRound, ShieldCheck, DatabaseBackup } from 'lucide-react'
import { twMerge } from 'tailwind-merge'
import { Logo } from './Logo'
import { HomeIcon, findTile, groupsFor, isHomeScreen, roleOf, type Role } from './nav'
import { resetDemoData } from './store'
import { ADMIN_USER, CHECKER_USER, MAKER_USER } from './workflow'
import type { LucideIcon } from 'lucide-react'

type Props = {
  screen: string
  onNavigate?: (screen: string) => void
  onLogout?: () => void
  children: React.ReactNode
}

export const SessionRole = createContext<Role | null>(null)

export const BreadcrumbNavigation = createContext<{ home: () => void; group: () => void } | null>(null)

export function Shell({ screen, onNavigate, onLogout, children }: Props) {
  const [railHidden, setRailHidden] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [drawer, setDrawer] = useState<string | null>(null)
  const reduce = useReducedMotion()
  const [userOpen, setUserOpen] = useState(false)
  const sessionRole = useContext(SessionRole)
  const role = sessionRole ?? roleOf(screen)
  const groups = groupsFor(role)
  const user = role === 'checker' ? CHECKER_USER : role === 'admin' ? ADMIN_USER : MAKER_USER
  const roleLabel = role === 'checker' ? 'Checker' : role === 'admin' ? 'Admin' : 'Maker'
  const RoleIcon = role === 'checker' ? ShieldCheck : role === 'admin' ? UserCog : User
  const [resetDone, setResetDone] = useState(false)
  const activeGroup = isHomeScreen(screen) ? 'home' : findTile(screen)?.group.key
  const [groupLanding, setGroupLanding] = useState(false)
  const group = findTile(screen)?.group
  const go = (s: string) => { setGroupLanding(false); setMobileOpen(false); setDrawer(null); onNavigate?.(s) }
  const drawerGroup = groups.find((g) => g.key === drawer)
  useEffect(() => {
    if (!drawer) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawer])
  const openGroup = () => { if (group) setGroupLanding(true) }

  return (
    <div className="flex h-screen min-h-[600px] flex-col bg-workspace text-ink">
      {/* Top bar */}
      <header className="relative z-30 flex h-11 shrink-0 items-center border-b border-line bg-white px-3">
        <button
          type="button"
          aria-label="Toggle menu"
          onClick={() => { setRailHidden(!railHidden); setMobileOpen(!mobileOpen); setDrawer(null) }}
          className="grid h-8 w-8 place-items-center rounded-sm text-icon hover:bg-workspace"
        >
          <Menu className="h-[18px] w-[18px]" />
        </button>
        <div className="absolute left-1/2 flex -translate-x-1/2 items-center gap-2"><button type="button" onClick={() => go('home')}><Logo size="sm" /></button></div>
        <div className="relative ml-auto">
          <button type="button" onClick={() => setUserOpen(!userOpen)} className="flex items-center gap-2 rounded-sm px-1.5 py-1 hover:bg-workspace">
            <span className="hidden text-right leading-tight sm:block">
              <span className="block text-[11px] font-medium text-ink">{user}</span>
              <span className={twMerge('block text-[10px]', role === 'checker' ? 'font-medium text-[#8a6412]' : role === 'admin' ? 'font-medium text-brand' : 'text-muted')}>{roleLabel}</span>
            </span>
            <span className={twMerge('grid h-7 w-7 place-items-center rounded-full', role === 'checker' ? 'bg-[#fbf1d9] text-[#8a6412]' : 'bg-brand-soft text-icon')}><RoleIcon className="h-4 w-4" /></span>
            <ChevronDown className="h-3.5 w-3.5 text-muted" />
          </button>
          {userOpen && <div className="fixed inset-0 z-0" onClick={() => setUserOpen(false)} />}
          {userOpen && (
            <div className="absolute right-0 top-10 z-10 w-48 rounded-sm border border-line bg-white py-1 text-[12px] shadow-lg">
              <div className="border-b border-line px-3 py-2 text-[11px] text-muted">Signed in as <span className="font-medium text-ink">{user}</span><span className="block">Role: {roleLabel}</span></div>
              <button type="button" onClick={() => setUserOpen(false)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-workspace"><KeyRound className="h-3.5 w-3.5 text-icon" />Change Password</button>
              <button type="button" onClick={() => { resetDemoData(); setResetDone(true); setTimeout(() => setResetDone(false), 2200); setUserOpen(false) }} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-workspace"><DatabaseBackup className="h-3.5 w-3.5 text-icon" />Reset test data</button>
              <button type="button" onClick={() => { setUserOpen(false); onLogout?.() }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-danger hover:bg-workspace"><LogOut className="h-3.5 w-3.5" />Logout</button>
            </div>
          )}
          {resetDone && <div role="status" className="absolute right-0 top-10 z-10 whitespace-nowrap rounded-sm border border-teal/40 bg-teal-soft px-3 py-2 text-[11px] text-[#0b6e64] shadow">Test data has been reset</div>}
        </div>
      </header>
      {role === 'checker' && (
        <div className="shrink-0 border-b border-[#ecd9a8] bg-[#fdf7e6] px-3 py-1 text-center text-[10.5px] text-[#7a5a12]">Checker workspace</div>
      )}
      {role === 'admin' && (
        <div className="shrink-0 border-b border-line bg-brand-soft px-3 py-1 text-center text-[10.5px] text-brand">Admin workspace</div>
      )}

      <div className="relative flex min-h-0 flex-1">
        {(mobileOpen || drawer) && <div className={twMerge('fixed inset-0 top-11 z-10', mobileOpen ? 'bg-black/30 md:bg-transparent' : '')} onClick={() => { setMobileOpen(false); setDrawer(null) }} />}
        {/* Rail */}
        <nav
          className={twMerge(
            'thin-scroll z-20 w-[112px] shrink-0 flex-col overflow-y-auto border-r border-line bg-white',
            mobileOpen ? 'fixed bottom-0 left-0 top-11 flex md:static' : 'hidden',
            railHidden ? 'md:hidden' : 'md:flex',
          )}
        >
          <RailItem label="Home" icon={HomeIcon} active={activeGroup === 'home'} open={false} onClick={() => go('home')} />
          {groups.map((g) => (
            <RailItem key={g.key} label={g.title} icon={g.icon} active={activeGroup === g.key} open={drawer === g.key}
              onClick={() => setDrawer(drawer === g.key ? null : g.key)} />
          ))}
        </nav>

        {/* Drawer of the chosen group's screens */}
        <AnimatePresence>
          {drawerGroup && (
            <motion.aside
              key={drawerGroup.key}
              aria-label={`${drawerGroup.title} menu`}
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: -8 }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
              className="thin-scroll fixed bottom-0 left-[112px] top-11 z-20 w-[min(300px,calc(100vw-112px))] overflow-y-auto border-r border-line bg-white py-1 shadow-[6px_0_16px_-8px_rgba(0,0,0,0.18)] md:absolute md:top-0"
            >
              {drawerGroup.tiles.map((t) => (
                <button key={t.key} type="button" onClick={() => go(t.key)}
                  className={twMerge('flex w-full items-center gap-4 px-5 py-3 text-left text-[13px] transition-colors duration-150',
                    t.key === screen ? 'bg-brand-soft/70 text-brand' : 'text-ink hover:bg-workspace')}>
                  <t.icon className={twMerge('h-[18px] w-[18px] shrink-0', t.key === screen ? 'text-brand' : 'text-faint')} strokeWidth={1.4} />
                  <span className="min-w-0">{t.label}</span>
                </button>
              ))}
            </motion.aside>
          )}
        </AnimatePresence>

        <main className="thin-scroll min-w-0 flex-1 overflow-y-auto">
          <BreadcrumbNavigation.Provider value={{ home: () => go('home'), group: openGroup }}>
            <div className="mx-auto max-w-[1400px] p-3 sm:p-5">
              {groupLanding && group ? (
                <section>
                  <nav aria-label="Breadcrumb" className="mb-1 text-[11px] text-muted">
                    <button type="button" onClick={() => go('home')} className="hover:text-brand hover:underline focus-visible:outline-brand">Home</button>
                    <span className="mx-1 text-faint">/</span><span aria-current="page" className="text-ink">{group.title}</span>
                  </nav>
                  <h1 className="mb-4 text-[15px] font-medium text-ink">{group.title}</h1>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                    {group.tiles.map(({key, label, icon: Icon}) => (
                      <button key={key} type="button" onClick={() => go(key)} className="flex min-h-[100px] flex-col items-center justify-center gap-2 border border-line bg-white p-3 text-center text-[11px] text-ink hover:border-brand hover:bg-brand-soft focus-visible:outline-brand">
                        <Icon className="h-6 w-6 text-icon" strokeWidth={1.6} />{label}
                      </button>
                    ))}
                  </div>
                </section>
              ) : children}
            </div>
          </BreadcrumbNavigation.Provider>
        </main>
      </div>
    </div>
  )
}

function RailItem({ label, icon: Icon, active, open, onClick }: { label: string; icon: LucideIcon; active: boolean; open: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      title={label}
      aria-expanded={label === 'Home' ? undefined : open}
      onClick={onClick}
      className={twMerge(
        'relative flex min-h-[92px] w-full shrink-0 flex-col items-center justify-center gap-2 border-b border-line px-2 py-3 text-center transition-colors duration-150',
        open ? 'bg-workspace' : 'hover:bg-workspace',
      )}
    >
      {active && <span className="absolute bottom-3 left-0 top-3 w-[4px] rounded-r-full bg-brand" />}
      <Icon className={twMerge('h-7 w-7 shrink-0', active ? 'text-brand' : 'text-ink')} strokeWidth={1.3} />
      <span className={twMerge('text-[11px] leading-tight', active ? 'text-brand' : 'text-ink')}>{label}</span>
    </button>
  )
}
