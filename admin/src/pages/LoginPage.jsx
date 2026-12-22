import { useState } from 'react'
import { useNavigate } from 'react-router'
import { api } from '@/lib/api'
import { BrandLogo } from '@/components/layout'

export function LoginPage() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await api.signIn(form.get('email'), form.get('password'))
      navigate('/')
    } catch (e) {
      setError(e.status === 429 ? 'Too many attempts. Wait 15 minutes and try again.' : e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login">
      <form className="card login-card" onSubmit={handleSubmit}>
        <h1 className="brand">
          <BrandLogo />
        </h1>
        <p className="muted">Sign in to manage the Insights articles.</p>
        <label className="field">
          Email
          <input name="email" type="email" autoComplete="username" required autoFocus />
        </label>
        <label className="field">
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <button className="button primary" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  )
}
