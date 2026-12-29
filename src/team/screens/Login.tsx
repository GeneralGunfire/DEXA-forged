import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { setRemember, supabase } from '../../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    setErr('')
    if (!email.trim() || !password) return setErr('Enter your email and password.')
    setBusy(true)
    try {
      setRemember(true)
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) {
        setPassword('')
        setErr(error.status === 429 ? 'Too many attempts. Wait a few minutes and try again.' : !error.status ? 'No connection. Check your internet and try again.' : error.status >= 500 ? 'The server had a problem. Try again.' : 'Incorrect email or password.')
      }
    } catch { setErr('No connection. Check your internet and try again.') } finally { setBusy(false) }
  }

  return (
    <div className="login">
      <form className="login-in" onSubmit={submit} noValidate>
        <span className="tile"><img src="./mark.svg" alt="" /></span>
        <h1>DEXA Team</h1>
        <p className="sub">Chat, calls and the team, in one place</p>
        <label htmlFor="em">Email</label>
        <input id="em" type="email" autoComplete="email" autoCapitalize="none" inputMode="email" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="pw">Password</label>
        <div className="pw">
          <input id="pw" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((v) => !v)}>{show ? <EyeOff size={20} /> : <Eye size={20} />}</button>
        </div>
        {err ? <p className="err" role="alert">{err}</p> : null}
        <button className="btn primary big" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="foot">Use your Forged email and password.</p>
      </form>
    </div>
  )
}
