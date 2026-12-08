import React, { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'
import { twMerge } from 'tailwind-merge'
import { Button, Checkbox, Field, Input, Modal, ReadField, Select, TextArea } from './ui'
import { SCHEMES, acquirersLabel, natureLabel, readValue, type Attribute, type LegacyPending, type ProductCode } from './onboarding'
import { findSic, searchSic, sicLabel, SIC_CODES } from './sicCatalogue'
import type { MerchantForm } from './workflow'

const controlCls = 'h-8 w-full min-w-0 rounded-sm border border-line-strong bg-white px-2.5 text-[12px] text-ink outline-none transition-[border-color,box-shadow] duration-150 focus:border-brand focus:ring-2 focus:ring-brand/15'

/** "Scheme" — multi-select dropdown over the five acquiring schemes. */
export function SchemeSelector({ value, onChange, error, pending, onDropPending, legacyScheme, label = 'Scheme', placeholder = 'Select Scheme', className }: {
  value: string[]; onChange: (next: string[]) => void; error?: string; pending?: LegacyPending; onDropPending?: (k: keyof LegacyPending) => void
  legacyScheme?: string; label?: string; placeholder?: string; className?: string
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc) }
  }, [open])
  const toggle = (s: string) => onChange(value.includes(s) ? value.filter((x) => x !== s) : SCHEMES.filter((x) => x === s || value.includes(x)))
  const shown = SCHEMES.filter((s) => value.includes(s)).join(', ')
  return (
    <Field label={label} required error={error} className={className}>
      <div ref={box} className="relative min-w-0">
        <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}
          className={twMerge(controlCls, 'flex items-center justify-between gap-2 pr-2 text-left', error && 'border-danger', open && 'border-brand ring-2 ring-brand/15')}>
          <span className={twMerge('truncate', !shown && 'text-faint')}>{shown || placeholder}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted" />
        </button>
        {open && (
          <ul role="listbox" aria-multiselectable="true" className="absolute left-0 right-0 top-full z-30 mt-1 rounded-sm border border-line-strong bg-white py-1 shadow-lg">
            {SCHEMES.map((s) => {
              const on = value.includes(s)
              return (
                <li key={s} role="option" aria-selected={on}>
                  <button type="button" onClick={() => toggle(s)} className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-[12px] text-ink hover:bg-brand-soft">
                    <span className={twMerge('grid h-3.5 w-3.5 shrink-0 place-items-center rounded-[3px] border', on ? 'border-brand bg-brand text-white' : 'border-line-strong bg-white')}>
                      {on && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                    </span>
                    {s}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      {pending?.card && (
        <p className="text-[11px] text-[#7a5212]">
          Recorded as <b>{legacyScheme || 'POS'}</b> before card schemes were recorded. Select the card scheme(s){onDropPending && <>, or <button type="button" className="font-medium text-brand hover:underline" onClick={() => onDropPending('card')}>remove card acceptance</button></>}.
        </p>
      )}
      {pending?.qr && (
        <p className="text-[11px] text-[#7a5212]">
          Recorded as <b>{legacyScheme || 'Soundbox'}</b> without a recorded QR scheme. Select RAAST-QR{onDropPending && <>, or <button type="button" className="font-medium text-brand hover:underline" onClick={() => onDropPending('qr')}>remove QR acceptance</button></>}.
        </p>
      )}
    </Field>
  )
}

/** Input masks for identity fields: CNIC 00000-0000000-0, mobile 11 digits. */
function mask(attr: Attribute, raw: string): string {
  if (attr.validator === 'cnic') {
    const d = raw.replace(/\D/g, '').slice(0, 13)
    return [d.slice(0, 5), d.slice(5, 12), d.slice(12)].filter(Boolean).join('-')
  }
  if (attr.validator === 'mobile') return raw.replace(/\D/g, '').slice(0, 11)
  if (attr.validator === 'phone') return raw.replace(/\D/g, '').slice(0, 15)
  return raw
}

/** One editable attribute, rendered by its data type. */
export function AttributeInput({ attr, form, onChange, error, locked: lockedProp, onLookup, busy }: {
  attr: Attribute; form: MerchantForm; onChange: (key: string, value: string) => void; error?: string; locked?: boolean; onLookup?: (key: string) => void
  /** A simulated lookup is filling this field. */
  busy?: boolean
}) {
  const locked = lockedProp || attr.readOnly
  const v = readValue(form, attr.key)
  const set = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => onChange(attr.key, mask(attr, e.target.value))
  const span = attr.span === 2 ? 'md:col-span-2' : undefined
  const req = attr.mandatory && attr.type !== 'boolean'
  let control: React.ReactNode
  switch (attr.type) {
    case 'boolean': control = <YesNoRadios name={attr.key} value={v === 'true'} onChange={(b) => onChange(attr.key, b ? 'true' : 'false')} />; break
    case 'yesno': control = (
      <div className="relative min-w-0">
        <select value={v === 'true' ? 'true' : 'false'} onChange={(e) => onChange(attr.key, e.target.value)} aria-label={attr.label} disabled={locked} className={twMerge(controlCls, 'appearance-none pr-7')}>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </select>
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
      </div>
    ); break
    case 'paymentMethods': control = <PaymentMethods value={v} options={attr.options ?? []} onChange={(x) => onChange(attr.key, x)} invalid={!!error} />; break
    case 'sic': control = <SicSelect value={v} legacy={form.sicCode ? '' : form.nature} onChange={(code) => onChange(attr.key, code)} invalid={!!error} placeholder={attr.placeholder} label={attr.label} />; break
    case 'select': {
      // A stored value that is no longer an option stays visible (marked) rather than being silently remapped.
      const legacy = v && attr.options && !attr.options.includes(v)
      control = <Select options={legacy ? [...attr.options!, v] : attr.options ?? []} placeholder={attr.placeholder} value={v} onChange={set} invalid={!!error} disabled={locked} aria-label={attr.label} />
      break
    }
    case 'textarea': control = <TextArea value={v} onChange={set} placeholder={attr.placeholder} disabled={locked} aria-label={attr.label} className={error ? 'border-danger' : undefined} />; break
    case 'lookup': control = (
      <div className="flex gap-1.5">
        <Input readOnly value={v} placeholder={attr.placeholder} aria-label={attr.label} />
        <Button variant="outline" onClick={() => onLookup?.(attr.key)}>Browse Parent Merchants</Button>
      </div>
    ); break
    default: control = (
      <Input type={attr.type === 'email' ? 'email' : attr.type} value={v} onChange={set} invalid={!!error} placeholder={busy ? 'Fetching account title…' : attr.placeholder} disabled={locked} readOnly={attr.readOnly} aria-label={attr.label} aria-busy={busy || undefined}
        min={attr.type === 'number' ? 0 : undefined} inputMode={attr.validator === 'cnic' || attr.validator === 'mobile' || attr.validator === 'phone' ? 'numeric' : undefined} />
    )
  }
  return <Field label={attr.label} required={req} error={error} className={span}>{control}</Field>
}

/** Payment Methods: a summary with Configure (Maker) and View controls. Stored as `|`-separated names. */
export function PaymentMethods({ value, options, onChange, invalid }: { value: string; options: string[]; onChange?: (v: string) => void; invalid?: boolean }) {
  const chosen = value ? value.split('|').filter(Boolean) : []
  const [mode, setMode] = useState<'configure' | 'view' | null>(null)
  const [draft, setDraft] = useState<string[]>(chosen)
  const open = (m: 'configure' | 'view') => { setDraft(chosen); setMode(m) }
  return (
    <div className={twMerge('flex flex-wrap items-center justify-between gap-2 rounded-sm border bg-white px-2.5 py-1.5', invalid ? 'border-danger' : 'border-line-strong')}>
      <span className={twMerge('min-w-0 text-[12px]', chosen.length ? 'text-ink' : 'text-faint')}>
        {chosen.length ? `${chosen.length} configured: ${chosen.join(', ')}` : 'No payment methods configured'}
      </span>
      <span className="flex shrink-0 gap-1.5">
        {onChange && <Button size="sm" onClick={() => open('configure')}>Configure</Button>}
        <Button size="sm" variant="outline" onClick={() => open('view')}>View</Button>
      </span>
      <Modal open={mode === 'configure'} title="Configure Payment Methods" onClose={() => setMode(null)} width="max-w-md"
        footer={<><Button variant="ghost" onClick={() => setMode(null)}>Cancel</Button><Button onClick={() => { onChange?.(options.filter((o) => draft.includes(o)).join('|')); setMode(null) }}>Save</Button></>}>
        <div className="flex flex-col gap-2">
          {options.map((o) => <Checkbox key={o} label={o} checked={draft.includes(o)} onChange={(c) => setDraft(c ? [...draft, o] : draft.filter((x) => x !== o))} />)}
        </div>
      </Modal>
      <Modal open={mode === 'view'} title="Payment Methods" onClose={() => setMode(null)} width="max-w-md" footer={<Button variant="ghost" onClick={() => setMode(null)}>Close</Button>}>
        {chosen.length
          ? <ul className="list-disc space-y-1 pl-5 text-[12px] text-ink">{chosen.map((c) => <li key={c}>{c}</li>)}</ul>
          : <p className="text-[12px] text-muted">No payment methods configured yet.</p>}
      </Modal>
    </div>
  )
}

/** Searchable single-select over the SIC catalogue: type a code or words from the industry description. */
export function SicSelect({ value, onChange, legacy, invalid, placeholder = 'Search SIC code or industry', label = 'SIC code' }: {
  value: string; onChange: (code: string) => void; legacy?: string; invalid?: boolean; placeholder?: string; label?: string
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [hi, setHi] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const selected = findSic(value)
  const { results, total } = searchSic(q, 60)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) { setOpen(false); setQ('') } }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])
  useEffect(() => { list.current?.querySelector(`[data-i="${hi}"]`)?.scrollIntoView({ block: 'nearest' }) }, [hi])
  const pick = (code: string) => { onChange(code); setOpen(false); setQ(''); setHi(0) }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setHi((h) => Math.min(results.length - 1, h + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(0, h - 1)) }
    else if (e.key === 'Enter' && open && results[hi]) { e.preventDefault(); pick(results[hi].code) }
    else if (e.key === 'Escape') { setOpen(false); setQ('') }
  }
  const display = open ? q : selected ? sicLabel(selected) : ''
  return (
    <div ref={box} className="relative min-w-0">
      <div className="relative">
        <input role="combobox" aria-expanded={open} aria-autocomplete="list" aria-label={label} value={display}
          placeholder={selected ? sicLabel(selected) : legacy ? `${legacy} (no SIC code) — search to select` : placeholder}
          onFocus={() => { setOpen(true); setHi(0) }} onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0) }} onKeyDown={onKey}
          className={twMerge(controlCls, 'pr-7 placeholder:text-faint', invalid && 'border-danger', legacy && !selected && 'placeholder:text-[#7a5212]')} />
        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
      </div>
      {open && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1 rounded-sm border border-line-strong bg-white shadow-lg">
          <ul ref={list} role="listbox" className="thin-scroll max-h-64 overflow-y-auto py-1">
            {results.map((e, i) => (
              <li key={e.code} role="option" aria-selected={e.code === value} data-i={i}>
                <button type="button" onMouseDown={(ev) => ev.preventDefault()} onClick={() => pick(e.code)} onMouseEnter={() => setHi(i)}
                  className={twMerge('flex w-full items-baseline gap-2 px-2.5 py-1.5 text-left text-[12px] text-ink', i === hi && 'bg-brand-soft', e.code === value && 'font-medium text-brand')}>
                  <span className="w-9 shrink-0 font-mono text-[11.5px] text-muted">{e.code}</span>
                  <span className="min-w-0">{e.description}</span>
                </button>
              </li>
            ))}
            {!results.length && <li className="px-2.5 py-2 text-[12px] text-muted">No SIC code matches “{q}”.</li>}
          </ul>
        </div>
      )}
    </div>
  )
}

