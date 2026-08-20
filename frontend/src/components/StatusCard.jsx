export default function StatusCard({ status, data, error }) {
  if (status === 'loading') {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-5 text-slate-500">
        Checking backend…
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-5">
        <p className="font-medium text-red-800">Backend unreachable</p>
        <p className="mt-1 text-sm text-red-700">{error}</p>
      </div>
    )
  }

  return (
    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5">
      <p className="font-medium text-emerald-800">Backend connected</p>
      <pre className="mt-2 overflow-x-auto rounded bg-white/70 p-3 text-xs text-slate-700">
        {JSON.stringify(data, null, 2)}
      </pre>
    </div>
  )
}
