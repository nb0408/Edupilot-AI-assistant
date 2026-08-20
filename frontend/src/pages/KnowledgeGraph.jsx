import { useEffect, useState } from 'react'
import { getDocuments, getKnowledgeGraph } from '../api'
import PageHeader from '../components/PageHeader.jsx'
import ErrorBanner from '../components/ErrorBanner.jsx'
import EmptyState from '../components/EmptyState.jsx'
import ConceptGraphView from '../components/ConceptGraphView.jsx'

export default function KnowledgeGraph() {
  const [graph, setGraph] = useState(null)
  const [documents, setDocuments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const [graphRes, docsRes] = await Promise.all([getKnowledgeGraph(), getDocuments()])
        setGraph(graphRes)
        setDocuments(docsRes)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const crossDocEdgeCount = graph ? graph.edges.filter((e) => e.cross_document).length : 0
  const docsWithConcepts = graph ? new Set(graph.nodes.map((n) => n.document_id)).size : 0

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Knowledge Graph"
        description="Concepts extracted from every document you've uploaded, linked to each other across documents — not just within one file."
      />

      <ErrorBanner message={error} />

      {loading && <p className="text-sm text-slate-500">Loading graph…</p>}

      {!loading && !error && graph && graph.nodes.length === 0 && (
        <EmptyState
          title="No concept graph yet"
          description="Upload at least one PDF in Curriculum — each upload runs an extra concept-extraction pass automatically, and connects it to your other documents."
        />
      )}

      {!loading && !error && graph && graph.nodes.length > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-card">
              <p className="text-2xl font-semibold text-slate-900">{graph.nodes.length}</p>
              <p className="text-xs text-slate-500">Concepts extracted</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-card">
              <p className="text-2xl font-semibold text-slate-900">{docsWithConcepts}</p>
              <p className="text-xs text-slate-500">Documents in the graph</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-card">
              <p className="text-2xl font-semibold text-brand-600">{crossDocEdgeCount}</p>
              <p className="text-xs text-slate-500">Cross-document connections</p>
            </div>
          </div>

          <ConceptGraphView nodes={graph.nodes} edges={graph.edges} documents={documents} />
        </div>
      )}
    </div>
  )
}
