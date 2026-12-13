import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useAuth } from '../auth/AuthContext'

const links = [
  { to: '/explore', label: '여행지 탐색' },
  { to: '/trips/new', label: '일정 만들기' },
  { to: '/my-trips', label: '내 여행' },
  { to: '/guides', label: '여행 가이드' },
]

export function isNavigationActive(to: string, pathname: string) {
  if (to === '/explore') return ['/explore', '/places', '/regions', '/events'].some(path => pathname === path || pathname.startsWith(`${path}/`))
  if (to === '/my-trips') return pathname === '/my-trips' || /^\/trips\/(?!new(?:\/|$))/.test(pathname) || pathname.startsWith('/share/')
  return pathname === to || pathname.startsWith(`${to}/`)
}

export function SiteHeader() {
  const { user, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const accountRef = useRef<HTMLDivElement>(null)
  const accountButtonRef = useRef<HTMLButtonElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const location = useLocation()

  useEffect(() => { setMenuOpen(false); setAccountOpen(false) }, [location.pathname])
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) setAccountOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [])

  return <header className="site-header" onKeyDown={event => {
    if (event.key !== 'Escape') return
    if (menuOpen) { setMenuOpen(false); menuButtonRef.current?.focus() }
    if (accountOpen) { setAccountOpen(false); accountButtonRef.current?.focus() }
  }}><div className="site-header-inner">
    <Link to="/" className="site-logo" aria-label="ROUNOVI 홈">rounovi<span>.</span></Link>
    <nav id="site-navigation" aria-label="주 메뉴" className={`site-nav${menuOpen ? ' is-open' : ''}`}>{links.map(({ to, label }) =>
      <NavLink key={to} to={to} className={isNavigationActive(to, location.pathname) ? 'site-nav-link is-active' : 'site-nav-link'} aria-current={isNavigationActive(to, location.pathname) ? 'page' : undefined}>{label}</NavLink>,
    )}</nav>
    <div className="site-header-actions">
      <Link className="header-icon-button" to="/places" aria-label="여행지 검색" title="여행지 검색">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10.8" cy="10.8" r="6.6" /><path d="m16 16 5 5" /></svg>
      </Link>
      {user ? <div className="header-account-wrap" ref={accountRef}>
        <button ref={accountButtonRef} className={`header-icon-button header-profile${accountOpen ? ' is-open' : ''}`} type="button" aria-label="계정 메뉴" aria-expanded={accountOpen} aria-controls="account-menu" onClick={() => setAccountOpen(value => !value)}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="12" cy="8" r="3.2" /><path d="M5.8 19.2c.8-3.1 3-4.7 6.2-4.7s5.4 1.6 6.2 4.7" /></svg>
        </button>
        {accountOpen && <div id="account-menu" className="header-account-menu"><span className="header-account-caption">내 계정</span><strong>{user.email || 'ROUNOVI 여행자'}</strong><Link to="/my-trips">내 여행 보기</Link><button type="button" onClick={() => void signOut().then(() => setAccountOpen(false)).catch(() => {})}>로그아웃</button></div>}
      </div> : <Link className="header-login" to="/auth/login">로그인</Link>}
      <button ref={menuButtonRef} className="site-menu-toggle" type="button" aria-label={menuOpen ? '메뉴 닫기' : '메뉴 열기'} aria-expanded={menuOpen} aria-controls="site-navigation" onClick={() => { setAccountOpen(false); setMenuOpen(value => !value) }}><span /><span /><span /></button>
    </div>
  </div></header>
}
