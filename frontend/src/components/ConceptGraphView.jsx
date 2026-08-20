import { useMemo, useState } from 'react'

const DOC_COLORS = [
  { fill: '#8b5cf6', ring: '#ddd6fe' }, // brand violet
  { fill: '#0ea5e9', ring: '#bae6fd' }, // sky
  { fill: '#f59e0b', ring: '#fde68a' }, // amber
  { fill: '#10b981', ring: '#a7f3d0' }, // emerald
  { fill: '#ec4899', ring: '#fbcfe8' }, // pink
  { fill: '#6366f1', ring: '#c7d2fe' }, // indigo
]

const WIDTH = 900
const HEIGHT = 560

// Deterministic layout with no external graph library: documents are placed in an
// outer ring, and each document's concepts are placed in a small circle around its
// document anchor. No physics simulation needed for the concept counts this app
// deals with, and it keeps same-document concepts visually clustered while
// cross-document edges (drawn separately, highlighted) visibly cut across clusters.
function layout(nodes) {
  const byDoc = new Map()
  for (const node of nodes) {
    if (!byDoc.has(node.document_id)) byDoc.set(node.document_id, [])
    byDoc.get(node.document_id).push(node)
  }

  const docIds = [...byDoc.keys()]
  const centerX = WIDTH / 2
  const centerY = HEIGHT / 2
  const docRingRadius = Math.min(WIDTH, HEIGHT) / 2 - 140

  const positions = new Map()
  const docAnchors = new Map()

  docIds.forEach((docId, i) => {
    const angle = (2 * Math.PI * i) / docIds.length - Math.PI / 2
    const anchorX = centerX + docRingRadius * Math.cos(angle)
    const anchorY = centerY + docRingRadius * Math.sin(angle)
    docAnchors.set(docId, { x: anchorX, y: anchorY, angle })

    const concepts = byDoc.get(docId)
    const clusterRadius = Math.min(110, 30 + concepts.length * 9)
    concepts.forEach((node, j) => {
      const cAngle = (2 * Math.PI * j) / Math.max(concepts.length, 1)
      positions.set(node.id, {
        x: anchorX + clusterRadius * Math.cos(cAngle),
        y: anchorY + clusterRadius * Math.sin(cAngle),
      })
    })
  })

  return { positions, docAnchors, docIds }
}

function colorForDoc(docId, docIds) {
  const idx = docIds.indexOf(docId) % DOC_COLORS.length
  return DOC_COLORS[idx >= 0 ? idx : 0]
}

export default function ConceptGraphView({ nodes, edges, documents }) {
  const [hoveredNode, setHoveredNode] = useState(null)
  const [onlyCrossDoc, setOnlyCrossDoc] = useState(false)

  const { positions, docAnchors, docIds } = useMemo(() => layout(nodes), [nodes])
  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes])

  const visibleEdges = onlyCrossDoc ? edges.filter((e) => e.cross_document) : edges

  const filenameById = useMemo(() => {
    const map = new Map()
    for (const doc of documents) map.set(doc.id, doc.filename)
    return map
  }, [documents])

  const highlightedNodeIds = useMemo(() => {
    if (hoveredNode === null) return null
    const ids = new Set([hoveredNode])
    for (const edge of edges) {
      if (edge.source === hoveredNode) ids.add(edge.target)
      if (edge.target === hoveredNode) ids.add(edge.source)
    }
    return ids
  }, [hoveredNode, edges])

  if (nodes.length === 0) return null

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          {docIds.map((docId) => {
            const color = colorForDoc(docId, docIds)
            return (
              <span key={docId} className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color.fill }} />
                <span className="max-w-[160px] truncate">{filenameById.get(docId) || `Doc ${docId}`}</span>
              </span>
            )
          })}
        </div>
        <label className="flex items-center gap-1.5 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={onlyCrossDoc}
            onChange={(e) => setOnlyCrossDoc(e.target.checked)}
          />
          Show only cross-document links
        </label>
      </div>

      <div className="thin-scroll overflow-x-auto">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width="100%" height={HEIGHT} className="min-w-[640px]">
          {visibleEdges.map((edge, i) => {
            const from = positions.get(edge.source)
            const to = positions.get(edge.target)
            if (!from || !to) return null
            const dimmed =
              highlightedNodeIds && !(highlightedNodeIds.has(edge.source) && highlightedNodeIds.has(edge.target))
            return (
              <line
                key={i}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={edge.cross_document ? '#7c3aed' : '#cbd5e1'}
                strokeWidth={edge.cross_document ? 2 : 1.25}
                strokeDasharray={edge.cross_document ? '4 3' : undefined}
                opacity={dimmed ? 0.08 : edge.cross_document ? 0.85 : 0.5}
              />
            )
          })}

          {nodes.map((node) => {
            const pos = positions.get(node.id)
            if (!pos) return null
            const color = colorForDoc(node.document_id, docIds)
            const dimmed = highlightedNodeIds && !highlightedNodeIds.has(node.id)
            return (
              <g
                key={node.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                onMouseEnter={() => setHoveredNode(node.id)}
                onMouseLeave={() => setHoveredNode(null)}
                style={{ cursor: 'pointer', opacity: dimmed ? 0.25 : 1 }}
              >
                <circle r={16} fill={color.ring} />
                <circle r={7} fill={color.fill} />
                <text
                  y={-22}
                  textAnchor="middle"
                  className="select-none"
                  fontSize={11}
                  fontWeight={hoveredNode === node.id ? 700 : 500}
                  fill="#334155"
                >
                  {node.name.length > 22 ? `${node.name.slice(0, 20)}…` : node.name}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      {hoveredNode !== null && nodeById.get(hoveredNode) && (
        <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
          <p className="font-medium text-slate-800">{nodeById.get(hoveredNode).name}</p>
          {nodeById.get(hoveredNode).description && (
            <p className="mt-0.5 text-xs text-slate-600">{nodeById.get(hoveredNode).description}</p>
          )}
          <p className="mt-1 text-[11px] text-slate-400">
            From {nodeById.get(hoveredNode).filename || 'unknown document'}
          </p>
        </div>
      )}

      <p className="mt-3 text-[11px] text-slate-400">
        Solid grey lines are relationships within one document. Dashed violet lines cross documents —
        the same concept (or a closely matching one) found in more than one of your uploads. Hover a
        node to trace its connections.
      </p>
    </div>
  )
}
