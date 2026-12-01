import { useEffect, useRef, useState } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api/v1' : '/api/v1'),
  withCredentials: true,
})

api.interceptors.request.use((config) => {
  if (['post', 'put', 'patch', 'delete'].includes(config.method?.toLowerCase())) {
    const cookie = document.cookie.split('; ').find((part) => part.startsWith('gym_csrf='))
    if (cookie) config.headers['x-csrf-token'] = decodeURIComponent(cookie.slice('gym_csrf='.length))
  }
  return config
})

function messageFrom(error, fallback) {
  return error.response?.data?.message || fallback
}

function RefundsAdmin({ isOwner }) {
  const [refunds, setRefunds] = useState([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [reason, setReason] = useState('')
  async function load() {
    try { setRefunds((await api.get('/refunds')).data.data) } catch (requestError) { setError(messageFrom(requestError, 'Unable to load refund requests.')) }
  }
  useEffect(() => { load() }, [])
  async function resolve(refund, decision) {
    setError(''); setMessage('')
    try {
      await api.post(`/refunds/${refund._id}/resolve`, { decision, reason: reason || `Refund ${decision} by owner` })
      setMessage(`Refund ${decision}.`)
      await load()
    } catch (requestError) { setError(messageFrom(requestError, 'Unable to resolve refund.')) }
  }
  return <section className="rounded-xl border border-slate-800">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4"><h2 className="font-bold">Refund requests</h2><input className="field mt-0 max-w-sm" aria-label="Resolution reason" placeholder="Resolution reason (optional)" value={reason} onChange={(event) => setReason(event.target.value)} /></div>
    <FormMessage>{error}</FormMessage><FormMessage success>{message}</FormMessage>
    <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="text-slate-500"><tr><th className="p-3">Requested</th><th className="p-3">Amount</th><th className="p-3">Reason</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead><tbody>
      {refunds.map((refund) => {
        const xenditPayment = refund.paymentId?.provider === 'xendit'
        return <tr key={refund._id} className="border-t border-slate-800"><td className="p-3">{new Date(refund.createdAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })}</td><td className="p-3">₱{(refund.amountMinor / 100).toFixed(2)}</td><td className="p-3">{refund.reason}</td><td className="p-3">{refund.status}</td><td className="p-3">{refund.status === 'requested' && isOwner ? xenditPayment ? <span className="text-xs text-amber-400">Issue through Xendit Dashboard</span> : <div className="flex gap-3"><button onClick={() => resolve(refund, 'issued')} className="text-emerald-400 underline">Issue</button><button onClick={() => resolve(refund, 'rejected')} className="text-red-400 underline">Reject</button></div> : '—'}</td></tr>
      })}
    </tbody></table></div>
    {refunds.length === 0 && <p className="p-4 text-slate-500">No refund requests.</p>}
    {isOwner && <p className="border-t border-slate-800 p-4 text-xs text-amber-400">Xendit refunds must be processed in the Xendit Dashboard. This app does not automatically issue or reconcile gateway refunds.</p>}
  </section>
}

function RequireRole({ roles, children }) {
  const [state, setState] = useState({ loading: true, user: null })
  useEffect(() => {
    api.get('/auth/me')
      .then((response) => setState({ loading: false, user: response.data.data }))
      .catch(() => setState({ loading: false, user: null }))
  }, [])

  if (state.loading) return <main className="grid min-h-screen place-items-center bg-slate-950 text-slate-400">Checking secure session...</main>
  if (!state.user) return <Navigate to="/login" replace />
  if (!roles.includes(state.user.role)) return <Navigate to={state.user.role === 'member' ? '/member' : '/admin'} replace />
  return typeof children === 'function' ? children(state.user) : children
}

function Shell({ children }) {
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState([])
  const [showNotifications, setShowNotifications] = useState(false)

  useEffect(() => {
    api.get('/notifications').then((response) => setNotifications(response.data.data)).catch(() => {})
  }, [])

  async function markRead(notification) {
    try {
      await api.patch(`/notifications/${notification._id}/read`)
      setNotifications((items) => items.map((item) => item._id === notification._id ? { ...item, readAt: new Date().toISOString() } : item))
    } catch {
      setNotifications((items) => items)
    }
  }

  async function logout() {
    try {
      await api.post('/auth/logout')
      navigate('/login')
    } catch {
      navigate('/login')
    }
  }

  const unread = notifications.filter((item) => !item.readAt).length
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <Link to="/" className="block">
            <p className="text-sm font-bold tracking-wide">GYM COMMAND</p>
            <p className="text-xs text-slate-500">Main Gym · Asia/Manila</p>
          </Link>
          <div className="flex items-center gap-3">
            <button onClick={() => setShowNotifications((value) => !value)} className="relative rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-900" aria-label="Notifications">
              Alerts
              {unread > 0 && <span className="ml-2 rounded-full bg-emerald-500 px-1.5 text-xs font-bold text-slate-950">{unread}</span>}
            </button>
            <button onClick={logout} className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-900">Sign out</button>
          </div>
        </div>
        {showNotifications && (
          <div className="absolute right-5 top-16 z-30 max-h-96 w-96 max-w-[calc(100vw-2.5rem)] overflow-auto rounded-xl border border-slate-700 bg-slate-900 p-3 shadow-2xl">
            <h2 className="p-2 font-semibold">Notifications</h2>
            {notifications.map((item) => (
              <button key={item._id} onClick={() => markRead(item)} className={`block w-full rounded-lg p-3 text-left hover:bg-slate-800 ${item.readAt ? 'opacity-60' : ''}`}>
                <span className="block text-sm font-medium">{item.title}</span>
                <span className="mt-1 block text-xs text-slate-400">{item.body}</span>
              </button>
            ))}
            {notifications.length === 0 && <p className="p-3 text-sm text-slate-500">No notifications.</p>}
          </div>
        )}
      </header>
      {children}
    </div>
  )
}

