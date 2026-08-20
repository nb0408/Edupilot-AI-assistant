import { useState } from 'react'
import { generateQuiz } from '../api'
import Card from '../components/Card.jsx'
import SourcesCard from '../components/SourcesCard.jsx'
import GroundedBadge from '../components/GroundedBadge.jsx'
import PageHeader from '../components/PageHeader.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import Button from '../components/Button.jsx'

const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced']
const QUESTION_TYPES = ['mcq', 'short_answer', 'true_false']

export default function QuizGenerator() {
  const [form, setForm] = useState({
    topic: '',
    grade: '',
    number_of_questions: 5,
    difficulty: 'Intermediate',
    question_types: ['mcq'],
  })
  const [quiz, setQuiz] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm({ ...form, [name]: name === 'number_of_questions' ? Number(value) : value })
  }

  const toggleType = (type) => {
    setForm((prev) => {
      const has = prev.question_types.includes(type)
      const question_types = has
        ? prev.question_types.filter((t) => t !== type)
        : [...prev.question_types, type]
      return { ...prev, question_types }
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    setQuiz(null)

    if (form.question_types.length === 0) {
      setError('Select at least one question type.')
      return
    }

    setLoading(true)
    try {
      const result = await generateQuiz(form)
      setQuiz(result)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Quiz Generator"
        description="Build a curriculum-grounded assessment in seconds."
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
          name="number_of_questions"
          type="number"
          min="1"
          max="25"
          placeholder="Number of questions"
          value={form.number_of_questions}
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

        <div className="sm:col-span-2">
          <p className="mb-1 text-sm text-slate-700">Question types</p>
          <div className="flex flex-wrap gap-3">
            {QUESTION_TYPES.map((type) => (
              <label key={type} className="flex items-center gap-1.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.question_types.includes(type)}
                  onChange={() => toggleType(type)}
                />
                {type}
              </label>
            ))}
          </div>
        </div>

        <Button type="submit" loading={loading} className="sm:col-span-2 w-full">
          {loading ? 'Generating…' : 'Generate'}
        </Button>
      </form>

      <div className="mt-4">
        <ErrorBanner message={error} />
      </div>

      {quiz && (
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">{quiz.title}</h2>
            <GroundedBadge />
          </div>

          {quiz.questions.map((q, i) => (
            <Card key={i} title={`Question ${i + 1} — ${q.type} (${q.difficulty})`}>
              <p className="text-sm font-medium text-slate-800">{q.question}</p>
              {q.options.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm text-slate-700">
                  {q.options.map((opt, j) => (
                    <li
                      key={j}
                      className={
                        opt === q.answer
                          ? 'rounded bg-emerald-50 px-2 py-1 font-medium text-emerald-800'
                          : 'px-2 py-1'
                      }
                    >
                      {opt}
                    </li>
                  ))}
                </ul>
              )}
              {q.options.length === 0 && (
                <p className="mt-2 rounded bg-emerald-50 px-2 py-1 text-sm font-medium text-emerald-800">
                  Answer: {q.answer}
                </p>
              )}
              <p className="mt-2 text-xs text-slate-500">{q.explanation}</p>
            </Card>
          ))}

          <SourcesCard sources={quiz.sources} sourceDetails={quiz.source_details} />
        </div>
      )}
    </div>
  )
}
