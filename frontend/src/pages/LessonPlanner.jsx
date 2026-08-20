import { useState } from 'react'
import { adaptContent, generateLessonPlan } from '../api'
import Card from '../components/Card.jsx'
import BulletList from '../components/BulletList.jsx'
import SourcesCard from '../components/SourcesCard.jsx'
import VideoSuggestions from '../components/VideoSuggestions.jsx'
import ConceptConnections from '../components/ConceptConnections.jsx'
import GroundedBadge from '../components/GroundedBadge.jsx'
import PageHeader from '../components/PageHeader.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import Button from '../components/Button.jsx'

const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced']

const QUICK_ACTIONS = [
  { label: 'Make Simpler', instruction: 'Make this lesson simpler and easier to understand.' },
  {
    label: 'More Interactive',
    instruction: 'Make this lesson more interactive, with more engaging, hands-on activities.',
  },
  { label: 'Reduce Difficulty', instruction: 'Reduce the difficulty level of this lesson.' },
  {
    label: 'Increase Difficulty',
    instruction: 'Increase the difficulty level of this lesson to challenge students more.',
  },
  { label: 'Add Examples', instruction: 'Add more concrete examples throughout this lesson.' },
]

export default function LessonPlanner() {
  const [form, setForm] = useState({
    topic: '',
    grade: '',
    duration: 40,
    difficulty: 'Intermediate',
    learning_objective: '',
  })
  const [plan, setPlan] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const [adapting, setAdapting] = useState(false)
  const [adaptError, setAdaptError] = useState(null)
  const [adaptedRaw, setAdaptedRaw] = useState(null)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm({ ...form, [name]: name === 'duration' ? Number(value) : value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setPlan(null)
    setLoading(true)
    try {
      const result = await generateLessonPlan(form)
      setPlan(result)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleAdapt = async (instruction) => {
    if (!plan) return
    setAdapting(true)
    setAdaptError(null)
    setAdaptedRaw(null)
    try {
      const res = await adaptContent({ content: JSON.stringify(plan), instruction })
      try {
        const parsed = JSON.parse(res.adapted_content)
        if (parsed && parsed.title && parsed.lesson_flow) {
          setPlan(parsed)
        } else {
          setAdaptedRaw(res.adapted_content)
        }
      } catch {
        setAdaptedRaw(res.adapted_content)
      }
    } catch (err) {
      setAdaptError(err.message)
    } finally {
      setAdapting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="AI Lesson Planner"
        description="Generate a classroom-ready lesson plan grounded in your uploaded curriculum."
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
        <select
          name="difficulty"
          value={form.difficulty}
          onChange={handleChange}
          className="rounded border border-slate-300 px-3 py-2 text-sm"
        >
          {DIFFICULTIES.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <input
          name="learning_objective"
          placeholder="Learning objective"
          value={form.learning_objective}
          onChange={handleChange}
          required
          className="rounded border border-slate-300 px-3 py-2 text-sm"
        />

        <Button type="submit" loading={loading} className="sm:col-span-2 w-full">
          {loading ? 'Generating…' : 'Generate'}
        </Button>
      </form>

      <div className="mt-4">
        <ErrorBanner message={error} />
      </div>

      {plan && (
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">{plan.title}</h2>
            <GroundedBadge />
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="mb-2 text-sm font-medium text-slate-900">Adapt this lesson</p>
            <div className="flex flex-wrap gap-2">
              {QUICK_ACTIONS.map((action) => (
                <Button
                  key={action.label}
                  type="button"
                  variant="secondary"
                  onClick={() => handleAdapt(action.instruction)}
                  disabled={adapting}
                  className="text-xs"
                >
                  {action.label}
                </Button>
              ))}
            </div>
            {adapting && <p className="mt-2 text-xs text-slate-500">Adapting…</p>}
            {adaptError && (
              <div className="mt-2">
                <ErrorBanner message={adaptError} />
              </div>
            )}
          </div>

          {adaptedRaw && (
            <Card title="Adapted content">
              <pre className="whitespace-pre-wrap text-sm text-slate-700">{adaptedRaw}</pre>
            </Card>
          )}

          <Card title="Learning objectives">
            <BulletList items={plan.learning_objectives} />
          </Card>

          <Card title="Prerequisites">
            <BulletList items={plan.prerequisites} />
          </Card>

          <Card title="Materials">
            <BulletList items={plan.materials} />
          </Card>

          <Card title="Lesson flow">
            <ol className="space-y-2">
              {plan.lesson_flow.map((step, i) => (
                <li key={i} className="rounded border border-slate-100 bg-slate-50 p-3 text-sm">
                  <div className="flex items-center justify-between font-medium text-slate-800">
                    <span>{step.step}</span>
                    <span className="text-xs text-slate-500">{step.duration_minutes} min</span>
                  </div>
                  <p className="mt-1 text-slate-600">{step.description}</p>
                </li>
              ))}
            </ol>
          </Card>

          <Card title="Key concepts">
            <BulletList items={plan.key_concepts} />
          </Card>

          <Card title="Assessment">
            <BulletList items={plan.assessment} />
          </Card>

          <Card title="Homework">
            <p className="text-sm text-slate-700">{plan.homework}</p>
          </Card>

          <Card title="Teacher notes">
            <p className="text-sm text-slate-700">{plan.teacher_notes}</p>
          </Card>

          <ConceptConnections connections={plan.concept_connections} />

          <VideoSuggestions videos={plan.video_suggestions} />

          <SourcesCard sources={plan.sources} sourceDetails={plan.source_details} />
        </div>
      )}
    </div>
  )
}
