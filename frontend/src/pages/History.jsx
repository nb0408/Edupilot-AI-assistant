import { useEffect, useState } from 'react'
import { getHistory } from '../api'
import GenericContentView from '../components/GenericContentView.jsx'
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

export default function History() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedId, setSelectedId] = useState(null)

  useEffect(() => {
    getHistory()
      .then((res) => setItems(res.items))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [])

  const selected = items.find((item) => item.id === selectedId) || null
  let selectedContent = null
  if (selected) {
    try {
      selectedContent = JSON.parse(selected.content)
    } catch {
      selectedContent = null
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="History" description="Every resource you've generated, newest first." />

      {loading && <p className="text-sm text-slate-500">Loading…</p>}
      <ErrorBanner message={error} />

      {!loading && !error && items.length === 0 && (
        <EmptyState
          title="No generated resources yet"
          description="Create a lesson plan, quiz, simplification, or activity to see it here."
        />
      )}

      {items.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="px-4 py-2 font-medium">Type</th>
                <th className="px-4 py-2 font-medium">Topic</th>
                <th className="px-4 py-2 font-medium">Source document</th>
                <th className="px-4 py-2 font-medium">Created</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => setSelectedId(item.id === selectedId ? null : item.id)}
                  className={`cursor-pointer border-b border-slate-100 text-slate-700 hover:bg-slate-50 ${
                    item.id === selectedId ? 'bg-slate-50' : ''
                  }`}
                >
                  <td className="px-4 py-2">{TYPE_LABELS[item.content_type] || item.content_type}</td>
                  <td className="px-4 py-2">{item.topic || '—'}</td>
                  <td className="px-4 py-2">{item.source_document || '—'}</td>
                  <td className="px-4 py-2">{new Date(item.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="mt-6">
          <h2 className="mb-3 text-lg font-semibold text-slate-900">
            {TYPE_LABELS[selected.content_type] || selected.content_type}
            {selected.topic ? ` — ${selected.topic}` : ''}
          </h2>
          {selectedContent ? (
            <GenericContentView data={selectedContent} />
          ) : (
            <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-white p-4 text-xs text-slate-600">
              {selected.content}
            </pre>
          )}
        </div>
      )}
    </div>
  )
}
