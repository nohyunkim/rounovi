import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AuthProvider } from './AuthContext'
import { AuthPage } from './AuthPages'

vi.mock('../lib/supabase', () => ({
  supabase: null,
  safeReturnTo: (value: string | null | undefined) => value || '/explore',
}))

function renderAuthPage(signup = false) {
  return renderToStaticMarkup(<MemoryRouter><AuthProvider><AuthPage signup={signup} /></AuthProvider></MemoryRouter>)
}

describe('Google auth entry screens', () => {
  it('renders login and keeps OAuth disabled until public Supabase settings exist', () => {
    const html = renderAuthPage()
    expect(html).toContain('다시 만나 반가워요')
    expect(html).toContain('Google로 계속하기')
    expect(html).toContain('disabled=""')
  })

  it('provides a signup entry without email or password fields', () => {
    const html = renderAuthPage(true)
    expect(html).toContain('ROUNOVI 시작하기')
    expect(html).not.toContain('type="password"')
    expect(html).not.toContain('type="email"')
  })
})
