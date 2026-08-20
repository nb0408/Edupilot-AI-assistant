import { useState } from 'react'
import { generateMindMap } from '../api'
import PageHeader from '../components/PageHeader.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import Button from '../components/Button.jsx'
import SourcesCard from '../components/SourcesCard.jsx'
import GroundedBadge from '../components/GroundedBadge.jsx'
import Card from '../components/Card.jsx'
import BulletList from '../components/BulletList.jsx'
import MindMapView from '../components/MindMapView.jsx'

export default function MindMap() {
  const [form, setForm] = useState({ topic: '', grade: '', focus: '' })
  const [mindmap, setMindmap] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const result = await generateMindMap(form)
      setMindmap(result)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="AI Mind Map Generator"
        description="Turn a topic into a revision-ready mind map grounded in your curriculum."
      />

      <form
        onSubmit={handleSubmit}
        className="no-print grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-5 sm:grid-cols-2"
      >
        <input
          name="topic"
          placeholder="Topic (e.g. Photosynthesis)"
          value={form.topic}
          onChange={handleChange}
          required
          className="rounded border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
        />
        <input
          name="grade"
          placeholder="Grade (e.g. 10)"
          value={form.grade}
          onChange={handleChange}
          required
          className="rounded border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          name="focus"
          placeholder="Optional focus/instruction"
          value={form.focus}
          onChange={handleChange}
          className="rounded border border-slate-300 px-3 py-2 text-sm"
        />

        <Button type="submit" loading={loading} className="sm:col-span-2 w-full">
          {loading ? 'Generating…' : 'Generate Mind Map'}
        </Button>
      </form>

      <div className="no-print mt-4">
        <ErrorBanner message={error} />
      </div>

      {mindmap && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-900">{mindmap.title}</h2>
            <div className="flex items-center gap-2">
              <GroundedBadge />
              <span className="no-print flex items-center gap-2">
                <Button type="button" variant="secondary" onClick={() => window.print()}>
                  Download / Print
                </Button>
                <Button type="button" variant="secondary" onClick={handleSubmit} loading={loading}>
                  Regenerate
                </Button>
              </span>
            </div>
          </div>

          <MindMapView data={mindmap} />

          <Card title="Key takeaways">
            <BulletList items={mindmap.key_takeaways} />
          </Card>

          <SourcesCard sources={mindmap.sources} sourceDetails={mindmap.source_details} />
        </div>
      )}
    </div>
  )
}
