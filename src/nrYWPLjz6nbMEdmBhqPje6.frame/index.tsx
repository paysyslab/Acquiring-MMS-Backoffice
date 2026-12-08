import React, { useState } from 'react'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { Logo } from '../shared/mms/Logo'

type Role = 'maker' | 'checker' | 'admin'
type Props = Partial<typeof args> & { onLogin?: (role: Role) => void }

export default function Login(props: Props) {
  const { state, userId, onLogin } = { ...args, ...props }
  const [uid, setUid] = useState(userId)
  const [pwd, setPwd] = useState('')
  const [show, setShow] = useState(false)
  const [phase, setPhase] = useState<'idle' | 'error' | 'loading' | 'forgot'>(state === 'error' ? 'error' : state === 'loading' ? 'loading' : 'idle')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const role = USERS[uid.trim().toLowerCase()]
    if (!role || pwd !== TEST_PASS) { setPhase('error'); return }
    setPhase('loading')
    setTimeout(() => onLogin?.(role), 500)
  }

  return (
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden p-4 font-sans">
      <img src={BG} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-[#003d25]/35" />

      <div className="relative grid w-full max-w-[860px] overflow-hidden rounded-md shadow-2xl md:grid-cols-[1.1fr_1fr]">
        {/* Left: monument panel */}
        <div className="relative hidden min-h-[480px] md:block">
          <img src={MINAR} alt="Minar-e-Pakistan, Lahore" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-[#004b2f]/45" />
          <div className="absolute inset-x-0 bottom-0 p-8">
            <p className="text-[28px] font-light leading-tight text-white">Open Digital<br />Acquiring Suite</p>
            <div className="mt-3 h-0.5 w-10 bg-[#C89B2B]" />
          </div>
        </div>

        {/* Right: login form */}
        <div className="flex flex-col justify-center bg-white/85 px-7 py-9 backdrop-blur-md sm:px-10">
          <div className="mb-6 flex justify-center"><Logo size="lg" /></div>
          <p className="mb-5 text-center text-[13px] font-light text-brand md:hidden">Open Digital Acquiring Suite</p>
          <h1 className="mb-5 text-[20px] font-medium text-ink">Login</h1>

          {phase === 'forgot' ? (
            <div className="flex flex-col gap-4">
              <p className="text-[12px] leading-relaxed text-muted">Password resets are handled by your branch administrator. Please contact them to reset your credentials.</p>
              <button type="button" onClick={() => setPhase('idle')} className="h-10 rounded-full bg-brand text-[12px] font-medium tracking-wider text-white hover:bg-brand-dark">BACK TO LOGIN</button>
            </div>
          ) : (
            <form onSubmit={submit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-muted">User ID</span>
                <input value={uid} onChange={(e) => { setUid(e.target.value); setPhase('idle') }} placeholder="Enter User ID" className="h-9 border-0 border-b border-line-strong bg-transparent px-0.5 text-[13px] outline-none focus:border-brand" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-muted">Password</span>
                <span className="relative">
                  <input type={show ? 'text' : 'password'} value={pwd} onChange={(e) => { setPwd(e.target.value); setPhase('idle') }} placeholder="Enter Password" className="h-9 w-full border-0 border-b border-line-strong bg-transparent px-0.5 pr-8 text-[13px] outline-none focus:border-brand" />
                  <button type="button" onClick={() => setShow(!show)} aria-label="Show password" className="absolute right-0 top-1/2 -translate-y-1/2 text-muted">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                </span>
              </label>
              {phase === 'error' && <p role="alert" className="text-[11px] text-danger">Invalid User ID or Password.</p>}
              <button type="button" onClick={() => setPhase('forgot')} className="self-end text-[11px] text-brand hover:underline">Forgot password?</button>
              <button type="submit" disabled={phase === 'loading'} className="mt-1 flex h-10 items-center justify-center gap-2 rounded-full bg-brand text-[12px] font-medium tracking-wider text-white transition-colors duration-150 hover:bg-brand-dark disabled:opacity-80">
                {phase === 'loading' && <Loader2 className="h-4 w-4 animate-spin" />}LOGIN
              </button>
              <div className="rounded-sm border border-line bg-white/70 p-2.5">
                <p className="mb-2 text-[10.5px] font-medium text-muted">Test accounts · click to fill</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {TEST_ACCOUNTS.map((a) => {
                    const active = uid.trim().toLowerCase() === a.user
                    return (
                      <button key={a.user} type="button" onClick={() => { setUid(a.user); setPwd(TEST_PASS); setPhase('idle') }}
                        className={`flex min-w-0 flex-col items-start rounded-sm border px-2 py-1.5 text-left transition-colors duration-150 ${active ? 'border-brand bg-brand-soft' : 'border-line-strong bg-white hover:border-brand/60'}`}>
                        <span className={`text-[11px] font-medium ${active ? 'text-brand' : 'text-ink'}`}>{a.role}</span>
                        <span className="max-w-full truncate font-mono text-[10px] text-muted">{a.user}</span>
                        <span className="max-w-full truncate font-mono text-[10px] text-muted">{TEST_PASS}</span>
                      </button>
                    )
                  })}
                </div>
                <p className="mt-2 text-center text-[10px] text-faint">Test credentials only · transactions are simulated</p>
              </div>
            </form>
          )}
        </div>
      </div>
    </main>
  )
}

export const args = {
  state: 'default',
  userId: '',
}

export const argTypes = {
  state: { control: 'select', options: ['default', 'error', 'loading'] },
  userId: { control: 'select', options: ['', 'test.maker', 'test.checker', 'test.admin'] },
}

/** Test users; uat.* and demo.* are kept as aliases for continuity. */
const USERS: Record<string, Role> = { 'test.maker': 'maker', 'test.checker': 'checker', 'test.admin': 'admin', 'uat.maker': 'maker', 'uat.checker': 'checker', 'demo.maker': 'maker', 'demo.checker': 'checker' }
const TEST_PASS = 'Demo@123'
const TEST_ACCOUNTS = [{ role: 'Maker', user: 'test.maker' }, { role: 'Checker', user: 'test.checker' }, { role: 'Admin', user: 'test.admin' }]
const BG = 'https://cdn.magicpatterns.com/patterns/generated-images/d9672981-95bc-4d99-9132-af4bf5732972.jpg'
const MINAR = 'https://cdn.magicpatterns.com/patterns/generated-images/7d58a773-c672-400a-a15e-bb14038c106a.jpg'
