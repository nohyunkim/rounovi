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
    <section className="auth-panel" aria-labelledby="auth-title">
      <Link className="site-logo auth-logo" to="/">rounovi<span>.</span></Link>
      <h1 id="auth-title">{signup ? 'ROUNOVI 시작하기' : '다시 만나 반가워요'}</h1>
      <p>Google 계정으로 로그인하고 여행지를 저장해 보세요.</p>
      {!configured && <p className="auth-notice" role="status">로그인 설정이 아직 완료되지 않았습니다.</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="google-auth-button" type="button" onClick={() => void signInWithGoogle()} disabled={!configured || busy}>
        <span aria-hidden="true">G</span>{busy ? 'Google로 이동 중…' : 'Google로 계속하기'}
      </button>
      <p className="auth-terms">계속하면 ROUNOVI 이용약관 및 개인정보 처리방침에 동의한 것으로 간주됩니다.</p>
      <Link className="auth-back-link" to="/explore">여행지 둘러보기</Link>
    </section>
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

  return <main className="auth-page"><section className="auth-panel" aria-live="polite">
    <h1>로그인 처리</h1><p>{message}</p>
    {message !== 'Google 로그인을 확인하고 있습니다.' && <Link className="auth-back-link" to="/auth/login">로그인으로 돌아가기</Link>}
  </section></main>
}
