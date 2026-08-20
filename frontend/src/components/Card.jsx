export default function Card({ title, actions, children, className = '' }) {
  return (
    <div className={`rounded-xl border border-slate-200/80 bg-white p-5 shadow-card ${className}`}>
      {(title || actions) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h3 className="text-sm font-semibold text-slate-900">{title}</h3>}
          {actions}
        </div>
      )}
      {children}
    </div>
  )
}
