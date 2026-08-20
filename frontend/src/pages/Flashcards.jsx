import { useState } from 'react'
import { generateFlashcards } from '../api'
import PageHeader from '../components/PageHeader.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Button from '../components/Button.jsx'
import Card from '../components/Card.jsx'
import SourcesCard from '../components/SourcesCard.jsx'
import GroundedBadge from '../components/GroundedBadge.jsx'

const DIFFICULTIES = ['Easy', 'Medium', 'Hard']

const DIFFICULTY_STYLES = {
  easy: 'bg-emerald-100 text-emerald-700',
  medium: 'bg-amber-100 text-amber-700',
  hard: 'bg-red-100 text-red-700',
}

function difficultyClass(difficulty) {
  return DIFFICULTY_STYLES[(difficulty || '').toLowerCase()] || 'bg-slate-100 text-slate-700'
}

function shuffleOrder(length) {
  const order = Array.from({ length }, (_, i) => i)
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

export default function Flashcards() {
  const [form, setForm] = useState({ topic: '', grade: '', count: 10, difficulty: 'Medium' })
  const [deck, setDeck] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const [order, setOrder] = useState([])
  const [currentPos, setCurrentPos] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)
  const [statusMap, setStatusMap] = useState({})

  const handleChange = (e) => {
    const { name, value } = e.target
    setForm({ ...form, [name]: name === 'count' ? Number(value) : value })
  }

  const runGeneration = async () => {
    setError(null)
    setLoading(true)
    try {
      const result = await generateFlashcards(form)
      setDeck(result)
      setOrder(Array.from({ length: result.flashcards.length }, (_, i) => i))
      setCurrentPos(0)
      setShowAnswer(false)
      setStatusMap({})
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    await runGeneration()
  }

  const total = deck?.flashcards?.length || 0
  const currentCardIndex = order[currentPos]
  const currentCard = deck?.flashcards?.[currentCardIndex]

  const knownCount = Object.values(statusMap).filter((s) => s === 'known').length
  const reviewCount = Object.values(statusMap).filter((s) => s === 'review').length
  const progressPct = total ? Math.round(((knownCount + reviewCount) / total) * 100) : 0

  const handlePrev = () => {
    setShowAnswer(false)
    setCurrentPos((p) => Math.max(0, p - 1))
  }

  const handleNext = () => {
    setShowAnswer(false)
    setCurrentPos((p) => Math.min(total - 1, p + 1))
  }

  const handleShuffle = () => {
    setOrder(shuffleOrder(total))
    setCurrentPos(0)
    setShowAnswer(false)
  }

  const handleRestart = () => {
    setOrder(Array.from({ length: total }, (_, i) => i))
    setCurrentPos(0)
    setShowAnswer(false)
    setStatusMap({})
  }

  const handleStudy = (status) => {
    setStatusMap((prev) => ({ ...prev, [currentCardIndex]: status }))
    setShowAnswer(false)
    if (currentPos < order.length - 1) {
      setCurrentPos((p) => p + 1)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="AI Flashcard Generator"
        description="Generate a study deck grounded in your curriculum, then quiz yourself."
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
          name="count"
          type="number"
          min="1"
          max="30"
          placeholder="Number of cards"
          value={form.count}
          onChange={handleChange}
          required
          className="rounded border border-slate-300 px-3 py-2 text-sm"
        />
        <select
          name="difficulty"
          value={form.difficulty}
          onChange={handleChange}
          className="rounded border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
        >
          {DIFFICULTIES.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <Button type="submit" loading={loading} className="sm:col-span-2 w-full">
          {loading ? 'Generating…' : 'Generate Flashcards'}
        </Button>
      </form>

      <div className="mt-4">
        <ErrorBanner message={error} />
      </div>

      {deck && total === 0 && (
        <div className="mt-6">
          <EmptyState
            title="No flashcards were generated"
            description="Try regenerating, or adjust the topic and try again."
          />
        </div>
      )}

      {deck && total > 0 && currentCard && (
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Flashcards — {deck.topic}</h2>
            <GroundedBadge />
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Flashcard {currentPos + 1} / {total}
            </p>
            <p className="mt-4 text-lg font-medium text-slate-900">{currentCard.question}</p>

            {!showAnswer ? (
              <Button type="button" className="mt-6" onClick={() => setShowAnswer(true)}>
                Show Answer
              </Button>
            ) : (
              <div className="mt-6 space-y-3 text-left">
                <div className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">
                  <span className="font-medium">Answer: </span>
                  {currentCard.answer}
                </div>
                <div className="rounded bg-slate-50 p-3 text-sm text-slate-600">
                  <span className="font-medium">Hint: </span>
                  {currentCard.hint}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${difficultyClass(currentCard.difficulty)}`}
                  >
                    {currentCard.difficulty}
                  </span>
                  <div className="flex gap-2">
                    <Button type="button" variant="secondary" onClick={() => handleStudy('review')}>
                      Review Again
                    </Button>
                    <Button type="button" onClick={() => handleStudy('known')}>
                      I knew this
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={handlePrev} disabled={currentPos === 0}>
                Previous
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={handleNext}
                disabled={currentPos === total - 1}
              >
                Next
              </Button>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={handleShuffle}>
                Shuffle
              </Button>
              <Button type="button" variant="secondary" onClick={handleRestart}>
                Restart
              </Button>
              <Button type="button" variant="secondary" onClick={runGeneration} loading={loading}>
                Regenerate
              </Button>
            </div>
          </div>

          <Card title="Study progress">
            <div className="h-2 w-full overflow-hidden rounded bg-slate-200">
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-slate-600">
              Known: {knownCount} · Review: {reviewCount} · Remaining: {total - knownCount - reviewCount}
            </p>
          </Card>

          <SourcesCard sources={deck.sources} sourceDetails={deck.source_details} />
        </div>
      )}
    </div>
  )
}
