import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../AuthContext'

function Icon({ path, className = 'h-4 w-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className={className} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  )
}

const ICONS = {
  dashboard: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
  curriculum: 'M4 19.5A2.5 2.5 0 016.5 17H20M4 19.5A2.5 2.5 0 006.5 22H20V4a2 2 0 00-2-2H6.5A2.5 2.5 0 004 4.5v15z',
  lesson: 'M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25',
  quiz: 'M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  graph: 'M9 3.75a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM19.5 8.25a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM9 20.25a1.5 1.5 0 11-3 0 1.5 1.5 0 013 0zM7.5 4.5L18 8.25m-10.5 9L18 9m-10.5 9.75L18 9.75',
  mindmap: 'M8 12h8m-8 0a4 4 0 100-8 4 4 0 000 8zm8 0a4 4 0 100 8 4 4 0 000-8zm0 0a4 4 0 100-8 4 4 0 000 8z',
  flashcards: 'M12 6.75a5.25 5.25 0 016.775-5.025.75.75 0 01.313 1.248l-3.32 3.319c.063.475.276.934.641 1.299.365.365.824.578 1.3.641l3.318-3.319a.75.75 0 011.248.313 5.25 5.25 0 01-5.472 6.756c-1.018-.086-1.87.1-2.309.634L7.344 21.3A3.298 3.298 0 112.7 16.657l8.684-7.151c.533-.44.72-1.291.634-2.309A5.342 5.342 0 0112 6.75z',
  simplify: 'M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z',
  activity: 'M15.75 15.75l-2.489-2.489m0 0a3.375 3.375 0 10-4.773-4.773 3.375 3.375 0 004.774 4.774zM21 21l-5.197-5.197',
  history: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
}

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: ICONS.dashboard },
  { to: '/curriculum', label: 'My Curriculum', icon: ICONS.curriculum },
  { to: '/lesson-planner', label: 'Lesson Planner', icon: ICONS.lesson },
  { to: '/quiz-generator', label: 'Quiz Generator', icon: ICONS.quiz },
  { to: '/knowledge-graph', label: 'Knowledge Graph', icon: ICONS.graph, badge: 'New' },
  { to: '/mindmap', label: 'Mind Maps', icon: ICONS.mindmap },
  { to: '/flashcards', label: 'Flashcards', icon: ICONS.flashcards },
  { to: '/simplifier', label: 'Topic Simplifier', icon: ICONS.simplify },
  { to: '/activity-generator', label: 'Activities', icon: ICONS.activity },
  { to: '/history', label: 'History', icon: ICONS.history },
]

function Logo() {
  return (
    <div className="flex items-center gap-2 px-2">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-gradient text-sm font-bold text-white shadow-sm">
        EP
      </span>
      <span className="text-lg font-semibold text-slate-900">EduPilot AI</span>
    </div>
  )
}

function NavLinks({ onNavigate }) {
  const location = useLocation()
  return (
    <nav className="space-y-1">
      {NAV_ITEMS.map((item) => {
        const active = location.pathname === item.to
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
              active
                ? 'bg-brand-gradient text-white shadow-sm'
                : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700'
            }`}
          >
            <Icon path={item.icon} className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
            <span className="truncate">{item.label}</span>
            {item.badge && !active && (
              <span className="ml-auto rounded-full bg-brand-100 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">
                {item.badge}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}

function UserPanel() {
  const { user, logout } = useAuth()
  const initial = (user?.name || '?').charAt(0).toUpperCase()
  return (
    <div className="border-t border-slate-200 pt-4">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
          {initial}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-900">{user?.name}</p>
          <p className="truncate text-xs text-slate-500">{user?.email}</p>
        </div>
      </div>
      <button
        onClick={logout}
        className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
      >
        Log out
      </button>
    </div>
  )
}

export default function Layout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="min-h-screen">
      <div className="no-print flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
        <Logo />
        <button
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700"
        >
          Menu
        </button>
      </div>

      {mobileOpen && (
        <div className="no-print border-b border-slate-200 bg-white p-4 md:hidden">
          <NavLinks onNavigate={() => setMobileOpen(false)} />
          <div className="mt-4">
            <UserPanel />
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-7xl">
        <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white p-4 md:flex">
          <div className="mb-6">
            <Logo />
          </div>
          <div className="thin-scroll flex-1 overflow-y-auto">
            <NavLinks />
          </div>
          <UserPanel />
        </aside>

        <main className="min-w-0 flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  )
}
