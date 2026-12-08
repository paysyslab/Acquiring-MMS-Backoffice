import React from 'react'
import { Field, TextArea } from './ui'

/** Small donut chart used at the top right of Checker queues. Pure SVG, no library. */
export function QueuePie({ segments, title }: { segments: { label: string; value: number; color: string }[]; title: string }) {
  const total = segments.reduce((s, x) => s + x.value, 0)
  const r = 26
  const c = 2 * Math.PI * r
  let offset = 0
  return (
    <figure className="flex items-center gap-3 rounded-sm border border-line bg-white px-3 py-2" aria-label={title}>
      <svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label={`${title}: ${segments.map((s) => `${s.label} ${s.value}`).join(', ')}`}>
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--color-line)" strokeWidth="10" />
        {total > 0 && segments.filter((s) => s.value > 0).map((s) => {
          const len = (s.value / total) * c
          const el = <circle key={s.label} cx="32" cy="32" r={r} fill="none" stroke={s.color} strokeWidth="10" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} transform="rotate(-90 32 32)" />
          offset += len
          return el
        })}
        <text x="32" y="35" textAnchor="middle" className="fill-ink text-[12px] font-medium">{total}</text>
      </svg>
      <figcaption className="flex flex-col gap-0.5 text-[10.5px]">
        <span className="font-medium text-ink">{title}</span>
        {segments.map((s) => (
          <span key={s.label} className="flex items-center gap-1.5 text-muted">
            <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: s.color }} />
            {s.label} <span className="font-medium text-ink">{s.value}</span>
          </span>
        ))}
      </figcaption>
    </figure>
  )
}

export const PIE = { pending: '#006B3F', flagged: '#d23f3f', done: '#b88620', other: '#96a49a' }

/** Decision radios + comments. Comments are required for anything but approval. */
export function DecisionFields<D extends string>({
  name, options, value, onChange, comment, onComment, approveValue, commentLabel = 'Comments', error, disabled, audience = 'Maker',
}: {
  name: string; options: D[]; value: D | ''; onChange: (d: D) => void; comment: string; onComment: (c: string) => void
  approveValue: D; commentLabel?: string; error?: string; disabled?: boolean
  /** Who submitted the request and will read the comments. */
  audience?: 'Maker' | 'Admin'
}) {
  const required = !!value && value !== approveValue
  return (
    <div className="flex flex-col gap-3">
      <Field label="Decision" required>
        <div role="radiogroup" className="flex flex-wrap gap-x-5 gap-y-2 py-1 text-[12px]">
          {options.map((o) => (
            <label key={o} className="flex cursor-pointer items-center gap-1.5">
              <input type="radio" name={name} disabled={disabled} checked={value === o} onChange={() => onChange(o)} className="accent-brand" />
              {o}
            </label>
          ))}
        </div>
      </Field>
      <Field label={commentLabel} required={required}>
        <TextArea disabled={disabled} value={comment} onChange={(e) => onComment(e.target.value)} placeholder={required ? `Required — this is shown to the ${audience}` : 'Optional'} />
      </Field>
      {error && <p role="alert" className="text-[11px] text-danger">{error}</p>}
    </div>
  )
}

