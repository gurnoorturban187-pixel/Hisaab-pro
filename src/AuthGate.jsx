import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { Cloud, LockKeyhole, Mail, ShieldCheck, LogIn, UserPlus, LogOut } from 'lucide-react'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = url && anonKey ? createClient(url, anonKey) : null
const STORAGE_KEY = 'hisaabpro-v1'
const withTimeout = (request, ms, message) => new Promise((resolve, reject) => {
  const timer = window.setTimeout(() => reject(new Error(message)), ms)
  Promise.resolve(request).then(value => { window.clearTimeout(timer); resolve(value) }, error => { window.clearTimeout(timer); reject(error) })
})

const initialData = {
  sales: [], purchases: [], expenses: [],
  products: [{ id: 1, name: 'Sample product', sku: 'SKU-001', price: 499, cost: 320, stock: 18 }],
  customers: [{ id: 1, name: 'Walk-in customer', phone: '', due: 0 }]
}

export default function AuthGate() {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [syncState, setSyncState] = useState('Connecting securely…')
  const [syncEnabled, setSyncEnabled] = useState(false)

  const loadBusinessData = async (activeUser) => {
    setReady(false)
    setSyncEnabled(false)
    setSyncState('Loading your business data…')
    try {
      const result = await withTimeout(
        supabase.from('business_data').select('data').eq('user_id', activeUser.id).maybeSingle(),
        12000,
        'Cloud request timed out. Check your connection and retry.'
      )
      if (result.error) throw result.error
      if (result.data?.data) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(result.data.data)) }
        catch { setMessage('Cloud data loaded, but this device could not cache it. Keep a cloud connection active.') }
      } else {
        let localData = initialData
        try {
          const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
          if (saved && typeof saved === 'object') localData = { ...initialData, ...saved }
        } catch { /* use starter data */ }
        const { error: saveError } = await withTimeout(
          supabase.from('business_data').upsert({ user_id: activeUser.id, data: localData }, { onConflict: 'user_id' }),
          12000,
          'Initial cloud save timed out.'
        )
        if (saveError) throw saveError
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(localData)) } catch { /* cloud copy remains safe */ }
      }
      setSyncEnabled(true)
      setSyncState(navigator.onLine ? 'Cloud sync is active' : 'Offline · changes will wait to sync')
    } catch (error) {
      setMessage('Cloud is temporarily unavailable. Your local records are kept on this device. ' + (error?.message || 'Please retry later.'))
      setSyncState('Cloud unavailable · local-only mode')
    } finally {
      setReady(true)
    }
  }

  useEffect(() => {
    if (!supabase) return
    let alive = true
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!alive) return
      setUser(session?.user ?? null)
      if (session?.user) await loadBusinessData(session.user)
      else setReady(true)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return
      setUser(session?.user ?? null)
      if (session?.user) {
        window.setTimeout(() => { if (alive) loadBusinessData(session.user) }, 0)
      } else {
        setReady(true)
      }
    })
    return () => { alive = false; listener.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (!supabase || !user || !ready || !syncEnabled) return
    let timer
    let latestData = null
    let queue = Promise.resolve()
    let disposed = false
    const save = (event) => {
      latestData = event.detail
      if (!navigator.onLine) { setSyncState('Offline · changes saved on this device'); return }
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
                supabase.from('business_data').upsert({ user_id: user.id, data: payload }, { onConflict: 'user_id' }),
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
              await new Promise(resolve => window.setTimeout(resolve, Math.min(8000, 600 * (2 ** attempt)) + Math.floor(Math.random() * 300)))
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

  const submit = async (event) => {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setMessage('')
    try {
      const result = mode === 'signup'
        ? await supabase.auth.signUp({ email: email.trim(), password })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (result.error) setMessage(result.error.message)
      else if (mode === 'signup' && !result.data.session) setMessage('Account created. Check your email to confirm, then log in.')
      else setMessage('Account ready. Loading your business…')
    } catch (error) {
      setMessage('Could not reach the sign-in service. Check your internet connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  if (!supabase) return <div className="auth-screen"><div className="auth-card setup-card">
    <div className="auth-brand"><span>H</span><div><b>HisaabPro</b><small>VERSION 4.2 · RESILIENT CLOUD</small></div></div>
    <div className="auth-icon"><Cloud size={25}/></div>
    <h1>Connect your secure cloud</h1>
    <p>Login and cloud sync are ready in the app code. One-time Supabase setup is needed to activate them.</p>
    <ol><li>Create a free Supabase project.</li><li>Run the SQL file <b>supabase/schema.sql</b> in its SQL Editor.</li><li>Add the Project URL and anon key as Vercel environment variables:</li></ol>
    <div className="env-code">VITE_SUPABASE_URL<br/>VITE_SUPABASE_ANON_KEY</div>
    <a className="auth-primary setup-link" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Open Supabase dashboard</a>
    <small className="auth-foot">Never put a service-role key in the browser or in GitHub.</small>
  </div></div>

  if (user && ready) return <><div className="cloud-status"><span><Cloud size={14}/>{syncState}</span><button onClick={() => supabase.auth.signOut()}><LogOut size={14}/> Sign out</button></div><div className="signed-in-app"><DashboardWithSync /></div></>

  if (user && !ready) return <div className="auth-screen"><div className="auth-card"><div className="auth-icon"><Cloud size={25}/></div><h1>Preparing your workspace</h1><p>{syncState}</p></div></div>

  return <div className="auth-screen"><div className="auth-card">
    <div className="auth-brand"><span>H</span><div><b>HisaabPro</b><small>BUSINESS MANAGER</small></div></div>
    <div className="auth-icon"><LockKeyhole size={25}/></div>
    <h1>{mode === 'signup' ? 'Create your account' : 'Welcome back'}</h1>
    <p>{mode === 'signup' ? 'Start keeping your business books safely in the cloud.' : 'Sign in to access your business from any device.'}</p>
    <form onSubmit={submit} className="auth-form">
      <label><span><Mail size={15}/> Email address</span><input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
      <label><span><LockKeyhole size={15}/> Password</span><input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength="8" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
      <button className="auth-primary" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? <><UserPlus size={17}/> Create account</> : <><LogIn size={17}/> Sign in</>}</button>
    </form>
    {message && <div className="auth-message">{message}</div>}
    <div className="auth-switch">{mode === 'signup' ? 'Already have an account?' : 'New to HisaabPro?'} <button onClick={()=>{setMode(mode === 'signup' ? 'login' : 'signup');setMessage('')}}>{mode === 'signup' ? 'Sign in' : 'Create account'}</button></div>
    <div className="auth-secure"><ShieldCheck size={15}/> Your business data is private to your account.</div>
  </div></div>
}

function DashboardWithSync() {
  // The dashboard dispatches this event whenever its local data changes.
  return <Dashboard />
}

import Dashboard from './App.jsx'
