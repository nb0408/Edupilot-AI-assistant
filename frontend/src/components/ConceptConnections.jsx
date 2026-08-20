import Card from './Card.jsx'

const RELATION_LABEL = {
  prerequisite: 'is a prerequisite of',
  builds_on: 'is built on by',
  related: 'relates to',
  same_concept: 'is the same concept as',
}

function ConnectionRow({ connection }) {
  const crossDoc = connection.source_document !== connection.target_document
  const label = RELATION_LABEL[connection.relation_type] || 'connects to'

  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm">
      <span className="font-medium text-slate-800">{connection.concept}</span>
      <span className="text-xs text-slate-500">{label}</span>
      <span className="font-medium text-slate-800">{connection.related_concept}</span>
      {crossDoc ? (
        <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-medium text-brand-700">
          {connection.source_document} → {connection.target_document}
        </span>
      ) : (
        <span className="ml-auto text-[10px] text-slate-400">{connection.source_document}</span>
      )}
    </div>
  )
}

export default function ConceptConnections({ connections }) {
  if (!connections || connections.length === 0) return null
  const crossDocCount = connections.filter((c) => c.source_document !== c.target_document).length

  return (
    <Card
      title="Cross-document concept connections"
      actions={
        crossDocCount > 0 && (
          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-medium text-brand-700">
            {crossDocCount} across documents
          </span>
        )
      }
    >
      <p className="mb-3 text-xs text-slate-500">
        Built from the knowledge graph across all your uploaded documents — not just this topic's
        top-matching chunks.
      </p>
      <div className="space-y-1.5">
        {connections.map((connection, i) => (
          <ConnectionRow key={i} connection={connection} />
        ))}
      </div>
    </Card>
  )
}
