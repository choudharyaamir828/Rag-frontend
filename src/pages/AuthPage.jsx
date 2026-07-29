import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  FileText,
  KeyRound,
  Loader2,
  LogIn,
  UserPlus,
} from 'lucide-react'
import {
  confirmPasswordReset,
  getErrorMessage,
  requestPasswordReset,
} from '../api/api'
import { useAuth } from '../context/AuthContext'

/**
 * Sign in / Sign up / Forgot password / Set new password.
 */
export default function AuthPage() {
  const { login, register } = useAuth()

  // login | register | forgot | reset
  const [mode, setMode] = useState('login')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [resetUid, setResetUid] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [error, setError] = useState(null)
  const [info, setInfo] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  // Support email / console link: /?mode=reset&uid=...&token=...
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      const urlMode = params.get('mode')
      const uid = params.get('uid')
      const token = params.get('token')
      if (urlMode === 'reset' && uid && token) {
        setMode('reset')
        setResetUid(uid)
        setResetToken(token)
        setInfo('Enter a new password to finish the reset.')
        // Clean query string so refresh doesn't re-apply mid-form edits oddly
        window.history.replaceState({}, '', window.location.pathname)
      }
    } catch {
      /* ignore */
    }
  }, [])

  const switchMode = (next) => {
    setMode(next)
    setError(null)
    setInfo(null)
    if (next === 'login' || next === 'register') {
      setPassword('')
      setPasswordConfirm('')
    }
    if (next === 'forgot') {
      setIdentifier(username || email || '')
      setPassword('')
      setPasswordConfirm('')
    }
  }

  const handleLoginRegister = async (e) => {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setSubmitting(true)
    try {
      if (mode === 'login') {
        await login({ username: username.trim(), password })
      } else {
        if (password !== passwordConfirm) {
          setError('Passwords do not match.')
          setSubmitting(false)
          return
        }
        await register({
          username: username.trim(),
          email: email.trim(),
          password,
          password_confirm: passwordConfirm,
        })
      }
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          mode === 'login' ? 'Sign in failed.' : 'Sign up failed.',
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleForgot = async (e) => {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setSubmitting(true)
    try {
      const data = await requestPasswordReset(identifier.trim())
      if (data?.uid && data?.token) {
        setResetUid(data.uid)
        setResetToken(data.token)
        setPassword('')
        setPasswordConfirm('')
        setMode('reset')
        setInfo(
          data.detail ||
            'Reset code ready. Choose a new password below.',
        )
      } else {
        setInfo(
          data?.detail ||
            'If an account matches, reset instructions were sent. Check your email or the server console.',
        )
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Could not start password reset.'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleResetConfirm = async (e) => {
    e.preventDefault()
    setError(null)
    setInfo(null)
    if (password !== passwordConfirm) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      const data = await confirmPasswordReset({
        uid: resetUid,
        token: resetToken,
        new_password: password,
        new_password_confirm: passwordConfirm,
      })
      setPassword('')
      setPasswordConfirm('')
      setResetUid('')
      setResetToken('')
      setMode('login')
      setInfo(
        data?.detail ||
          'Password updated. Sign in with your new password.',
      )
    } catch (err) {
      setError(getErrorMessage(err, 'Password reset failed.'))
    } finally {
      setSubmitting(false)
    }
  }

  const title =
    mode === 'login'
      ? 'Sign in'
      : mode === 'register'
        ? 'Create account'
        : mode === 'forgot'
          ? 'Forgot password'
          : 'Set new password'

  return (
    <div className="flex min-h-full items-center justify-center bg-slate-950 px-4 py-10 text-slate-100">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 shadow-lg shadow-violet-500/25">
            <FileText className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            PDF RAG Chat
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Your PDFs and chats stay private — each account is fully isolated.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl shadow-black/40 backdrop-blur">
          {(mode === 'login' || mode === 'register') && (
            <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-slate-800/80 p-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  mode === 'login'
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <LogIn className="h-4 w-4" />
                Sign in
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  mode === 'register'
                    ? 'bg-violet-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <UserPlus className="h-4 w-4" />
                Sign up
              </button>
            </div>
          )}

          {(mode === 'forgot' || mode === 'reset') && (
            <div className="mb-5">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </button>
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/30">
                  <KeyRound className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-white">{title}</h2>
                  <p className="text-xs text-slate-500">
                    {mode === 'forgot'
                      ? 'Enter your username or email'
                      : 'Choose a strong new password'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Login / Register */}
          {(mode === 'login' || mode === 'register') && (
            <form onSubmit={handleLoginRegister} className="space-y-4">
              <div>
                <label
                  htmlFor="username"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500"
                >
                  Username
                </label>
                <input
                  id="username"
                  name="username"
                  autoComplete="username"
                  required
                  minLength={3}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white outline-none ring-violet-500/40 placeholder:text-slate-600 focus:border-violet-500 focus:ring-2"
                  placeholder="yourname"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="email"
                    className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500"
                  >
                    Email{' '}
                    <span className="normal-case text-slate-600">
                      (recommended for password reset)
                    </span>
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white outline-none ring-violet-500/40 placeholder:text-slate-600 focus:border-violet-500 focus:ring-2"
                    placeholder="you@example.com"
                  />
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-xs font-medium uppercase tracking-wide text-slate-500"
                  >
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-medium text-violet-400 hover:text-violet-300"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete={
                    mode === 'login' ? 'current-password' : 'new-password'
                  }
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white outline-none ring-violet-500/40 placeholder:text-slate-600 focus:border-violet-500 focus:ring-2"
                  placeholder="••••••••"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="password_confirm"
                    className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500"
                  >
                    Confirm password
                  </label>
                  <input
                    id="password_confirm"
                    name="password_confirm"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={passwordConfirm}
                    onChange={(e) => setPasswordConfirm(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white outline-none ring-violet-500/40 placeholder:text-slate-600 focus:border-violet-500 focus:ring-2"
                    placeholder="••••••••"
                  />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="whitespace-pre-wrap rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-sm text-rose-200"
                >
                  {error}
                </div>
              )}
              {info && !error && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-200"
                >
                  {info}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {mode === 'login' ? 'Signing in…' : 'Creating account…'}
                  </>
                ) : mode === 'login' ? (
                  'Sign in'
                ) : (
                  'Create account'
                )}
              </button>
            </form>
          )}

          {/* Forgot password — request */}
          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div>
                <label
                  htmlFor="identifier"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500"
                >
                  Username or email
                </label>
                <input
                  id="identifier"
                  name="identifier"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white outline-none ring-violet-500/40 placeholder:text-slate-600 focus:border-violet-500 focus:ring-2"
                  placeholder="yourname or you@example.com"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="whitespace-pre-wrap rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-sm text-rose-200"
                >
                  {error}
                </div>
              )}
              {info && !error && (
                <div
                  role="status"
                  className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2.5 text-sm text-sky-200"
                >
                  {info}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending…
                  </>
                ) : (
                  'Send reset instructions'
                )}
              </button>

              <p className="text-center text-[11px] leading-relaxed text-slate-500">
                Local dev: token is returned automatically so you can set a new
                password without email. With console email, the link also appears
                in the Django terminal.
              </p>
            </form>
          )}

          {/* Set new password */}
          {mode === 'reset' && (
            <form onSubmit={handleResetConfirm} className="space-y-4">
              <div>
                <label
                  htmlFor="new_password"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500"
                >
                  New password
                </label>
                <input
                  id="new_password"
                  name="new_password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white outline-none ring-violet-500/40 placeholder:text-slate-600 focus:border-violet-500 focus:ring-2"
                  placeholder="••••••••"
                />
              </div>
              <div>
                <label
                  htmlFor="new_password_confirm"
                  className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-slate-500"
                >
                  Confirm new password
                </label>
                <input
                  id="new_password_confirm"
                  name="new_password_confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/60 px-3.5 py-2.5 text-sm text-white outline-none ring-violet-500/40 placeholder:text-slate-600 focus:border-violet-500 focus:ring-2"
                  placeholder="••••••••"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="whitespace-pre-wrap rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-sm text-rose-200"
                >
                  {error}
                </div>
              )}
              {info && !error && (
                <div
                  role="status"
                  className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2.5 text-sm text-sky-200"
                >
                  {info}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !resetUid || !resetToken}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Updating…
                  </>
                ) : (
                  'Update password'
                )}
              </button>
            </form>
          )}

          {(mode === 'login' || mode === 'register') && (
            <p className="mt-5 text-center text-xs text-slate-500">
              {mode === 'login' ? (
                <>
                  New here?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-medium text-violet-400 hover:text-violet-300"
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-medium text-violet-400 hover:text-violet-300"
                  >
                    Sign in
                  </button>
                </>
              )}
            </p>
          )}
        </div>

        <p className="mt-6 text-center text-[11px] text-slate-600">
          Data isolation: documents, chat history, and PDF files are never shared
          across accounts.
        </p>
      </div>
    </div>
  )
}