function Login() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    api.get('/auth/csrf').catch(() => setError('Unable to initialize a secure sign-in session.'))
  }, [])

  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await api.post('/auth/login', form)
      navigate(response.data.data.role === 'member' ? '/member' : '/admin')
    } catch (requestError) {
      setError(messageFrom(requestError, 'Unable to sign in.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-7 shadow-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400">Secure access</p>
        <h1 className="mt-2 text-2xl font-bold">Sign in to the gym</h1>
        <FormMessage>{error}</FormMessage>
        <label className="mt-6 block text-sm text-slate-300">Email
          <input autoComplete="email" className="field" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required />
        </label>
        <label className="mt-4 block text-sm text-slate-300">Password
          <input autoComplete="current-password" className="field" type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required />
        </label>
        <button className="primary-button mt-6 w-full" disabled={loading}>{loading ? 'Signing in...' : 'Sign in'}</button>
        <div className="mt-5 flex justify-between text-sm text-slate-400">
          <Link to="/register" className="hover:text-white">Create member account</Link>
          <Link to="/forgot-password" className="hover:text-white">Forgot password?</Link>
        </div>
      </form>
    </AuthLayout>
  )
}

function AuthLayout({ children }) {
  return <main className="grid min-h-screen place-items-center bg-slate-950 px-5 py-10 text-slate-100">{children}</main>
}

function FormMessage({ children, success = false }) {
  if (!children) return null
  return <p role="status" className={`mt-5 rounded-lg border px-3 py-2 text-sm ${success ? 'border-emerald-900 bg-emerald-950 text-emerald-300' : 'border-red-900 bg-red-950 text-red-300'}`}>{children}</p>
}

function Register() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  useEffect(() => { api.get('/auth/csrf').catch(() => setError('Unable to initialize secure registration.')) }, [])

  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      await api.post('/auth/register', form)
      navigate('/registration-sent')
    } catch (requestError) {
      setError(messageFrom(requestError, 'Unable to create account.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout>
      <form onSubmit={submit} className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-7">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-400">Member registration</p>
        <h1 className="mt-2 text-2xl font-bold">Create your gym account</h1>
        <FormMessage>{error}</FormMessage>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {[
            ['First name', 'firstName', 'text'],
            ['Last name', 'lastName', 'text'],
            ['Email', 'email', 'email'],
            ['Phone', 'phone', 'tel'],
          ].map(([label, name, type]) => (
            <label key={name} className="text-sm text-slate-300">{label}
              <input autoComplete={name === 'email' ? 'email' : name} className="field" type={type} value={form[name]} onChange={(event) => setForm({ ...form, [name]: event.target.value })} required={name !== 'phone'} />
            </label>
          ))}
        </div>
        <label className="mt-4 block text-sm text-slate-300">Password (minimum 10 characters)
          <input autoComplete="new-password" className="field" type="password" minLength="10" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required />
        </label>
        <button className="primary-button mt-6 w-full" disabled={loading}>{loading ? 'Creating account...' : 'Create account'}</button>
        <Link to="/login" className="mt-5 block text-center text-sm text-slate-400 hover:text-white">Already have an account</Link>
      </form>
    </AuthLayout>
  )
}

function RegistrationSent() {
  return <AuthLayout><section className="max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8"><h1 className="text-2xl font-bold">Check your email</h1><p className="mt-3 text-slate-400">Follow the verification link to activate your account. If it does not arrive, contact the gym for help.</p><Link className="mt-6 inline-block text-emerald-400" to="/login">Return to sign in</Link></section></AuthLayout>
}

function VerifyEmail() {
  const location = useLocation()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)
  const token = new URLSearchParams(location.search).get('token') || ''
  useEffect(() => { api.get('/auth/csrf').catch(() => {}) }, [])

  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await api.post('/auth/verify-email', { token, ...(password ? { password } : {}) })
      setSuccess(response.data.message)
      window.setTimeout(() => navigate('/login'), 1600)
    } catch (requestError) {
      setError(messageFrom(requestError, 'Unable to verify this account.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout><form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-7">
      <h1 className="text-2xl font-bold">Activate your account</h1>
      <FormMessage>{error}</FormMessage><FormMessage success>{success}</FormMessage>
      <label className="mt-6 block text-sm text-slate-300">Set password (12+ characters; required for invitations)
        <input autoComplete="new-password" className="field" type="password" minLength="12" value={password} onChange={(event) => setPassword(event.target.value)} />
      </label>
      <button className="primary-button mt-6 w-full" disabled={loading || !token}>{loading ? 'Verifying...' : 'Verify / accept invitation'}</button>
    </form></AuthLayout>
  )
}

function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { api.get('/auth/csrf').catch(() => {}) }, [])
  async function submit(event) {
    event.preventDefault()
    setMessage('')
    setError('')
    try {
      const response = await api.post('/auth/password/forgot', { email })
      setMessage(response.data.message)
    } catch (requestError) {
      setError(messageFrom(requestError, 'Unable to request password reset.'))
    }
  }
  return <AuthLayout><form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-7">
    <h1 className="text-2xl font-bold">Reset your password</h1><p className="mt-2 text-sm text-slate-400">We will send a one-time reset link if the account is eligible.</p>
    <FormMessage>{error}</FormMessage><FormMessage success>{message}</FormMessage>
    <label className="mt-6 block text-sm text-slate-300">Email<input className="field" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
    <button className="primary-button mt-6 w-full">Send reset link</button>
  </form></AuthLayout>
}

