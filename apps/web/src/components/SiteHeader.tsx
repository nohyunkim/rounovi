import { Link, NavLink } from 'react-router'
import { useAuth } from '../auth/AuthContext'

const links = [
  { to: '/explore', label: '여행지 탐색' },
  { to: '/trips/new', label: '일정 만들기' },
  { to: '/my-trips', label: '내 여행' },
  { to: '/guides', label: '여행 가이드' },
]

export function SiteHeader() {
  const { user, signOut } = useAuth()
  return <header className="site-header"><div className="site-header-inner">
    <Link to="/" className="site-logo" aria-label="ROUNOVI 홈">rounovi<span>.</span></Link>
    <nav aria-label="주 메뉴" className="site-nav">{links.map(({ to, label }) =>
      <NavLink key={to} to={to} className={({ isActive }) => isActive ? 'site-nav-link is-active' : 'site-nav-link'}>{label}</NavLink>,
    )}</nav>
    <Link className="header-search" to="/places" aria-label="여행지 검색">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10.8" cy="10.8" r="6.6" /><path d="m16 16 5 5" /></svg>
    </Link>
    <Link className="header-account" to={user ? '/my-trips' : '/auth/login'} aria-label={user ? '내 즐겨찾기' : '로그인'}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="8" r="3.2" /><path d="M5.8 19.2c.8-3.1 3-4.7 6.2-4.7s5.4 1.6 6.2 4.7" /></svg>
    </Link>
    {user && <button className="header-signout" type="button" onClick={() => void signOut().catch(() => {})}>로그아웃</button>}
  </div></header>
}
