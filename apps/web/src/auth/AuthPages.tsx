import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { safeReturnTo, supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

const exchanges = new Map<string, Promise<void>>()

export function AuthPage({ signup = false }: { signup?: boolean }) {
  const [params] = useSearchParams()
  const { configured, loading, user } = useAuth()
  const returnTo = safeReturnTo(params.get('returnTo'))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (!loading && user) return <Navigate to={returnTo} replace />

  async function signInWithGoogle() {
    if (!supabase) return
    setBusy(true)
    setError('')
    const callback = new URL('/auth/callback', window.location.origin)
    callback.searchParams.set('returnTo', returnTo)
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callback.toString(), queryParams: { prompt: 'select_account' } },
    })
    if (authError) {
      setBusy(false)
      setError('Google 로그인 요청을 시작하지 못했습니다. 설정을 확인한 뒤 다시 시도해 주세요.')
    }
  }

  return <main className="auth-page">
    <div className="auth-layout">
    <section className="auth-panel" aria-labelledby="auth-title">
      <Link className="site-logo auth-logo" to="/">rounovi<span>.</span></Link>
      <p className="auth-eyebrow">여행을 이어가세요</p>
      <h1 id="auth-title">{signup ? 'ROUNOVI 시작하기' : '다시 만나 반가워요'}</h1>
      <p className="auth-intro">Google 계정으로 로그인하고 관심 장소와 여행 일정을 한곳에 보관하세요.</p>
      {!configured && <p className="auth-notice" role="status">로그인 설정이 아직 완료되지 않았습니다.</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="google-auth-button" type="button" onClick={() => void signInWithGoogle()} disabled={!configured || busy}>
        <svg aria-hidden="true" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.25 5.48-4.74 7.18l7.73 6C44.44 38.03 46.98 31.68 46.98 24.55Z"/><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a24 24 0 0 0 0 21.56l7.98-6.19Z"/><path fill="#34A853" d="M24 48c6.48 0 11.92-2.13 15.89-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/></svg>{busy ? 'Google로 이동 중…' : 'Google로 계속하기'}
      </button>
      <p className="auth-help">로그인하면 저장한 장소와 일정을 다시 볼 수 있습니다.</p>
      <Link className="auth-back-link" to="/explore">← 로그인 없이 여행지 둘러보기</Link>
    </section>
    <aside className="auth-visual" aria-label="국내 여행 풍경"><img src="/images/gyeongju-temple.jpg" alt="경주의 사찰 풍경" width="1400" height="933" /><div><strong>여행의 다음 장면을 준비하세요</strong><span>장소를 발견하고, 나만의 일정으로 이어가세요.</span></div></aside>
    </div>
  </main>
}

export function AuthCallbackPage() {
  const [params] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { configured } = useAuth()
  const [message, setMessage] = useState('Google 로그인을 확인하고 있습니다.')

  useEffect(() => {
    const returnTo = safeReturnTo(params.get('returnTo'))
    const code = params.get('code')
    const oauthError = params.get('error')
    let active = true
    async function finish() {
      if (oauthError || params.has('error_description')) {
        setMessage('로그인이 취소되었거나 만료되었습니다. 다시 로그인해 주세요.')
        return
      }
      if (!configured || !supabase) {
        setMessage('인증 설정을 확인할 수 없습니다. 관리자에게 문의해 주세요.')
        return
      }
      try {
        if (code) {
          let exchange = exchanges.get(code)
          if (!exchange) {
            exchange = supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
              if (error) throw error
            })
            exchanges.set(code, exchange)
          }
          await exchange
        } else {
          const { data, error } = await supabase.auth.getSession()
          if (error || !data.session) throw error ?? new Error('Missing session')
        }
        if (active) navigate(returnTo, { replace: true })
      } catch {
        if (active) setMessage('로그인 확인에 실패했거나 인증 코드가 만료되었습니다. 다시 시도해 주세요.')
      }
    }
    void finish()
    return () => { active = false }
  }, [configured, location.key, navigate, params])

  return <main className="auth-page"><section className="auth-panel auth-callback-panel" aria-live="polite">
    <Link className="site-logo auth-logo" to="/">rounovi<span>.</span></Link>
    <h1>로그인 확인</h1><p>{message}</p>
    {message !== 'Google 로그인을 확인하고 있습니다.' && <Link className="auth-back-link" to="/auth/login">다시 로그인하기 →</Link>}
  </section></main>
}