function ResetPassword() {
  const location = useLocation()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const token = new URLSearchParams(location.search).get('token') || ''
  useEffect(() => { api.get('/auth/csrf').catch(() => {}) }, [])
  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      await api.post('/auth/password/reset', { token, password })
      navigate('/login')
    } catch (requestError) {
      setError(messageFrom(requestError, 'Unable to reset password.'))
    } finally {
      setLoading(false)
    }
  }
  return <AuthLayout><form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-7">
    <h1 className="text-2xl font-bold">Choose a new password</h1><FormMessage>{error}</FormMessage>
    <label className="mt-6 block text-sm text-slate-300">New password (12+ characters)
      <input autoComplete="new-password" className="field" type="password" minLength="12" value={password} onChange={(event) => setPassword(event.target.value)} required />
    </label><button className="primary-button mt-6 w-full" disabled={loading || !token}>{loading ? 'Saving...' : 'Reset password'}</button>
  </form></AuthLayout>
}

function MemberPortal() {
  const [plans, setPlans] = useState([])
  const [profile, setProfile] = useState(null)
  const [announcements, setAnnouncements] = useState([])
  const [qr, setQr] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [idempotencyKeys, setIdempotencyKeys] = useState({})
  const location = useLocation()

  async function load() {
    try {
      const [planResponse, profileResponse, announcementResponse] = await Promise.all([
        api.get('/plans'), api.get('/members/me'), api.get('/announcements'),
      ])
      setPlans(planResponse.data.data)
      setProfile(profileResponse.data.data)
      setAnnouncements(announcementResponse.data.data)
    } catch (requestError) {
      setError(messageFrom(requestError, 'Unable to load your account.'))
    }
  }
  useEffect(() => { load() }, [])

  async function purchase(plan, paymentMethod) {
    setBusy(true); setError(''); setNotice('')
    const keyId = `${plan._id}:${paymentMethod}`
    const idempotencyKey = idempotencyKeys[keyId] || crypto.randomUUID()
    setIdempotencyKeys((keys) => ({ ...keys, [keyId]: idempotencyKey }))
    try {
      const response = await api.post('/memberships/purchases', {
        planId: plan._id,
        paymentMethod,
        idempotencyKey,
      })
      if (response.data.data.checkoutUrl) {
        window.location.assign(response.data.data.checkoutUrl)
        return
      }
      setIdempotencyKeys((keys) => {
        const nextKeys = { ...keys }
        delete nextKeys[keyId]
        return nextKeys
      })
      setNotice(response.data.data.message || 'Purchase request created.')
      await load()
    } catch (requestError) {
      if (requestError.response?.data?.code === 'XENDIT_CHECKOUT_EXPIRED') {
        setIdempotencyKeys((keys) => {
          const nextKeys = { ...keys }
          delete nextKeys[keyId]
          return nextKeys
        })
      }
      setError(messageFrom(requestError, 'Unable to start purchase.'))
    } finally { setBusy(false) }
  }

  async function issueQr() {
    setError('')
    try {
      const response = await api.post('/attendance/qr/issue')
      setQr(response.data.data.token)
    } catch (requestError) {
      setError(messageFrom(requestError, 'Unable to issue a membership QR.'))
    }
  }

  const activeMembership = profile?.memberships?.find((item) => item.status === 'active')
  const checkoutReturned = new URLSearchParams(location.search).get('payment') === 'return'
  return (
    <Shell>
      <main className="mx-auto max-w-7xl px-5 py-8">
        <p className="text-sm text-emerald-400">Member portal</p><h1 className="mt-1 text-3xl font-bold">Your gym account</h1>
        <FormMessage>{error}</FormMessage><FormMessage success>{notice}</FormMessage>
        {checkoutReturned && <FormMessage success>Returned from checkout. Payment status is confirmed by Xendit notification, not by this redirect. Refresh your account to check the latest status.</FormMessage>}
        <div className="mt-7 grid gap-5 lg:grid-cols-[1.4fr_.8fr]">
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <h2 className="text-lg font-bold">Current membership</h2>
            {activeMembership ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <InfoCard label="Plan" value={activeMembership.planSnapshot?.name || 'Membership'} />
                <InfoCard label="Status" value={activeMembership.status} />
                <InfoCard label="Expires" value={activeMembership.expiresAt ? new Date(activeMembership.expiresAt).toLocaleDateString('en-PH', { timeZone: 'Asia/Manila' }) : 'Lifetime'} />
              </div>
            ) : <p className="mt-3 text-slate-400">No active membership. Choose a plan below.</p>}
            {activeMembership && <button onClick={issueQr} className="secondary-button mt-5">Show check-in QR</button>}
            {qr && <div className="mt-5 inline-block rounded-xl bg-white p-4"><QRCodeSVG value={qr} size={180} level="M" /></div>}
            {qr && <p className="mt-2 text-xs text-slate-500">QR expires in 5 minutes and can only be used once.</p>}
          </section>
          <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6"><h2 className="text-lg font-bold">Your profile</h2>
            {profile?.member ? <><p className="mt-3 text-slate-300">{profile.member.firstName} {profile.member.lastName}</p><p className="mt-1 text-sm text-slate-500">Member no. {profile.member.memberNumber}</p></> : <p className="mt-3 text-slate-500">Loading profile...</p>}
            <h3 className="mt-6 font-semibold">Announcements</h3>
            {announcements.map((item) => <article key={item._id} className="mt-3 border-l-2 border-emerald-500 pl-3"><p className="font-medium">{item.title}</p><p className="text-sm text-slate-400">{item.body}</p></article>)}
            {announcements.length === 0 && <p className="mt-2 text-sm text-slate-500">No current announcements.</p>}
          </section>
        </div>
        <section className="mt-10"><div className="flex items-end justify-between"><div><p className="text-sm text-slate-500">Pay at reception or online via Xendit</p><h2 className="text-xl font-bold">Membership plans</h2></div></div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {plans.map((plan) => <article key={plan._id} className="rounded-xl border border-slate-800 bg-slate-900 p-5">
              <p className="text-xs uppercase tracking-wider text-slate-500">{plan.type}</p><h3 className="mt-2 text-lg font-bold">{plan.name}</h3>
              <p className="mt-3 text-2xl font-black text-emerald-400">₱{(plan.priceMinor / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</p>
              <p className="mt-1 text-sm text-slate-400">{plan.type === 'lifetime' ? 'Lifetime access' : `${plan.durationDays} days`}</p>
              <button disabled={busy} onClick={() => purchase(plan, 'cash')} className="secondary-button mt-5 w-full">{busy ? 'Please wait...' : 'Request cash payment'}</button>
              <button disabled={busy} onClick={() => purchase(plan, 'xendit')} className="primary-button mt-3 w-full">{busy ? 'Please wait...' : 'Pay online with Xendit'}</button>
            </article>)}
            {plans.length === 0 && <p className="rounded-xl border border-slate-800 p-5 text-slate-500">No plans are available yet.</p>}
          </div>
        </section>
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <DataTable title="Payment history" headers={['Status', 'Amount', 'Date', 'Receipt']}>
            {profile?.payments?.map((payment) => <tr key={payment._id} className="border-t border-slate-800"><td className="p-3">{payment.status}</td><td className="p-3">₱{(payment.amountMinor / 100).toFixed(2)}</td><td className="p-3">{new Date(payment.createdAt).toLocaleDateString()}</td><td className="p-3"><ReceiptLink paymentId={payment._id} /></td></tr>)}
          </DataTable>
          <DataTable title="Attendance history" headers={['Check-in', 'Source', 'Status']}>
            {profile?.attendance?.map((record) => <tr key={record._id} className="border-t border-slate-800"><td className="p-3">{new Date(record.checkedInAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })}</td><td className="p-3">{record.source}</td><td className="p-3">{record.status}</td></tr>)}
          </DataTable>
        </div>
      </main>
    </Shell>
  )
}

