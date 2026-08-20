import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { signup } from '../api'
import { useAuth } from '../AuthContext'
import ErrorBanner from '../components/ErrorBanner.jsx'
import Button from '../components/Button.jsx'

export default function Signup() {
  const navigate = useNavigate()
  const { loginSuccess } = useAuth()
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    institution: '',
    subject: '',
  })
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const result = await signup(form)
      loginSuccess(result)
      navigate('/dashboard')
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-white">
            EP
          </span>
          <span className="text-xl font-semibold text-slate-900">EduPilot AI</span>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <h1 className="mb-4 text-xl font-semibold text-slate-900">Create your account</h1>

          <div className="mb-4">
            <ErrorBanner message={error} />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              name="name"
              placeholder="Full name"
              value={form.name}
              onChange={handleChange}
              required
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              name="email"
              type="email"
              placeholder="Email"
              value={form.email}
              onChange={handleChange}
              required
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              name="password"
              type="password"
              placeholder="Password"
              value={form.password}
              onChange={handleChange}
              required
              minLength={6}
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              name="institution"
              placeholder="Institution (optional)"
              value={form.institution}
              onChange={handleChange}
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              name="subject"
              placeholder="Subject (optional)"
              value={form.subject}
              onChange={handleChange}
              className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
            />

            <Button type="submit" loading={submitting} className="w-full">
              {submitting ? 'Creating account…' : 'Sign up'}
            </Button>
          </form>

          <p className="mt-4 text-center text-sm text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="text-slate-900 underline">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
