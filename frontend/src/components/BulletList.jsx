export default function BulletList({ items }) {
  if (!items || items.length === 0) {
    return <p className="text-sm text-slate-500">None provided.</p>
  }
  return (
    <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  )
}
