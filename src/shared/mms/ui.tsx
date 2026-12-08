import React, { useContext, useMemo, useState } from 'react'
import { BreadcrumbNavigation } from './Shell'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown, ChevronLeft, ChevronRight, Search, RotateCcw, X, UploadCloud, Download, FileSpreadsheet, Info, Check } from 'lucide-react'
import { twMerge } from 'tailwind-merge'

const EASE = [0.23, 1, 0.32, 1] as const

/* ---------- Page chrome ---------- */

export function PageHeader({ group, title, inferred, actions }: { group: string; title: string; inferred?: boolean; actions?: React.ReactNode }) {
  const navigation = useContext(BreadcrumbNavigation)
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div className="min-w-0">
        <nav aria-label="Breadcrumb" className="text-[11px] text-muted">
          <button type="button" onClick={navigation?.home} disabled={!navigation} className="hover:text-brand hover:underline focus-visible:outline-brand">Home</button>
          <span className="mx-1 text-faint">/</span>
          <button type="button" onClick={navigation?.group} disabled={!navigation} className="hover:text-brand hover:underline focus-visible:outline-brand">{group}</button>
          <span className="mx-1 text-faint">/</span>
          <span aria-current="page" className="text-ink">{title}</span>
        </nav>
        <h1 className="mt-0.5 text-[15px] font-medium text-ink">{title}</h1>
      </div>
      {actions}
    </div>
  )
}

export function Panel({ title, actions, children, className, bodyClassName }: { title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={twMerge('rounded-sm border border-line bg-white', className)}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          <h2 className="text-[13px] font-medium text-ink">{title}</h2>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={twMerge('p-4', bodyClassName)}>{children}</div>
    </section>
  )
}

/* ---------- Form controls ---------- */

export function Field({ label, required, error, children, className }: { label: string; required?: boolean; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={twMerge('flex min-w-0 flex-col gap-1', className)}>
      <span className="text-[11px] font-medium text-muted">
        {label}
        {required && <span className="ml-0.5 text-danger">*</span>}
      </span>
      {children}
      {error && <span className="text-[11px] text-danger">{error}</span>}
    </div>
  )
}

const controlCls =
  'h-8 w-full min-w-0 rounded-sm border border-line-strong bg-white px-2.5 text-[12px] text-ink placeholder:text-faint outline-none transition-[border-color,box-shadow] duration-150 focus:border-brand focus:ring-2 focus:ring-brand/15 disabled:bg-workspace disabled:text-muted'

export function Input({ invalid, className, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  return <input {...props} className={twMerge(controlCls, invalid && 'border-danger focus:border-danger focus:ring-danger/15', className)} />
}

export function TextArea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={twMerge(controlCls, 'h-auto min-h-[64px] py-1.5', className)} />
}

export function Select({ options, groups, placeholder = 'Select', invalid, className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { options: string[]; groups?: { label: string; options: string[] }[]; placeholder?: string; invalid?: boolean }) {
  return (
    <div className="relative min-w-0">
      <select {...props} className={twMerge(controlCls, 'appearance-none pr-7', invalid && 'border-danger', className)}>
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
        {groups?.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.options.map((o) => <option key={o} value={o}>{o}</option>)}
          </optgroup>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
    </div>
  )
}

export function YesNo({ value, onChange, name }: { value: boolean; onChange: (v: boolean) => void; name: string }) {
  return (
    <div className="flex h-8 items-center gap-4 text-[12px]">
      {[true, false].map((v) => (
        <label key={String(v)} className="flex cursor-pointer items-center gap-1.5">
          <input type="radio" name={name} checked={value === v} onChange={() => onChange(v)} className="accent-brand" />
          {v ? 'Yes' : 'No'}
        </label>
      ))}
    </div>
  )
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px]" onClick={(e) => e.stopPropagation()}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-3.5 w-3.5 accent-brand" />
      {label}
    </label>
  )
}

/* ---------- Buttons ---------- */

