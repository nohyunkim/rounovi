import { Link, NavLink } from 'react-router'

const links = [
  { to: '/explore', label: '여행지 탐색' },
  { to: '/trips/new', label: '일정 만들기' },
  { to: '/my-trips', label: '내 여행' },
  { to: '/guides', label: '여행 가이드' },
]

export function SiteHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
        <Link to="/" className="text-lg font-extrabold tracking-tight" aria-label="ROUNOVI 첫 화면">
          rounovi<span className="text-blue-700">.</span>
        </Link>
        <nav aria-label="주 메뉴" className="flex flex-wrap gap-4 text-sm">
          {links.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => isActive ? 'font-semibold text-blue-700' : 'text-slate-700 hover:text-blue-700'}
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  )
}
