import Card from './Card.jsx'
import BulletList from './BulletList.jsx'
import SourcesCard from './SourcesCard.jsx'
import VideoSuggestions from './VideoSuggestions.jsx'
import ConceptConnections from './ConceptConnections.jsx'

function humanize(key) {
  return key
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

function renderValue(value) {
  if (Array.isArray(value)) {
    const allStrings = value.every((v) => typeof v === 'string')
    if (allStrings) return <BulletList items={value} />
    return <pre className="overflow-x-auto text-xs text-slate-600">{JSON.stringify(value, null, 2)}</pre>
  }
  if (typeof value === 'string') {
    return <p className="whitespace-pre-wrap text-sm text-slate-700">{value}</p>
  }
  return <pre className="overflow-x-auto text-xs text-slate-600">{JSON.stringify(value, null, 2)}</pre>
}

export default function GenericContentView({ data }) {
  if (!data || typeof data !== 'object') {
    return <p className="text-sm text-slate-500">No content to display.</p>
  }

  const { sources, source_details, video_suggestions, concept_connections, ...rest } = data

  return (
    <div className="space-y-3">
      {Object.entries(rest).map(([key, value]) => (
        <Card key={key} title={humanize(key)}>
          {renderValue(value)}
        </Card>
      ))}
      {video_suggestions !== undefined && <VideoSuggestions videos={video_suggestions} />}
      {concept_connections !== undefined && concept_connections.length > 0 && (
        <ConceptConnections connections={concept_connections} />
      )}
      {sources !== undefined && <SourcesCard sources={sources} sourceDetails={source_details} />}
    </div>
  )
}
