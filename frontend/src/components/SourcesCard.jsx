import { useState } from 'react'
import Card from './Card.jsx'

function ScoreBar({ label, value, colorClass }) {
  const pct = Math.round((value ?? 0) * 100)
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <span>{label}</span>
        <span className="font-medium text-slate-700">{pct}%</span>
      </div>
      <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${colorClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

function SourceDetailChip({ detail }) {
  const [open, setOpen] = useState(false)
  const hasBreakdown = detail.bm25_score !== undefined || detail.semantic_score !== undefined

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <span className="flex items-center gap-2 truncate">
          <svg className="h-3.5 w-3.5 shrink-0 text-brand-500" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path d="M4 4a2 2 0 012-2h5.586A2 2 0 0113 2.586L15.414 5A2 2 0 0116 6.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
          </svg>
          <span className="truncate text-xs font-medium text-slate-800">{detail.filename}</span>
        </span>
        {hasBreakdown && (
          <span className="shrink-0 text-[10px] font-medium text-brand-600">
            {open ? 'Hide match' : 'Why this source?'}
          </span>
        )}
      </button>

      {open && hasBreakdown && (
        <div className="mt-2.5 space-y-2 border-t border-slate-200 pt-2.5">
          <ScoreBar label="Keyword match (BM25)" value={detail.bm25_score} colorClass="bg-amber-400" />
          {detail.semantic_score !== null && detail.semantic_score !== undefined && (
            <ScoreBar label="Semantic similarity" value={detail.semantic_score} colorClass="bg-brand-500" />
          )}
          {detail.matched_terms && detail.matched_terms.length > 0 && (
            <div>
              <p className="mb-1 text-[11px] text-slate-500">Matched keywords</p>
              <div className="flex flex-wrap gap-1">
                {detail.matched_terms.map((term) => (
                  <span
                    key={term}
                    className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800"
                  >
                    {term}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function SourcesCard({ sources, sourceDetails }) {
  const hasDetails = sourceDetails && sourceDetails.length > 0
  const hasPlain = sources && sources.length > 0

  if (!hasDetails && !hasPlain) {
    return (
      <Card title="Sources">
        <p className="text-sm text-slate-500">
          No matching curriculum documents were found for this topic — this result relied on
          general knowledge only.
        </p>
      </Card>
    )
  }

  return (
    <Card
      title="Sources"
      actions={
        hasDetails && (
          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-medium text-brand-700">
            transparent retrieval
          </span>
        )
      }
    >
      {hasDetails ? (
        <div className="space-y-2">
          {sourceDetails.map((detail) => (
            <SourceDetailChip key={detail.filename} detail={detail} />
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {sources.map((filename) => (
            <span
              key={filename}
              className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
            >
              {filename}
            </span>
          ))}
        </div>
      )}
    </Card>
  )
}
