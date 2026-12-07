import { useState } from 'react'
import { supabase } from '../lib/supabase'

export default function SignIn({ onDemo }: { onDemo: () => void }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function send() {
    const e = email.trim()
    if (!/^\S+@\S+\.\S+$/.test(e)) { setErr('Enter a valid email address'); return }
    setBusy(true); setErr('')
    const { error } = await supabase!.auth.signInWithOtp({ email: e, options: { emailRedirectTo: window.location.origin + window.location.pathname } })
    setBusy(false)
    if (error) setErr(error.message.toLowerCase().includes('rate') ? 'Too many attempts. Wait a minute and try again.' : 'Couldn’t send the email. Check the address and try again.')
    else setSent(true)
  }
  async function verify() {
    setBusy(true); setErr('')
    const { error } = await supabase!.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
    setBusy(false)
    if (error) setErr('That code didn’t work. Check it and try again.')
  }

  return (
    <div className="onboard">
      <header className="top"><span className="wordmark">goodfew.</span></header>
      <div className="ob-body">
        <h1 className="ob-h1">{sent ? 'Check your email' : 'Sign in'}</h1>
        {!sent ? (
          <>
            <p className="meta">We’ll email you a link. No password needed.</p>
            <label htmlFor="si-email">Email</label>
            <input id="si-email" className="input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email}
              onChange={e => { setEmail(e.target.value); setErr('') }} onKeyDown={e => { if (e.key === 'Enter') void send() }} aria-invalid={!!err} />
            {err && <p className="error" role="alert">{err}</p>}
            <button className="btn-primary wide" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Email me a link'}</button>
          </>
        ) : (
          <>
            <p className="meta">We sent a sign-in link to {email.trim()}. Open it on this device, or enter the code from the email.</p>
            <label htmlFor="si-code">Code</label>
            <input id="si-code" className="input" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => { setCode(e.target.value); setErr('') }} aria-invalid={!!err} />
            {err && <p className="error" role="alert">{err}</p>}
            <button className="btn-primary wide" disabled={busy || !code.trim()} onClick={verify}>{busy ? 'Checking…' : 'Sign in'}</button>
            <button className="text-btn" onClick={() => { setSent(false); setCode(''); setErr('') }}>Use a different email</button>
          </>
        )}
        <button className="btn-secondary wide" onClick={onDemo}>Explore with demo data</button>
        <p className="meta hint">Demo data stays on this device and isn’t shared with anyone.</p>
      </div>
    </div>
  )
}
