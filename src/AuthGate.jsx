import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import {
  Cloud, LockKeyhole, Mail, ShieldCheck, LogIn, UserPlus, LogOut,
  Eye, EyeOff, KeyRound, RefreshCw, AlertCircle, CheckCircle2
} from 'lucide-react'
import Dashboard from './App.jsx'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = url && anonKey
  ? createClient(url, anonKey, {
      auth: {
        flowType: 'pkce',
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true
      }
    })
  : null

const STORAGE_KEY = 'hisaabpro-v1'
const LOCAL_OWNER_KEY = 'hisaabpro-local-owner'
const withTimeout = (request, ms, message) => new Promise((resolve, reject) => {
  const timer = window.setTimeout(() => reject(new Error(message)), ms)
  Promise.resolve(request).then(
    value => { window.clearTimeout(timer); resolve(value) },
    error => { window.clearTimeout(timer); reject(error) }
  )
})

const initialData = {
  sales: [], purchases: [], expenses: [],
  products: [{ id: 1, name: 'Sample product', sku: 'SKU-001', price: 499, cost: 320, stock: 18 }],
  customers: [{ id: 1, name: 'Walk-in customer', phone: '', due: 0 }]
}

function friendlyAuthError(error) {
  const code = error?.code || error?.message || ''
  if (/invalid login credentials/i.test(code)) return 'Email or password is incorrect. Check both and try again.'
  if (/email not confirmed/i.test(code)) return 'Please confirm your email using the link we sent before signing in.'
  if (/user already registered/i.test(code)) return 'An account with this email already exists. Try signing in instead.'
  if (/password.*(weak|short)|at least 6 characters/i.test(code)) return 'Choose a stronger password with at least 8 characters.'
  if (/rate limit|too many requests/i.test(code)) return 'Too many attempts. Please wait a little while and try again.'
  if (/network|fetch/i.test(code)) return 'Connection problem. Check your internet and try again.'
  return error?.message || 'The request could not be completed. Please try again.'
}