function YesNoRadios({ value, onChange, name }: { value: boolean; onChange: (v: boolean) => void; name: string }) {
  return (
    <div className="flex h-8 items-center gap-4 text-[12px]">
      {[true, false].map((b) => (
        <label key={String(b)} className="flex cursor-pointer items-center gap-1.5">
          <input type="radio" name={name} checked={value === b} onChange={() => onChange(b)} className="accent-brand" />
          {b ? 'Yes' : 'No'}
        </label>
      ))}
    </div>
  )
}

/** One attribute, read-only (Checker). */
export function AttributeRead({ attr, form, highlight }: { attr: Attribute; form: MerchantForm; highlight?: boolean }) {
  const v = readValue(form, attr.key)
  const legacy = attr.type === 'select' && v && attr.options && !attr.options.includes(v)
  const shown = attr.type === 'sic' ? natureLabel(form)
    : attr.type === 'boolean' || attr.type === 'yesno' ? (v === 'true' ? 'Yes' : 'No')
    : attr.type === 'number' && attr.key === 'revenue' && v ? Number(v).toLocaleString('en-PK')
      : attr.key === 'midValue' && !v ? 'Auto-generated on approval'
        : legacy ? `${v} (legacy value)` : v
  if (attr.type === 'paymentMethods') {
    return <div className="sm:col-span-2 lg:col-span-3"><div className="mb-0.5 text-[11px] text-muted">{attr.label}</div><PaymentMethods value={v} options={attr.options ?? []} /></div>
  }
  return (
    <div className={attr.span === 2 ? 'sm:col-span-2' : undefined}>
      <ReadField label={attr.label} value={attr.key === 'iban' ? <span className="font-mono">{shown}</span> : highlight ? <span className="text-danger">{shown}</span> : shown} />
    </div>
  )
}

