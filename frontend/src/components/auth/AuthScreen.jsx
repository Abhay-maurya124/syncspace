import { useState } from 'react'
import axios from 'axios'

export default function AuthScreen({ onLogin }) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (mode === 'register') {
        await axios.post('/api/auth/createuser', form)
      }
      const { data } = await axios.post('/api/auth/login', { email: form.email, password: form.password })
      localStorage.setItem('syncspace-user', JSON.stringify(data.user))
      onLogin(data.user)
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-brand"><div className="brand-mark">S</div><span>SyncSpace</span></div>
      <section className="auth-card">
        <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
        <p>{mode === 'login' ? 'Sign in to continue to your workspace.' : 'Start organizing work with your team.'}</p>
        <form onSubmit={submit}>
          {mode === 'register' && (
            <label>Full name<input value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} placeholder="Alex Morgan" required /></label>
          )}
          <label>Email<input type="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} placeholder="you@company.com" required /></label>
          <label>Password<input type="password" value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} placeholder="At least 8 characters" required /></label>
          {error && <div className="form-error">{error}</div>}
          <button className="primary-button auth-submit" disabled={loading}>{loading ? 'Please wait...' : mode === 'login' ? 'Continue' : 'Create account'}<span>→</span></button>
        </form>
        <div className="auth-switch">
          {mode === 'login' ? 'New to SyncSpace?' : 'Already have an account?'}{' '}
          <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}>
            {mode === 'login' ? 'Create account' : 'Sign in'}
          </button>
        </div>
      </section>
    </main>
  )
}
