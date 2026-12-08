import React, { useRef, useState } from 'react'
import { Eye, FileText, RefreshCw, Trash2, Upload } from 'lucide-react'
import { Button, Confirm, IconAction, Modal, ReadField, Status } from './ui'

import { DOC_TYPES, REQUIRED_DOCS, type MerchantDoc } from './docTypes'
export { DOC_TYPES, REQUIRED_DOCS, missingDocs, type MerchantDoc } from './docTypes'
const ACCEPT = ['application/pdf', 'image/jpeg', 'image/png']
const MAX = 5 * 1024 * 1024

type Props = {
  docs: MerchantDoc[]; onChange?: (docs: MerchantDoc[]) => void; uploadedBy?: string; error?: string; title?: string
  /** Document types that apply (defaults to the general list). */
  types?: string[]
  /** Mandatory types among them (defaults to the general mandatory list). */
  required?: string[]
}

/** Upload / view / replace / remove merchant documents. Read-only when no onChange is given. */
export function DocumentsPanel({ docs, onChange, uploadedBy = 'test.maker', error, title = 'Documents', types = DOC_TYPES, required = REQUIRED_DOCS }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [target, setTarget] = useState<string>('')
  const [view, setView] = useState<MerchantDoc | null>(null)
  const [remove, setRemove] = useState<MerchantDoc | null>(null)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const ro = !onChange

  const pick = (type: string) => { setTarget(type); setMsg(null); input.current?.click() }
  const accept = (file: File) => {
    if (!ACCEPT.includes(file.type) && !/\.(pdf|jpe?g|png)$/i.test(file.name)) return setMsg({ tone: 'err', text: `${file.name}: only PDF, JPG or PNG files are accepted.` })
    if (file.size > MAX) return setMsg({ tone: 'err', text: `${file.name}: file is larger than 5 MB.` })
    const base: MerchantDoc = { id: `D${Date.now()}`, type: target, name: file.name, size: file.size, mime: file.type || 'application/octet-stream', uploadedOn: new Date().toLocaleString('en-GB'), uploadedBy }
    const commit = (d: MerchantDoc) => {
      const replaced = docs.some((x) => x.type === target)
      onChange!([...docs.filter((x) => x.type !== target), d])
      setMsg({ tone: 'ok', text: `${target} ${replaced ? 'replaced' : 'uploaded'}: ${file.name}` })
    }
    if (file.type.startsWith('image/') && file.size < 200 * 1024 && typeof FileReader !== 'undefined') {
      const r = new FileReader()
      r.onload = () => commit({ ...base, preview: String(r.result) })
      r.onerror = () => commit(base)
      r.readAsDataURL(file)
    } else commit(base)
  }

  return (
    <section className="rounded-sm border border-line">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-[#fafbf9] px-3 py-2">
        <h4 className="text-[12px] font-medium text-ink">{title}</h4>
        <span className="text-[10.5px] text-muted">PDF, JPG or PNG · max 5 MB · required: {required.join(', ') || 'none'}</span>
      </div>
      <input ref={input} type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png" data-testid="doc-input"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) accept(f); e.target.value = '' }} />
      <ul className="divide-y divide-line">
        {[...types, ...docs.map((d) => d.type).filter((t) => !types.includes(t))].map((t) => {
          const d = docs.find((x) => x.type === t)
          const req = required.includes(t)
          if (ro && !d && !req) return null
          return (
            <li key={t} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-[12px]">
              <FileText className="h-4 w-4 shrink-0 text-icon" />
              <span className="min-w-[180px] flex-1 text-ink">{t}{req && <span className="ml-0.5 text-danger">*</span>}</span>
              {d ? <span className="min-w-0 max-w-[220px] truncate text-muted" title={d.name}>{d.name} · {fmtSize(d.size)}</span> : <Status value={req ? 'Missing' : 'Not provided'} />}
              <span className="flex items-center gap-1">
                {d && <IconAction title={`View ${t}`} onClick={() => setView(d)}><Eye className="h-3.5 w-3.5" /></IconAction>}
                {!ro && (d
                  ? <>
                      <IconAction title={`Replace ${t}`} tone="teal" onClick={() => pick(t)}><RefreshCw className="h-3.5 w-3.5" /></IconAction>
                      <IconAction title={`Remove ${t}`} tone="danger" onClick={() => setRemove(d)}><Trash2 className="h-3.5 w-3.5" /></IconAction>
                    </>
                  : <Button size="sm" variant="outline" onClick={() => pick(t)} aria-label={`Upload ${t}`}><Upload className="h-3 w-3" />Upload</Button>)}
              </span>
            </li>
          )
        })}
      </ul>
      {msg && <p role={msg.tone === 'err' ? 'alert' : 'status'} className={`border-t border-line px-3 py-1.5 text-[11px] ${msg.tone === 'err' ? 'text-danger' : 'text-[#0b6e64]'}`}>{msg.text}</p>}
      {error && <p role="alert" className="border-t border-line px-3 py-1.5 text-[11px] text-danger">{error}</p>}

      <Modal open={!!view} onClose={() => setView(null)} title={view?.type ?? ''} width="max-w-lg" footer={<Button variant="ghost" onClick={() => setView(null)}>Close</Button>}>
        {view && (
          <div className="flex flex-col gap-3">
            {view.preview
              ? <img src={view.preview} alt={view.name} className="max-h-[320px] w-full rounded-sm border border-line object-contain" />
              : <div className="grid h-32 place-items-center rounded-sm border border-dashed border-line-strong bg-[#fafbf9] text-[11px] text-muted"><span className="flex flex-col items-center gap-1"><FileText className="h-6 w-6 text-icon" />Preview not available for this file type</span></div>}
            <div className="grid grid-cols-2 gap-3">
              <ReadField label="File name" value={view.name} />
              <ReadField label="Size" value={fmtSize(view.size)} />
              <ReadField label="Uploaded on" value={view.uploadedOn} />
              <ReadField label="Uploaded by" value={view.uploadedBy} />
            </div>
          </div>
        )}
      </Modal>
      <Confirm open={!!remove} title="Remove document" tone="danger" confirmLabel="Remove" message={<>Remove <b>{remove?.name}</b> ({remove?.type})?</>}
        onCancel={() => setRemove(null)}
        onConfirm={() => { onChange!(docs.filter((x) => x.id !== remove!.id)); setMsg({ tone: 'ok', text: `${remove!.type} removed.` }); setRemove(null) }} />
    </section>
  )
}

const fmtSize = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
