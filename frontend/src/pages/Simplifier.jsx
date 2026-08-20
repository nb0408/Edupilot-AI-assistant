import { useState } from 'react'
import { simplifyTopic } from '../api'
import Card from '../components/Card.jsx'
import BulletList from '../components/BulletList.jsx'
import SourcesCard from '../components/SourcesCard.jsx'
import VideoSuggestions from '../components/VideoSuggestions.jsx'
import GroundedBadge from '../components/GroundedBadge.jsx'
import PageHeader from '../components/PageHeader.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import Button from '../components/Button.jsx'

const LEVELS = ['Simple', 'Intermediate', 'Advanced']

export default function Simplifier() {
  const [form, setForm] = useState({ topic: '', text: '', level: 'Simple' })
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm({ ...form, [name]: value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setResult(null)
    setLoading(true)
    try {
      const res = await simplifyTopic(form)
      setResult(res)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Topic Simplifier"
        description="Re-explain a piece of curriculum text at the level your students need."
      />

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-5"
      >
        <input
          name="topic"
          placeholder="Topic (e.g. Photosynthesis)"
          value={form.topic}
          onChange={handleChange}
          required
          className="rounded border border-slate-300 px-3 py-2 text-sm"
        />
        <textarea
          name="text"
          placeholder="Paste the text you want simplified"
          value={form.text}
          onChange={handleChange}
          required
          rows={6}
          className="rounded border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          name="level"
          value={form.level}
          onChange={handleChange}
          className="rounded border border-slate-300 px-3 py-2 text-sm"
        >
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>

        <Button type="submit" loading={loading} className="w-full">
          {loading ? 'Simplifying…' : 'Simplify'}
        </Button>
      </form>

      <div className="mt-4">
        <ErrorBanner message={error} />
      </div>

      {result && (
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Simplified explanation</h2>
            <GroundedBadge />
          </div>

          <Card title="Simple explanation">
            <p className="text-sm text-slate-700">{result.simple_explanation}</p>
          </Card>

          <Card title="Analogy">
            <p className="text-sm text-slate-700">{result.analogy}</p>
          </Card>

          <Card title="Example">
            <p className="text-sm text-slate-700">{result.example}</p>
          </Card>

          <Card title="Key takeaways">
            <BulletList items={result.key_takeaways} />
          </Card>

          <Card title="Quick check">
            <p className="text-sm text-slate-700">{result.quick_check}</p>
          </Card>

          <VideoSuggestions videos={result.video_suggestions} />

          <SourcesCard sources={result.sources} sourceDetails={result.source_details} />
        </div>
      )}
    </div>
  )
}