function ReceiptLink({ paymentId }) {
  const [error, setError] = useState('')
  async function openReceipt() {
    setError('')
    try {
      const response = await api.get(`/payments/${paymentId}/receipt`)
      const receipt = response.data.data
      const page = window.open('', '_blank', 'noopener,noreferrer')
      if (!page) throw new Error('Allow pop-ups to view the receipt.')
      page.document.write(`<title>Receipt ${receipt.receiptNumber}</title><main style="font:16px system-ui;max-width:560px;margin:48px auto"><h1>Gym Management Platform</h1><h2>Official Receipt</h2><p>Receipt: ${receipt.receiptNumber}</p><p>Amount: PHP ${(receipt.amountMinor / 100).toFixed(2)}</p><p>Issued: ${new Date(receipt.issuedAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })}</p><button onclick="window.print()">Print</button></main>`)
      page.document.close()
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message)
    }
  }
  return <><button onClick={openReceipt} className="text-emerald-400 underline">View</button>{error && <span className="ml-2 text-xs text-red-400">{error}</span>}</>
}

function InfoCard({ label, value }) {
  return <div className="rounded-xl border border-slate-800 bg-slate-950 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 font-semibold">{value}</p></div>
}

function DataTable({ title, headers, children }) {
  const hasRows = Boolean(children && (Array.isArray(children) ? children.length : true))
  return <section className="overflow-hidden rounded-xl border border-slate-800"><h2 className="bg-slate-900 p-4 font-bold">{title}</h2><div className="overflow-x-auto"><table className="w-full min-w-[420px] text-left text-sm"><thead className="text-slate-500"><tr>{headers.map((header) => <th key={header} className="p-3">{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>{!hasRows && <p className="p-4 text-slate-500">No records yet.</p>}</section>
}

function AdminPortal({ role }) {
  const [tab, setTab] = useState('Overview')
  const isOwner = role === 'owner'
  if (role === 'trainer') {
    return <Shell><main className="mx-auto max-w-3xl px-5 py-12"><p className="text-sm text-emerald-400">Trainer workspace</p><h1 className="mt-2 text-3xl font-bold">Welcome to the gym</h1><p className="mt-4 text-slate-400">Trainer scheduling and client assignment tools are not enabled yet. Contact the gym owner for assistance.</p></main></Shell>
  }
  const canManageRefunds = isOwner || role === 'manager'
  const tabs = ['Overview', 'Members', 'Plans', 'Payments', ...(canManageRefunds ? ['Refunds'] : []), 'Attendance', ...(isOwner ? ['Staff'] : []), 'Reports', 'Announcements']
  return (
    <Shell>
      <main className="mx-auto max-w-7xl px-5 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm text-emerald-400">Operations</p><h1 className="mt-1 text-3xl font-bold">Gym management</h1></div><p className="text-sm text-slate-500">PHP · Asia/Manila</p></div>
        <nav className="mt-7 flex gap-2 overflow-x-auto border-b border-slate-800 pb-3">{tabs.map((item) => <button key={item} onClick={() => setTab(item)} className={`shrink-0 rounded-lg px-3 py-2 text-sm ${tab === item ? 'bg-emerald-500 font-semibold text-slate-950' : 'text-slate-400 hover:bg-slate-900 hover:text-white'}`}>{item}</button>)}</nav>
        <div className="mt-6">
          {tab === 'Overview' && <Overview />}
          {tab === 'Members' && <MembersAdmin />}
          {tab === 'Plans' && <PlansAdmin />}
          {tab === 'Payments' && <PaymentsAdmin isOwner={isOwner} />}
          {tab === 'Refunds' && <RefundsAdmin isOwner={isOwner} />}
          {tab === 'Attendance' && <AttendanceAdmin />}
          {tab === 'Staff' && <StaffAdmin />}
          {tab === 'Reports' && <ReportsAdmin />}
          {tab === 'Announcements' && <AnnouncementsAdmin />}
        </div>
      </main>
    </Shell>
  )
}

function Overview() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { api.get('/reports/dashboard').then((response) => setData(response.data.data)).catch((requestError) => setError(messageFrom(requestError, 'Unable to load dashboard.'))) }, [])
  return <><FormMessage>{error}</FormMessage>{data ? <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
    {[
      ['Registered members', data.members], ['New members · 7 days', data.newMembers], ['Active memberships', data.activeMemberships],
      ['Expired memberships', data.expiredMemberships], ['Expiring · 14 days', data.expiringSoon], ["Today's attendance", data.attendanceToday],
      ['Monthly revenue', `₱${(data.monthlyRevenueMinor / 100).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`], ['Pending payments', data.outstandingPayments],
    ].map(([label, value]) => <InfoCard key={label} label={label} value={value} />)}
  </section> : !error && <p className="text-slate-500">Loading live business metrics...</p>}</>
}

function MembersAdmin() {
  const [members, setMembers] = useState([])
  const [search, setSearch] = useState('')
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  async function load() {
    try { setMembers((await api.get('/members', { params: { search } })).data.data) } catch (requestError) { setError(messageFrom(requestError, 'Unable to load members.')) }
  }
  useEffect(() => { load() }, [search])
  async function invite(event) {
    event.preventDefault(); setMessage(''); setError('')
    try {
      const response = await api.post('/members/invitations', form)
      setMessage(`Invitation sent for member ${response.data.data.memberNumber}.`)
      setForm({ firstName: '', lastName: '', email: '', phone: '' })
      await load()
    } catch (requestError) { setError(messageFrom(requestError, 'Unable to invite member.')) }
  }
  return <div className="grid gap-6 xl:grid-cols-[.8fr_1.2fr]">
    <form onSubmit={invite} className="rounded-xl border border-slate-800 bg-slate-900 p-5"><h2 className="font-bold">Invite a member</h2><FormMessage>{error}</FormMessage><FormMessage success>{message}</FormMessage>
      {[
        ['First name', 'firstName'], ['Last name', 'lastName'], ['Email', 'email'], ['Phone', 'phone'],
      ].map(([label, name]) => <label key={name} className="mt-4 block text-sm text-slate-300">{label}<input className="field" type={name === 'email' ? 'email' : 'text'} value={form[name]} onChange={(event) => setForm({ ...form, [name]: event.target.value })} required={name !== 'phone'} /></label>)}
      <button className="primary-button mt-5 w-full">Send member invitation</button>
    </form>
    <section className="rounded-xl border border-slate-800"><div className="flex items-center justify-between gap-3 border-b border-slate-800 p-4"><h2 className="font-bold">Members ({members.length})</h2><input aria-label="Search members" className="field mt-0 max-w-xs" placeholder="Search name or member no." value={search} onChange={(event) => setSearch(event.target.value)} /></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead className="text-slate-500"><tr><th className="p-3">Member</th><th className="p-3">Number</th><th className="p-3">Email</th><th className="p-3">Status</th></tr></thead><tbody>{members.map((member) => <tr key={member._id} className="border-t border-slate-800"><td className="p-3">{member.firstName} {member.lastName}</td><td className="p-3">{member.memberNumber}</td><td className="p-3">{member.userId?.emailNormalized}</td><td className="p-3">{member.status}</td></tr>)}</tbody></table></div>
      {members.length === 0 && <p className="p-4 text-slate-500">No matching members.</p>}
    </section>
  </div>
}

function PlansAdmin() {
  const [plans, setPlans] = useState([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [form, setForm] = useState({ name: '', type: 'monthly', price: '', durationDays: 30, benefits: '' })
  async function load() { try { setPlans((await api.get('/plans')).data.data) } catch (requestError) { setError(messageFrom(requestError, 'Unable to load plans.')) } }
  useEffect(() => { load() }, [])
  async function save(event) {
    event.preventDefault(); setError(''); setMessage('')
    try {
      await api.post('/plans', {
        name: form.name,
        type: form.type,
        priceMinor: Math.round(Number(form.price) * 100),
        ...(form.type === 'lifetime' ? {} : { durationDays: Number(form.durationDays) }),
        benefits: form.benefits.split('\n').map((item) => item.trim()).filter(Boolean),
        restrictions: [],
        renewalPolicy: 'manual',
        isEnabled: true,
      })
      setMessage('Membership plan created.')
      setForm({ name: '', type: 'monthly', price: '', durationDays: 30, benefits: '' })
      await load()
    } catch (requestError) { setError(messageFrom(requestError, 'Unable to save plan.')) }
  }
  return <div className="grid gap-6 xl:grid-cols-[.8fr_1.2fr]">
    <form onSubmit={save} className="rounded-xl border border-slate-800 bg-slate-900 p-5"><h2 className="font-bold">Create plan</h2><FormMessage>{error}</FormMessage><FormMessage success>{message}</FormMessage>
      <label className="mt-4 block text-sm text-slate-300">Plan name<input className="field" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
      <label className="mt-4 block text-sm text-slate-300">Type<select className="field" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>{['daily', 'monthly', 'quarterly', 'annual', 'lifetime', 'custom'].map((type) => <option key={type}>{type}</option>)}</select></label>
      <label className="mt-4 block text-sm text-slate-300">Price (PHP)<input className="field" type="number" step="0.01" min="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} required /></label>
      {form.type !== 'lifetime' && <label className="mt-4 block text-sm text-slate-300">Duration (days)<input className="field" type="number" min="1" value={form.durationDays} onChange={(event) => setForm({ ...form, durationDays: event.target.value })} required /></label>}
      <label className="mt-4 block text-sm text-slate-300">Benefits (one per line)<textarea className="field min-h-24" value={form.benefits} onChange={(event) => setForm({ ...form, benefits: event.target.value })} /></label>
      <button className="primary-button mt-5 w-full">Save plan</button>
    </form>
    <section className="rounded-xl border border-slate-800"><h2 className="border-b border-slate-800 p-4 font-bold">Plans</h2>{plans.map((plan) => <article key={plan._id} className="flex items-center justify-between border-b border-slate-800 p-4 last:border-0"><div><h3 className="font-semibold">{plan.name}</h3><p className="text-sm text-slate-500">{plan.type} · {plan.type === 'lifetime' ? 'lifetime' : `${plan.durationDays} days`}</p></div><p className="font-semibold">₱{(plan.priceMinor / 100).toFixed(2)}</p></article>)}{plans.length === 0 && <p className="p-4 text-slate-500">No plans configured.</p>}</section>
  </div>
}

function PaymentsAdmin({ isOwner }) {
  const [payments, setPayments] = useState([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [reason, setReason] = useState('')
  async function load() { try { setPayments((await api.get('/payments')).data.data) } catch (requestError) { setError(messageFrom(requestError, 'Unable to load payments.')) } }
  useEffect(() => { load() }, [])
  async function verify(payment) {
    setError(''); setMessage('')
    try {
      await api.post('/payments/cash', {
        membershipId: payment.membershipId,
        amountMinor: payment.amountMinor,
        idempotencyKey: payment.idempotencyKey,
        reason: reason || 'Cash received at reception',
      })
      setMessage('Cash payment verified and membership activated.')
      await load()
    } catch (requestError) { setError(messageFrom(requestError, 'Unable to verify cash payment.')) }
  }
  async function requestRefund(payment) {
    setError(''); setMessage('')
    try {
      await api.post(`/payments/${payment._id}/refunds`, { reason })
      setMessage('Refund request submitted for owner review.')
      await load()
    } catch (requestError) { setError(messageFrom(requestError, 'Unable to request refund.')) }
  }
  return <section className="rounded-xl border border-slate-800"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 p-4"><h2 className="font-bold">Transactions</h2><input className="field mt-0 max-w-sm" placeholder="Reason for cash approval" value={reason} onChange={(event) => setReason(event.target.value)} /></div><FormMessage>{error}</FormMessage><FormMessage success>{message}</FormMessage>
    <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="text-slate-500"><tr><th className="p-3">Created</th><th className="p-3">Payment method</th><th className="p-3">Amount</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead><tbody>{payments.map((payment) => <tr key={payment._id} className="border-t border-slate-800"><td className="p-3">{new Date(payment.createdAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })}</td><td className="p-3">{payment.paymentMethod}</td><td className="p-3">₱{(payment.amountMinor / 100).toFixed(2)}</td><td className="p-3">{payment.status}</td><td className="p-3">{payment.status === 'pending' && payment.paymentMethod === 'cash' ? <button onClick={() => verify(payment)} className="text-emerald-400 underline">Confirm cash received</button> : payment.status === 'verified' && isOwner && payment.provider === 'xendit' ? <span className="text-xs text-amber-400">Gateway refunds not enabled</span> : payment.status === 'verified' && isOwner ? <button disabled={reason.trim().length < 3} onClick={() => requestRefund(payment)} className="text-amber-400 underline disabled:opacity-40">Request refund</button> : '—'}</td></tr>)}</tbody></table></div>
    {payments.length === 0 && <p className="p-4 text-slate-500">No transactions recorded.</p>}
    <p className="p-4 text-xs text-amber-400">Xendit payments activate memberships only after a verified provider callback. Browser redirects do not mark payments as successful.</p>
  </section>
}

function AttendanceAdmin() {
  const [memberNumber, setMemberNumber] = useState('')
  const [records, setRecords] = useState([])
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const [scanning, setScanning] = useState(false)
  const [video, setVideo] = useState(null)
  const videoRef = useRef(null)
  useEffect(() => {
    api.get('/attendance').then((response) => setRecords(response.data.data)).catch((requestError) => setError(messageFrom(requestError, 'Unable to load attendance.')))
  }, [])
  useEffect(() => {
    if (!scanning || !videoRef.current) return undefined
    let active = true
    let controls
    import('@zxing/browser').then(({ BrowserMultiFormatReader }) => {
      if (!active) return
      const reader = new BrowserMultiFormatReader()
      return reader.decodeFromVideoDevice(undefined, videoRef.current, (decoded) => {
        if (decoded) {
          setVideo(decoded.getText())
          setScanning(false)
          controls?.stop()
        }
      }).then((activeControls) => {
        if (active) controls = activeControls
        else activeControls.stop()
      })
    }).catch((cameraError) => {
      if (active) {
        setError(cameraError.message || 'Camera access is unavailable.')
        setScanning(false)
      }
    })
    return () => {
      active = false
      controls?.stop()
    }
  }, [scanning])
  async function checkIn(value) {
    setError(''); setResult('')
    try {
      const response = await api.post('/attendance/check-in', value.includes('.') ? { qrToken: value } : { memberNumber: value })
      setResult(`Check-in accepted at ${new Date(response.data.data.checkedInAt).toLocaleTimeString('en-PH', { timeZone: 'Asia/Manila' })}.`)
      setMemberNumber(''); setVideo('')
      setRecords((items) => [response.data.data, ...items])
    } catch (requestError) { setError(messageFrom(requestError, 'Check-in was rejected.')) }
  }
  useEffect(() => { if (video) checkIn(video) }, [video])
  return <div className="grid gap-6 lg:grid-cols-[.7fr_1.3fr]">
    <section className="rounded-xl border border-slate-800 bg-slate-900 p-5"><h2 className="font-bold">Member check-in</h2><FormMessage>{error}</FormMessage><FormMessage success>{result}</FormMessage>
      <label className="mt-5 block text-sm text-slate-300">Member number or scanned QR token<input className="field" value={memberNumber} onChange={(event) => setMemberNumber(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); checkIn(memberNumber) } }} /></label>
      <button onClick={() => checkIn(memberNumber)} disabled={!memberNumber} className="primary-button mt-4 w-full">Check in manually</button>
      <button onClick={() => setScanning((value) => !value)} className="secondary-button mt-3 w-full">{scanning ? 'Stop camera' : 'Scan QR with camera'}</button>
      {scanning && <video ref={videoRef} className="mt-4 w-full rounded-lg bg-black" aria-label="QR camera preview" />}
      <p className="mt-4 text-xs text-slate-500">Only active, unexpired memberships can check in. A QR token is single-use.</p>
    </section>
    <section className="rounded-xl border border-slate-800"><h2 className="border-b border-slate-800 p-4 font-bold">Recent attendance</h2>{records.slice(0, 30).map((record) => <div key={record._id} className="flex justify-between border-b border-slate-800 p-3 text-sm last:border-0"><span>{record.memberId?.firstName || 'Member'} {record.memberId?.lastName || ''}</span><span className="text-slate-500">{new Date(record.checkedInAt).toLocaleString('en-PH', { timeZone: 'Asia/Manila' })} · {record.source}</span></div>)}{records.length === 0 && <p className="p-4 text-slate-500">No attendance records.</p>}</section>
  </div>
}

function StaffAdmin() {
  const [staff, setStaff] = useState([])
  const [form, setForm] = useState({ displayName: '', email: '', phone: '', role: 'receptionist' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  async function load() { try { setStaff((await api.get('/auth/staff')).data.data) } catch (requestError) { setError(messageFrom(requestError, 'Unable to load staff.')) } }
  useEffect(() => { load() }, [])
  async function invite(event) {
    event.preventDefault(); setError(''); setMessage('')
    try {
      await api.post('/auth/staff/invitations', form)
      setMessage('Invitation sent. Staff must verify email and set their own password.')
      setForm({ displayName: '', email: '', phone: '', role: 'receptionist' })
      await load()
    } catch (requestError) { setError(messageFrom(requestError, 'Unable to send staff invitation.')) }
  }
  return <div className="grid gap-6 lg:grid-cols-[.75fr_1.25fr]">
    <form onSubmit={invite} className="rounded-xl border border-slate-800 bg-slate-900 p-5"><h2 className="font-bold">Invite staff (Owner only)</h2><FormMessage>{error}</FormMessage><FormMessage success>{message}</FormMessage>
      <label className="mt-4 block text-sm text-slate-300">Name<input className="field" value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} required /></label>
      <label className="mt-4 block text-sm text-slate-300">Email<input className="field" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>
      <label className="mt-4 block text-sm text-slate-300">Phone<input className="field" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
      <label className="mt-4 block text-sm text-slate-300">Role<select className="field" value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}><option value="manager">Manager</option><option value="receptionist">Receptionist</option><option value="trainer">Trainer</option></select></label>
      <button className="primary-button mt-5 w-full">Send secure invitation</button>
    </form>
    <section className="rounded-xl border border-slate-800"><h2 className="border-b border-slate-800 p-4 font-bold">Staff accounts</h2>{staff.map((user) => <article key={user._id} className="flex items-center justify-between border-b border-slate-800 p-4 last:border-0"><div><p className="font-semibold">{user.emailNormalized}</p><p className="text-sm text-slate-500">{user.role} · {user.accountStatus} · {user.emailVerifiedAt ? 'verified' : 'invited'}</p></div></article>)}{staff.length === 0 && <p className="p-4 text-slate-500">No staff accounts found.</p>}</section>
  </div>
}

function ReportsAdmin() {
  const [revenue, setRevenue] = useState([])
  const [attendance, setAttendance] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    Promise.all([api.get('/reports/revenue'), api.get('/reports/attendance')])
      .then(([revenueResponse, attendanceResponse]) => { setRevenue(revenueResponse.data.data); setAttendance(attendanceResponse.data.data) })
      .catch((requestError) => setError(messageFrom(requestError, 'Unable to load reports.')))
  }, [])
  return <><FormMessage>{error}</FormMessage><div className="grid gap-6 lg:grid-cols-2">
    <section className="rounded-xl border border-slate-800"><h2 className="border-b border-slate-800 p-4 font-bold">Revenue by month</h2>{revenue.map((item) => <div key={`${item._id.year}-${item._id.month}`} className="flex justify-between border-b border-slate-800 p-4 text-sm"><span>{item._id.year}-{String(item._id.month).padStart(2, '0')} · {item.count} payments</span><strong>₱{(item.totalMinor / 100).toFixed(2)}</strong></div>)}{revenue.length === 0 && <p className="p-4 text-slate-500">No verified revenue yet.</p>}</section>
    <section className="rounded-xl border border-slate-800"><h2 className="border-b border-slate-800 p-4 font-bold">Attendance by Manila date</h2>{attendance.map((item) => <div key={`${item._id.year}-${item._id.month}-${item._id.day}`} className="flex justify-between border-b border-slate-800 p-4 text-sm"><span>{item._id.year}-{String(item._id.month).padStart(2, '0')}-{String(item._id.day).padStart(2, '0')}</span><span>{item.visits} visits · {item.uniqueMembers} members</span></div>)}{attendance.length === 0 && <p className="p-4 text-slate-500">No attendance yet.</p>}</section>
  </div></>
}

