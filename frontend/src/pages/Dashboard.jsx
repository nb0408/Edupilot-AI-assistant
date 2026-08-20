import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getDocuments, getHistory } from '../api'
import { useAuth } from '../AuthContext'
import PageHeader from '../components/PageHeader.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import EmptyState from '../components/EmptyState.jsx'

const TYPE_LABELS = {
  lesson_plan: 'Lesson Plan',
  quiz: 'Quiz',
  simplification: 'Simplification',
  activity: 'Activity',
  adaptation: 'Adaptation',
  mindmap: 'Mind Map',
  flashcards: 'Flashcards',
}

const QUICK_ACTIONS = [
  { label: 'Create Lesson', description: 'Generate a curriculum-grounded lesson plan', to: '/lesson-planner' },
  { label: 'Generate Quiz', description: 'Build an assessment from your curriculum', to: '/quiz-generator' },
  { label: 'Simplify Topic', description: 'Explain a topic at a chosen level', to: '/simplifier' },
  { label: 'Create Activity', description: 'Design a hands-on classroom activity', to: '/activity-generator' },
]

export default function Dashboard() {
  const { user } = useAuth()

  const [documentCount, setDocumentCount] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    Promise.all([getDocuments(), getHistory()])
      .then(([documents, historyRes]) => {
        setDocumentCount(documents.length)
        setHistory(historyRes.items)
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  const recent = history.slice(0, 5)

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title={`Welcome, ${user?.name || 'there'}`}
        description={user?.institution || 'No institution set'}
      />

      <ErrorBanner message={error} />

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Curriculum documents
          </p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {loading ? '—' : documentCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Generated resources
          </p>
          <p className="mt-1 text-3xl font-semibold text-slate-900">
            {loading ? '—' : history.length}
          </p>
        </div>
      </div>

      <h2 className="mb-3 mt-8 text-sm font-medium text-slate-900">Quick actions</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {QUICK_ACTIONS.map((action) => (
          <Link
            key={action.to}
            to={action.to}
            className="rounded-lg border border-slate-200 bg-white p-5 transition hover:border-slate-400 hover:shadow-sm"
          >
            <p className="font-medium text-slate-900">{action.label}</p>
            <p className="mt-1 text-sm text-slate-500">{action.description}</p>
          </Link>
        ))}
      </div>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-sm font-medium text-slate-900">Recent generated resources</h2>
        <Link to="/history" className="text-sm text-slate-600 underline">
          View all →
        </Link>
      </div>

      <div className="mt-3">
        {loading && <p className="text-sm text-slate-500">Loading…</p>}
        {!loading && recent.length === 0 && (
          <EmptyState
            title="Nothing generated yet"
            description="Try one of the quick actions above to create your first resource."
          />
        )}
        {!loading && recent.length > 0 && (
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <ul className="divide-y divide-slate-100">
              {recent.map((item) => (
                <li key={item.id} className="flex items-center justify-between px-4 py-3 text-sm">
                  <div>
                    <span className="font-medium text-slate-800">
                      {TYPE_LABELS[item.content_type] || item.content_type}
                    </span>
                    {item.topic && <span className="text-slate-500"> — {item.topic}</span>}
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(item.created_at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
