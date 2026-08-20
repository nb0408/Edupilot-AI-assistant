import Card from './Card.jsx'

function PlayIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M2 10a8 8 0 1116 0 8 8 0 01-16 0zm6.39-2.908a.75.75 0 00-1.14.638v4.54a.75.75 0 001.14.638l3.5-2.27a.75.75 0 000-1.276l-3.5-2.27z"
        clipRule="evenodd"
      />
    </svg>
  )
}

export default function VideoSuggestions({ videos }) {
  if (!videos || videos.length === 0) return null

  return (
    <Card
      title="Suggested videos"
      actions={
        <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-medium text-red-600">
          YouTube search
        </span>
      }
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {videos.map((video) => (
          <a
            key={video.url}
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5 transition hover:border-red-200 hover:bg-red-50"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-600 text-white transition group-hover:scale-105">
              <PlayIcon />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-slate-800">{video.title}</span>
              <span className="block truncate text-xs text-slate-500">Search YouTube →</span>
            </span>
          </a>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-slate-400">
        These open a YouTube search for the suggested query — pick the best match for your class.
      </p>
    </Card>
  )
}