function AnnouncementsAdmin() {
  const [form, setForm] = useState({ title: '', body: '' })
  const [items, setItems] = useState([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  async function load() { try { setItems((await api.get('/announcements')).data.data) } catch (requestError) { setError(messageFrom(requestError, 'Unable to load announcements.')) } }
  useEffect(() => { load() }, [])
  async function create(event) {
    event.preventDefault(); setError(''); setMessage('')
    try { await api.post('/announcements', form); setMessage('Announcement published to in-app notifications.'); setForm({ title: '', body: '' }); await load() }
    catch (requestError) { setError(messageFrom(requestError, 'Unable to publish announcement.')) }
  }
  return <div className="grid gap-6 lg:grid-cols-[.8fr_1.2fr]">
    <form onSubmit={create} className="rounded-xl border border-slate-800 bg-slate-900 p-5"><h2 className="font-bold">Publish announcement</h2><FormMessage>{error}</FormMessage><FormMessage success>{message}</FormMessage>
      <label className="mt-4 block text-sm text-slate-300">Title<input className="field" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required /></label>
      <label className="mt-4 block text-sm text-slate-300">Message<textarea className="field min-h-32" value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} required /></label>
      <button className="primary-button mt-5 w-full">Publish</button>
    </form>
    <section className="rounded-xl border border-slate-800 p-5"><h2 className="font-bold">Current announcements</h2>{items.map((item) => <article key={item._id} className="mt-4 border-b border-slate-800 pb-4"><h3 className="font-semibold">{item.title}</h3><p className="mt-1 text-sm text-slate-400">{item.body}</p></article>)}{items.length === 0 && <p className="mt-3 text-slate-500">No active announcements.</p>}</section>
  </div>
}

function App() {
  return <BrowserRouter><Routes>
    <Route path="/" element={<Navigate to="/login" replace />} />
    <Route path="/login" element={<Login />} />
    <Route path="/register" element={<Register />} />
    <Route path="/registration-sent" element={<RegistrationSent />} />
    <Route path="/verify-email" element={<VerifyEmail />} />
    <Route path="/forgot-password" element={<ForgotPassword />} />
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route path="/member" element={<RequireRole roles={['member']}><MemberPortal /></RequireRole>} />
    <Route path="/admin" element={<RequireRole roles={['owner', 'manager', 'receptionist', 'trainer']}>{(user) => <AdminPortal role={user.role} />}</RequireRole>} />
    <Route path="*" element={<Navigate to="/login" replace />} />
  </Routes></BrowserRouter>
}

export default App