/** Read-only scheme summary for review screens. */
export function SchemeSummary({ form, productCode }: { form: MerchantForm; productCode: ProductCode }) {
  const sel = form.schemes ?? []
  return (
    <div className="flex min-w-0 flex-col gap-1 sm:col-span-2">
      <span className="text-[11px] text-muted">Scheme · product code <b className="font-medium text-ink">{productCode}</b></span>
      <div className="flex flex-wrap gap-1.5">
        {sel.map((s) => <span key={s} className="rounded-sm border border-brand/25 bg-brand-soft px-2 py-0.5 text-[11.5px] font-medium text-brand">{s}</span>)}
        {form.legacyPending?.card && <span className="rounded-sm border border-amber/50 bg-[#fff7e8] px-2 py-0.5 text-[11.5px] text-[#7a5212]">POS · card brands not recorded</span>}
        {form.legacyPending?.qr && <span className="rounded-sm border border-amber/50 bg-[#fff7e8] px-2 py-0.5 text-[11.5px] text-[#7a5212]">Soundbox · QR scheme not recorded</span>}
        {!sel.length && !form.legacyPending && <span className="text-[12px] font-medium text-ink">{acquirersLabel(form) || '—'}</span>}
      </div>
      {form.legacyScheme && <span className="text-[10.5px] text-muted">Originally recorded as “{form.legacyScheme}”</span>}
    </div>
  )
}
