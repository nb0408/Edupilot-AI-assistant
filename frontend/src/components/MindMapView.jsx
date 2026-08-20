import { useState } from 'react'

const COLOR_MAP = {
  green: { bg: 'bg-emerald-50', border: 'border-emerald-300', text: 'text-emerald-800', dot: 'bg-emerald-500' },
  blue: { bg: 'bg-blue-50', border: 'border-blue-300', text: 'text-blue-800', dot: 'bg-blue-500' },
  orange: { bg: 'bg-orange-50', border: 'border-orange-300', text: 'text-orange-800', dot: 'bg-orange-500' },
  purple: { bg: 'bg-purple-50', border: 'border-purple-300', text: 'text-purple-800', dot: 'bg-purple-500' },
  teal: { bg: 'bg-teal-50', border: 'border-teal-300', text: 'text-teal-800', dot: 'bg-teal-500' },
  red: { bg: 'bg-red-50', border: 'border-red-300', text: 'text-red-800', dot: 'bg-red-500' },
  pink: { bg: 'bg-pink-50', border: 'border-pink-300', text: 'text-pink-800', dot: 'bg-pink-500' },
  yellow: { bg: 'bg-yellow-50', border: 'border-yellow-300', text: 'text-yellow-800', dot: 'bg-yellow-500' },
}

function colorFor(name) {
  return COLOR_MAP[(name || '').toLowerCase()] || COLOR_MAP.blue
}

function ChildItem({ child, textClass }) {
  const [open, setOpen] = useState(false)
  const hasGrandchildren = child.children && child.children.length > 0

  return (
    <li className="rounded bg-white/70 px-2 py-1.5 text-sm text-slate-700">
      <div className="flex items-center justify-between gap-2">
        <span>{child.title}</span>
        {hasGrandchildren && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className={`shrink-0 text-xs font-medium ${textClass}`}
          >
            {open ? 'Hide' : `+${child.children.length}`}
          </button>
        )}
      </div>
      {hasGrandchildren && open && (
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-slate-500">
          {child.children.map((grandchild, i) => (
            <li key={i}>{grandchild}</li>
          ))}
        </ul>
      )}
    </li>
  )
}

function BranchCard({ branch }) {
  const [open, setOpen] = useState(true)
  const c = colorFor(branch.color)

  return (
    <div className={`w-full rounded-lg border ${c.border} ${c.bg} p-3`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 text-left"
      >
        <span className={`flex items-center gap-2 text-sm font-semibold ${c.text}`}>
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${c.dot}`} />
          {branch.title}
        </span>
        <span className={`shrink-0 text-xs font-medium ${c.text}`}>{open ? '−' : '+'}</span>
      </button>

      {open && branch.children?.length > 0 && (
        <ul className="mt-2 space-y-2">
          {branch.children.map((child, i) => (
            <ChildItem key={i} child={child} textClass={c.text} />
          ))}
        </ul>
      )}
    </div>
  )
}

export default function MindMapView({ data }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-6">
      <div className="flex justify-center">
        <div className="rounded-full bg-slate-900 px-6 py-3 text-center text-base font-semibold text-white shadow-sm">
          {data.central_topic}
        </div>
      </div>

      <div className="mx-auto mt-2 h-6 w-px bg-slate-300" />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.branches.map((branch, i) => (
          <BranchCard key={i} branch={branch} />
        ))}
      </div>
    </div>
  )
}
