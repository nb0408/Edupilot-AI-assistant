import { useState } from 'react'
import { generateActivity } from '../api'
import Card from '../components/Card.jsx'
import BulletList from '../components/BulletList.jsx'
import SourcesCard from '../components/SourcesCard.jsx'
import GroundedBadge from '../components/GroundedBadge.jsx'
import PageHeader from '../components/PageHeader.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import Button from '../components/Button.jsx'

export default function ActivityGenerator() {
  const [form, setForm] = useState({
    topic: '',
    grade: '',
    class_size: 30,
    duration: 40,
    available_materials: '',
  })
  const [activity, setActivity] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm({
      ...form,
      [name]: name === 'class_size' || name === 'duration' ? Number(value) : value,
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setActivity(null)
    setLoading(true)
    try {
      const payload = {
        ...form,
        available_materials: form.available_materials
          .split(',')
          .map((m) => m.trim())
          .filter(Boolean),
      }
      const result = await generateActivity(payload)
      setActivity(result)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Classroom Activity Generator"
        description="Design a hands-on, curriculum-grounded activity for your class."
      />

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-white p-5 sm:grid-cols-2"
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
          name="class_size"
          type="number"
          min="1"
          max="200"
          placeholder="Class size"
          value={form.class_size}
          onChange={handleChange}
          required
          className="rounded border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          name="duration"
          type="number"
          min="5"
          max="180"
          placeholder="Duration (minutes)"
          value={form.duration}
          onChange={handleChange}
          required
          className="rounded border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          name="available_materials"
          placeholder="Available materials (comma-separated)"
          value={form.available_materials}
          onChange={handleChange}
          className="rounded border border-slate-300 px-3 py-2 text-sm"
        />

        <Button type="submit" loading={loading} className="sm:col-span-2 w-full">
          {loading ? 'Generating…' : 'Generate'}
        </Button>
      </form>

      <div className="mt-4">
        <ErrorBanner message={error} />
      </div>

      {activity && (
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">{activity.title}</h2>
            <GroundedBadge />
          </div>

          <Card title="Objective">
            <p className="text-sm text-slate-700">{activity.objective}</p>
          </Card>

          <Card title="Materials">
            <BulletList items={activity.materials} />
          </Card>

          <Card title="Preparation">
            <BulletList items={activity.preparation} />
          </Card>

          <Card title="Steps">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
              {activity.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </Card>

          <Card title="Teacher role">
            <p className="text-sm text-slate-700">{activity.teacher_role}</p>
          </Card>

          <Card title="Student role">
            <p className="text-sm text-slate-700">{activity.student_role}</p>
          </Card>

          <Card title="Learning outcome">
            <p className="text-sm text-slate-700">{activity.learning_outcome}</p>
          </Card>

          <Card title="Assessment">
            <p className="text-sm text-slate-700">{activity.assessment}</p>
          </Card>

          <SourcesCard sources={activity.sources} sourceDetails={activity.source_details} />
        </div>
      )}
    </div>
  )
}
