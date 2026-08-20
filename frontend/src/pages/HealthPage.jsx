import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getHealth } from '../api'
import StatusCard from '../components/StatusCard.jsx'

export default function HealthPage() {
  const [status, setStatus] = useState('loading')
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    getHealth()
      .then((res) => {
        setData(res)
        setStatus('ok')
      })
      .catch((err) => {
        setError(err.message)
        setStatus('error')
      })
  }, [])

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-white">
            EP
          </span>
          <h1 className="text-2xl font-semibold text-slate-900">EduPilot AI</h1>
        </div>
        <p className="mb-6 text-sm text-slate-500">Curriculum-grounded teaching assistant</p>
        <StatusCard status={status} data={data} error={error} />
        <Link
          to="/login"
          className="mt-4 inline-block rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Log in →
        </Link>
      </div>
    </div>
  )
}