export default function AuthGate() {
  const [user, setUser] = useState(null)
  const [sessionChecked, setSessionChecked] = useState(false)
  const [ready, setReady] = useState(false)
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('info')
  const [busy, setBusy] = useState(false)
  const [syncState, setSyncState] = useState('Connecting securely…')
  const [syncEnabled, setSyncEnabled] = useState(false)
  const [cloudError, setCloudError] = useState('')

  const notify = (text, type = 'info') => {
    setMessage(text)
    setMessageType(type)
  }

  const loadBusinessData = async activeUser => {
    setReady(false)
    setSyncEnabled(false)
    setCloudError('')
    setSyncState('Checking your secure business data…')
    try {
      const result = await withTimeout(
        supabase.from('business_data').select('data').eq('user_id', activeUser.id).maybeSingle(),
        12000,
        'Cloud request timed out. Check your connection and retry.'
      )
      if (result.error) throw result.error

      if (result.data?.data) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(result.data.data))
        localStorage.setItem(LOCAL_OWNER_KEY, activeUser.id)
      } else {
        let localData = initialData
        const localOwner = localStorage.getItem(LOCAL_OWNER_KEY)
        // Import legacy local data only once, and never carry it across accounts.
        if (!localOwner || localOwner === activeUser.id) {
          try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
            if (saved && typeof saved === 'object') localData = { ...initialData, ...saved }
          } catch { /* use safe starter data */ }
        }

        const { error: saveError } = await withTimeout(
          supabase.from('business_data').upsert(
            { user_id: activeUser.id, data: localData },
            { onConflict: 'user_id' }
          ),
          12000,
          'Initial cloud save timed out.'
        )
        if (saveError) throw saveError
        localStorage.setItem(STORAGE_KEY, JSON.stringify(localData))
        localStorage.setItem(LOCAL_OWNER_KEY, activeUser.id)
      }

      setSyncEnabled(true)
      setSyncState(navigator.onLine ? 'Cloud connection verified' : 'Offline · reconnect to sync')
      setReady(true)
    } catch (error) {
      const detail = friendlyAuthError(error)
      setCloudError(detail)
      setSyncState('Cloud data could not be verified')
      setReady(false)
      setSyncEnabled(false)
    }
  }

  useEffect(() => {
    if (!supabase) {
      setSessionChecked(true)
      return
    }

    let alive = true
    supabase.auth.getSession()
      .then(async ({ data, error }) => {
        if (!alive) return
        if (error) throw error
        const activeUser = data?.session?.user ?? null
        setUser(activeUser)
        if (activeUser) await loadBusinessData(activeUser)
        setSessionChecked(true)
      })
      .catch(error => {
        if (!alive) return
        notify(friendlyAuthError(error), 'error')
        setSessionChecked(true)
      })

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!alive || event === 'INITIAL_SESSION') return
      const activeUser = session?.user ?? null
      if (event === 'PASSWORD_RECOVERY') {
        setUser(null)
        setReady(false)
        setSyncEnabled(false)
        setMode('reset')
        setPassword('')
        setConfirmPassword('')
        notify('Choose a new password for your account.', 'success')
        return
      }
      setUser(activeUser)
      if (event === 'SIGNED_OUT' || !activeUser) {
        setReady(false)
        setSyncEnabled(false)
        setCloudError('')
        setSessionChecked(true)
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        window.setTimeout(() => { if (alive) loadBusinessData(activeUser) }, 0)
      }
    })

    return () => {
      alive = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!supabase || !user || !ready || !syncEnabled) return
    let timer
    let latestData = null
    let queue = Promise.resolve()
    let disposed = false

    const save = event => {
      latestData = event.detail
      if (!navigator.onLine) {
        setSyncState('Offline · changes saved on this device')
        return
      }
      setSyncState('Changes waiting to sync…')
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        const payload = latestData
        queue = queue.then(async () => {
          if (disposed || !payload) return
          setSyncState('Saving to cloud…')
          let lastError
          for (let attempt = 0; attempt < 4; attempt += 1) {
            try {
              const result = await withTimeout(
                supabase.from('business_data').upsert(
                  { user_id: user.id, data: payload },
                  { onConflict: 'user_id' }
                ),
                12000,
                'Cloud save timed out'
              )
              if (result.error) throw result.error
              if (!disposed) setSyncState('All changes saved')
              return
            } catch (error) {
              lastError = error
              const status = Number(error?.status || error?.statusCode || 0)
              const retryable = !status || status === 408 || status === 429 || status >= 500
              if (!retryable || attempt === 3) break
              await new Promise(resolve => window.setTimeout(
                resolve,
                Math.min(8000, 600 * (2 ** attempt)) + Math.floor(Math.random() * 300)
              ))
            }
          }
          if (!disposed) setSyncState('Cloud save failed · local copy kept; retry when online')
          console.warn('HisaabPro cloud sync failed:', lastError?.message || lastError)
        }).catch(error => {
          if (!disposed) setSyncState('Cloud save failed · local copy kept')
          console.warn('HisaabPro sync queue error:', error)
        })
      }, 700)
    }

    const online = () => {
      setSyncState('Back online · syncing latest changes…')
      if (latestData) save({ detail: latestData })
    }
    const offline = () => setSyncState('Offline · changes saved on this device')

    window.addEventListener('hisaabpro:data-updated', save)
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    return () => {
      disposed = true
      window.clearTimeout(timer)
      window.removeEventListener('hisaabpro:data-updated', save)
      window.removeEventListener('online', online)
      window.removeEventListener('offline', offline)
    }
  }, [user, ready, syncEnabled])

  useEffect(() => {
    if (!supabase || !user || !ready || !syncEnabled) return
    const channel = supabase.channel('hisaabpro-business-' + user.id)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'business_data',
        filter: 'user_id=eq.' + user.id
      }, payload => {
        const cloudData = payload.new?.data
        if (!cloudData) return
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(cloudData))
          window.dispatchEvent(new CustomEvent('hisaabpro:cloud-updated', { detail: cloudData }))
        } catch (error) {
          setSyncState('Cloud update received · device storage unavailable')
          console.warn('HisaabPro local cache update failed:', error)
        }
      }).subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [user, ready, syncEnabled])

  const submit = async event => {
    event.preventDefault()
    if (!supabase || busy) return
    setBusy(true)
    notify('')
    try {
      const cleanEmail = email.trim().toLowerCase()
      if (mode === 'signup' && password.length < 8) {
        notify('Use a password with at least 8 characters.', 'error')
        return
      }
      const result = mode === 'signup'
        ? await supabase.auth.signUp({
            email: cleanEmail,
            password,
            options: { emailRedirectTo: window.location.origin }
          })
        : await supabase.auth.signInWithPassword({ email: cleanEmail, password })

      if (result.error) throw result.error
      if (mode === 'signup' && !result.data.session) {
        notify('Account created. Check your inbox (and spam folder) for the confirmation link before signing in.', 'success')
      } else {
        notify('Sign-in successful. Verifying your cloud workspace…', 'success')
      }
      setPassword('')
    } catch (error) {
      notify(friendlyAuthError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const sendResetLink = async event => {
    event.preventDefault()
    if (!supabase || busy) return
    setBusy(true)
    notify('')
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim().toLowerCase(),
        { redirectTo: window.location.origin }
      )
      if (error) throw error
      notify('If an account exists for this email, a password-reset link has been sent. Check your inbox and spam folder.', 'success')
    } catch (error) {
      notify(friendlyAuthError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const updatePassword = async event => {
    event.preventDefault()
    if (!supabase || busy) return
    if (password.length < 8) {
      notify('Your new password must contain at least 8 characters.', 'error')
      return
    }
    if (password !== confirmPassword) {
      notify('The passwords do not match.', 'error')
      return
    }
    setBusy(true)
    notify('')
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      await supabase.auth.signOut()
      setMode('login')
      setPassword('')
      setConfirmPassword('')
      notify('Password updated. You can now sign in with your new password.', 'success')
    } catch (error) {
      notify(friendlyAuthError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const signOut = async () => {
    if (busy) return
    setBusy(true)
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      setUser(null)
      setReady(false)
      setSyncEnabled(false)
      setCloudError('')
      setMode('login')
      setPassword('')
      notify('You have signed out safely.', 'success')
    } catch (error) {
      notify(friendlyAuthError(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (!supabase) return <div className="auth-screen"><div className="auth-card setup-card">
    <div className="auth-brand"><span>H</span><div><b>HisaabPro</b><small>VERSION 5.0 · LOGIN SECURITY</small></div></div>
    <div className="auth-icon"><Cloud size={25}/></div>
    <h1>Secure cloud setup required</h1>
    <p>Login cannot start until the Supabase project URL and public anon key are configured for this deployment.</p>
    <div className="env-code">VITE_SUPABASE_URL<br/>VITE_SUPABASE_ANON_KEY</div>
    <a className="auth-primary setup-link" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Open Supabase dashboard</a>
    <small className="auth-foot">Never place a service-role key in the browser or commit private credentials to GitHub.</small>
  </div></div>

  if (!sessionChecked) return <div className="auth-screen"><div className="auth-card"><div className="auth-icon"><ShieldCheck size={25}/></div><h1>Checking your session</h1><p>Verifying your account securely…</p></div></div>

  if (user && !ready && cloudError) return <div className="auth-screen"><div className="auth-card">
    <div className="auth-icon auth-icon-error"><AlertCircle size={25}/></div>
    <h1>Cloud data unavailable</h1>
    <p>Your account is signed in, but HisaabPro could not verify its cloud data. The dashboard is locked to prevent accidental local-only use.</p>
    <div className="auth-message auth-message-error">{cloudError}</div>
    <button className="auth-primary" onClick={() => loadBusinessData(user)}><RefreshCw size={16}/> Retry cloud connection</button>
    <button className="auth-secondary-button" onClick={signOut}>Sign out</button>
  </div></div>

  if (user && !ready) return <div className="auth-screen"><div className="auth-card"><div className="auth-icon"><Cloud size={25}/></div><h1>Preparing your workspace</h1><p>{syncState}</p></div></div>

  if (user && ready) return <><div className="cloud-status"><span><Cloud size={14}/>{syncState}</span><button onClick={signOut} disabled={busy}><LogOut size={14}/> Sign out</button></div><div className="signed-in-app"><Dashboard /></div></>

  const changeMode = nextMode => {
    setMode(nextMode)
    setPassword('')
    setConfirmPassword('')
    setShowPassword(false)
    notify('')
  }

  return <div className="auth-screen"><div className="auth-card">
    <div className="auth-brand"><span>H</span><div><b>HisaabPro</b><small>VERSION 5.0 · SECURE BUSINESS MANAGER</small></div></div>
    <div className="auth-icon"><LockKeyhole size={25}/></div>
    <h1>{mode === 'signup' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : mode === 'reset' ? 'Choose a new password' : 'Welcome back'}</h1>
    <p>{mode === 'signup'
      ? 'Create a secure account to access your business workspace.'
      : mode === 'forgot'
        ? 'Enter your account email and we will send a password-reset link.'
        : mode === 'reset'
          ? 'Choose a new password you have not used here before.'
          : 'Sign in to securely access your HisaabPro workspace.'}</p>

    {mode === 'forgot' ? <form onSubmit={sendResetLink} className="auth-form">
      <label><span><Mail size={15}/> Email address</span><input type="email" autoComplete="email" required maxLength="254" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label>
      <button className="auth-primary" disabled={busy}>{busy ? 'Sending…' : <><Mail size={17}/> Send reset link</>}</button>
    </form> : <form onSubmit={mode === 'reset' ? updatePassword : submit} className="auth-form">
      {mode !== 'reset' && <label><span><Mail size={15}/> Email address</span><input type="email" autoComplete="email" required maxLength="254" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></label>}
      <label><span><LockKeyhole size={15}/> {mode === 'reset' ? 'New password' : 'Password'}</span><div className="auth-password-wrap"><input type={showPassword ? 'text' : 'password'} autoComplete={mode === 'signup' || mode === 'reset' ? 'new-password' : 'current-password'} minLength="8" maxLength="72" required value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters"/><button type="button" className="auth-password-toggle" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}</button></div></label>
      {(mode === 'signup' || mode === 'reset') && <label><span><KeyRound size={15}/> Confirm password</span><input type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength="8" maxLength="72" required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Enter the password again"/></label>}
      {mode === 'login' && <div className="auth-forgot-row"><button type="button" onClick={() => changeMode('forgot')}>Forgot password?</button></div>}
      {mode === 'signup' && <p className="auth-password-hint">Use at least 8 characters. Never share your password with anyone.</p>}
      <button className="auth-primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? <><UserPlus size={17}/> Create account</> : mode === 'reset' ? <><KeyRound size={17}/> Update password</> : <><LogIn size={17}/> Sign in</>}</button>
    </form>}

    {message && <div className={'auth-message ' + (messageType === 'error' ? 'auth-message-error' : messageType === 'success' ? 'auth-message-success' : '')} role="status">{messageType === 'error' ? <AlertCircle size={15}/> : messageType === 'success' ? <CheckCircle2 size={15}/> : null}<span>{message}</span></div>}
    <div className="auth-switch">
      {mode === 'forgot' || mode === 'reset'
        ? <button onClick={() => changeMode('login')}>Back to sign in</button>
        : mode === 'signup'
          ? <>Already have an account? <button onClick={() => changeMode('login')}>Sign in</button></>
          : <>New to HisaabPro? <button onClick={() => changeMode('signup')}>Create account</button></>}
    </div>
    <div className="auth-secure"><ShieldCheck size={15}/> Passwords are handled by Supabase Auth, not stored in HisaabPro tables.</div>
  </div></div>
}