type BtnVariant = 'primary' | 'outline' | 'teal' | 'danger' | 'ghost' | 'link'
export function Button({ variant = 'primary', size = 'md', className, children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' }) {
  const v: Record<BtnVariant, string> = {
    primary: 'bg-brand text-white hover:bg-brand-dark border border-brand',
    outline: 'bg-white text-brand border border-brand/60 hover:bg-brand-soft',
    teal: 'bg-teal text-white border border-teal hover:bg-[#0b8579]',
    danger: 'bg-danger text-white border border-danger hover:bg-[#b83434]',
    ghost: 'bg-white text-muted border border-line-strong hover:bg-workspace',
    link: 'text-brand hover:underline border border-transparent px-0',
  }
  const s = size === 'sm' ? 'h-6 px-2 text-[11px] gap-1' : 'h-8 px-3.5 text-[12px] gap-1.5'
  return (
    <button
      type="button"
      {...props}
      className={twMerge(
        'inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50',
        v[variant], s, className,
      )}
    >
      {children}
    </button>
  )
}

/* ---------- Filters ---------- */

export function FilterPanel({ title = 'Search Filters', children, onSearch, onReset, defaultOpen = true, extra }: { title?: string; children: React.ReactNode; onSearch?: () => void; onReset?: () => void; defaultOpen?: boolean; extra?: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="rounded-sm border border-line bg-white">
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between px-4 py-2.5 text-left">
        <span className="text-[13px] font-medium text-ink">{title}</span>
        <ChevronDown className={twMerge('h-4 w-4 text-muted transition-transform duration-200 ease-out', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="border-t border-line px-4 pb-4 pt-3">
          <div className="flex flex-col gap-4 lg:flex-row">
            <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{children}</div>
            {extra}
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={onReset}><RotateCcw className="h-3.5 w-3.5" />Reset</Button>
            <Button onClick={onSearch}><Search className="h-3.5 w-3.5" />Search</Button>
          </div>
        </div>
      )}
    </section>
  )
}

/* ---------- Table ---------- */

export type Column<T> = { key: string; label: string; render?: (row: T, i: number) => React.ReactNode; className?: string }

export function DataTable<T extends Record<string, any>>({
  columns, rows, rowKey, selectable, selected, onSelectedChange, emptyText = 'No records found', pageSize = 10, minWidth = 900, title, actions,
}: {
  columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; selectable?: boolean; selected?: string[]; onSelectedChange?: (keys: string[]) => void
  emptyText?: string; pageSize?: number; minWidth?: number; title?: React.ReactNode; actions?: React.ReactNode
}) {
  const [page, setPage] = useState(0)
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const current = Math.min(page, pages - 1)
  const slice = useMemo(() => rows.slice(current * pageSize, current * pageSize + pageSize), [rows, current, pageSize])
  const sel = selected ?? []
  const allOnPage = slice.length > 0 && slice.every((r) => sel.includes(rowKey(r)))
  const toggleAll = () => {
    const keys = slice.map(rowKey)
    onSelectedChange?.(allOnPage ? sel.filter((k) => !keys.includes(k)) : Array.from(new Set([...sel, ...keys])))
  }
  return (
    <section className="rounded-sm border border-line bg-white">
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          <h2 className="text-[13px] font-medium text-ink">{title}</h2>
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </div>
      )}
      <div className="thin-scroll overflow-x-auto">
        <table className="w-full border-collapse text-[11.5px]" style={{ minWidth }}>
          <thead>
            <tr className="bg-[#f7f9fb] text-left text-muted">
              {selectable && (
                <th className="w-8 border-b border-line px-3 py-2"><input type="checkbox" className="accent-brand" checked={allOnPage} onChange={toggleAll} /></th>
              )}
              {columns.map((c) => (
                <th key={c.key} className={twMerge('whitespace-nowrap border-b border-line px-3 py-2 font-medium', c.className)}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.length === 0 && (
              <tr>
                <td colSpan={columns.length + (selectable ? 1 : 0)} className="px-3 py-10 text-center text-[12px] text-faint">{emptyText}</td>
              </tr>
            )}
            {slice.map((r, i) => {
              const k = rowKey(r)
              const isSel = sel.includes(k)
              return (
                <tr key={k} className={twMerge('border-b border-line last:border-b-0 hover:bg-[#f9fafc]', isSel && 'bg-brand-soft/60 hover:bg-brand-soft/60')}>
                  {selectable && (
                    <td className="px-3 py-2"><input type="checkbox" className="accent-brand" checked={isSel} onChange={() => onSelectedChange?.(isSel ? sel.filter((x) => x !== k) : [...sel, k])} /></td>
                  )}
                  {columns.map((c) => (
                    <td key={c.key} className={twMerge('whitespace-nowrap px-3 py-2 text-ink', c.className)}>
                      {c.render ? c.render(r, current * pageSize + i) : String(r[c.key] ?? '—')}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2 text-[11px] text-muted">
        <span>
          {rows.length === 0 ? 'Showing 0 of 0' : `Showing ${current * pageSize + 1}–${Math.min(rows.length, (current + 1) * pageSize)} of ${rows.length}`}
          {selectable && sel.length > 0 && <span className="ml-2 text-brand">· {sel.length} selected</span>}
        </span>
        <div className="flex items-center gap-1">
          <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)} className="grid h-6 w-6 place-items-center rounded-sm border border-line disabled:opacity-40"><ChevronLeft className="h-3.5 w-3.5" /></button>
          {Array.from({ length: pages }).slice(0, 5).map((_, p) => (
            <button key={p} type="button" onClick={() => setPage(p)} className={twMerge('h-6 min-w-6 rounded-sm border px-1.5', p === current ? 'border-brand bg-brand text-white' : 'border-line bg-white')}>{p + 1}</button>
          ))}
          <button type="button" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} className="grid h-6 w-6 place-items-center rounded-sm border border-line disabled:opacity-40"><ChevronRight className="h-3.5 w-3.5" /></button>
        </div>
      </div>
    </section>
  )
}

export function Status({ value }: { value: string }) {
  const v = value.toLowerCase()
  const tone =
    /active|approved|success|paid|completed|settled|verified|accepted|recovered/.test(v) && !/inactive|unsettled/.test(v) ? 'bg-teal-soft text-teal'
      : /unsettled/.test(v) ? 'bg-[#fff4e0] text-amber'
      : /reject|fail|block|returned|declined|error/.test(v) ? 'bg-danger-soft text-danger'
        : /pending|progress|process|initiated/.test(v) ? 'bg-[#fff4e0] text-amber'
          : 'bg-workspace text-muted'
  return <span className={twMerge('inline-flex rounded-sm px-1.5 py-0.5 text-[10.5px] font-medium', tone)}>{value}</span>
}

/* ---------- Overlays ---------- */

export function Modal({ open, title, onClose, children, footer, width = 'max-w-2xl' }: { open: boolean; title: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; width?: string }) {
  const reduce = useReducedMotion()
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0b1a2c]/45 p-3 pt-[6vh] sm:p-6 sm:pt-[8vh]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease: EASE }} onMouseDown={onClose}>
          <motion.div
            role="dialog"
            className={twMerge('w-full rounded-sm bg-white shadow-xl', width)}
            initial={reduce ? false : { opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.2, ease: EASE }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h3 className="text-[13px] font-medium text-ink">{title}</h3>
              <button type="button" onClick={onClose} className="text-muted hover:text-ink" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            <div className="max-h-[70vh] overflow-y-auto p-4">{children}</div>
            {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-4 py-3">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Drawer({ open, title, onClose, children, footer, width = 'sm:max-w-md' }: { open: boolean; title: React.ReactNode; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; width?: string }) {
  const reduce = useReducedMotion()
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex justify-end bg-[#0b1a2c]/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: EASE }} onMouseDown={onClose}>
          <motion.aside
            className={twMerge('flex h-full w-full flex-col bg-white shadow-xl', width)}
            initial={reduce ? { opacity: 0 } : { x: '100%' }} animate={reduce ? { opacity: 1 } : { x: 0 }} exit={reduce ? { opacity: 0 } : { x: '100%' }}
            transition={{ duration: 0.26, ease: EASE }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h3 className="text-[12px] font-bold tracking-wide text-brand">{title}</h3>
              <button type="button" onClick={onClose} className="text-muted hover:text-ink" aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{children}</div>
            {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-4 py-3">{footer}</div>}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Confirm({ open, title = 'Confirmation', message, onConfirm, onCancel, confirmLabel = 'Confirm', cancelLabel = 'Cancel', tone = 'primary' }: { open: boolean; title?: string; message: React.ReactNode; onConfirm: () => void; onCancel: () => void; confirmLabel?: string; cancelLabel?: string; tone?: 'primary' | 'danger' }) {
  return (
    <Modal open={open} title={title} onClose={onCancel} width="max-w-sm" footer={<><Button variant="ghost" onClick={onCancel}>{cancelLabel}</Button><Button variant={tone} onClick={onConfirm}>{confirmLabel}</Button></>}>
      <p className="text-[12px] leading-relaxed text-ink">{message}</p>
    </Modal>
  )
}

/* ---------- Misc ---------- */

export const fmtNum = (n: number) => n.toLocaleString('en-PK')

/** Builds a demo CSV template in the browser and downloads it. No network request. */
export function downloadTemplate(filename: string, headers: string[], sample?: string[]) {
  try {
    const csv = [headers.join(','), ...(sample ? [sample.join(',')] : [])].join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch {
    /* sandboxed preview may block downloads; the notice still confirms */
  }
}

export function Tabs({ tabs, value, onChange }: { tabs: string[]; value: string; onChange: (t: string) => void }) {
  return (
    <div className="flex gap-0 overflow-x-auto border-b border-line">
      {tabs.map((t) => (
        <button key={t} type="button" onClick={() => onChange(t)} className={twMerge('-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-[12px] font-medium transition-colors duration-150', value === t ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink')}>{t}</button>
      ))}
    </div>
  )
}

export function UploadZone({ fileName, onFile, hint = 'Supported formats: .xlsx, .csv (max 5 MB)', onTemplate, compact }: { fileName?: string; onFile: (name: string, file?: File) => void; hint?: string; onTemplate?: () => void; compact?: boolean }) {
  const [over, setOver] = useState(false)
  return (
    <div className="flex flex-col gap-2">
      <label
        onDragOver={(e) => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) onFile(f.name, f) }}
        className={twMerge('flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-sm border border-dashed px-4 text-center transition-colors duration-150', compact ? 'py-5' : 'py-10', over ? 'border-brand bg-brand-soft' : 'border-line-strong bg-[#fafbfc] hover:bg-brand-soft/50')}
      >
        <input type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f.name, f); e.target.value = '' }} />
        {fileName ? (
          <>
            <FileSpreadsheet className="h-7 w-7 text-teal" />
            <span className="text-[12px] font-medium text-ink">{fileName}</span>
            <span className="text-[11px] text-muted">Click to replace file</span>
          </>
        ) : (
          <>
            <UploadCloud className="h-7 w-7 text-icon" strokeWidth={1.5} />
            <span className="text-[12px] text-ink">Drag & drop file here or <span className="font-medium text-brand">browse</span></span>
            <span className="text-[11px] text-faint">{hint}</span>
          </>
        )}
      </label>
      {onTemplate && (
        <button type="button" onClick={onTemplate} className="inline-flex items-center gap-1 self-start text-[11px] font-medium text-teal hover:underline">
          <Download className="h-3.5 w-3.5" />Download Template (.xlsx)
        </button>
      )}
    </div>
  )
}

/** `compact` keeps only the current step's label below very wide screens, for flows with many steps. */
export function Stepper({ steps, current, onStep, compact }: { steps: string[]; current: number; onStep?: (i: number) => void; compact?: boolean }) {
  return (
    <div className="flex items-center">
      {steps.map((s, i) => (
        <React.Fragment key={s}>
          <button type="button" title={s} aria-current={i === current ? 'step' : undefined} onClick={() => onStep?.(i)} disabled={!onStep || i > current} className="flex min-w-0 items-center gap-2 disabled:cursor-default">
            <span className={twMerge('grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[11px] font-medium', i < current ? 'border-teal bg-teal text-white' : i === current ? 'border-brand bg-brand text-white' : 'border-line-strong bg-white text-muted')}>
              {i < current ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span className={twMerge('hidden whitespace-nowrap text-[12px] sm:inline', compact && i !== current && 'sm:hidden 2xl:inline', i === current ? 'font-medium text-ink' : 'text-muted')}>{s}</span>
          </button>
          {i < steps.length - 1 && <span className={twMerge('mx-3 h-px flex-1', i < current ? 'bg-teal' : 'bg-line-strong')} />}
        </React.Fragment>
      ))}
    </div>
  )
}

export function Notice({ tone = 'success', children, onClose }: { tone?: 'success' | 'error' | 'info'; children: React.ReactNode; onClose?: () => void }) {
  const t = tone === 'success' ? 'border-teal/40 bg-teal-soft text-[#0b6e64]' : tone === 'error' ? 'border-danger/40 bg-danger-soft text-danger' : 'border-brand/30 bg-brand-soft text-brand'
  return (
    <div className={twMerge('flex items-start justify-between gap-3 rounded-sm border px-3 py-2 text-[12px]', t)}>
      <span>{children}</span>
      {onClose && <button type="button" onClick={onClose} aria-label="Dismiss"><X className="h-3.5 w-3.5" /></button>}
    </div>
  )
}

export function ReadField({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="mt-0.5 truncate text-[12px] font-medium text-ink">{value || '—'}</div>
    </div>
  )
}

export function IconAction({ title, onClick, children, tone = 'brand' }: { title: string; onClick?: () => void; children: React.ReactNode; tone?: 'brand' | 'teal' | 'danger' }) {
  const c = tone === 'teal' ? 'text-teal hover:bg-teal-soft' : tone === 'danger' ? 'text-danger hover:bg-danger-soft' : 'text-brand hover:bg-brand-soft'
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick} className={twMerge('grid h-6 w-6 place-items-center rounded-sm transition-colors duration-150', c)}>
      {children}
    </button>
  )
}

/** Downloads rows as a CSV file built in the browser. Returns false if the browser blocks it. */
export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): boolean {
  const q = (v: string | number) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
  try {
    const csv = [headers.map(q).join(','), ...rows.map((r) => r.map(q).join(','))].join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url; a.download = filename
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return true
  } catch { return false }
}
