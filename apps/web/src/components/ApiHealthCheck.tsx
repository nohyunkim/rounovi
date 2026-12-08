import { useState } from 'react'
import { checkApiHealth } from '../lib/api'

type CheckState = 'idle' | 'loading' | 'success' | 'error'

export function ApiHealthCheck() {
  const [state, setState] = useState<CheckState>('idle')
  const [message, setMessage] = useState('')

  async function runCheck() {
    setState('loading')
    setMessage('API 연결을 확인하는 중입니다.')
    try {
      const data = await checkApiHealth()
      setState('success')
      setMessage(`연결 성공: ${data.service} · API 프로세스 응답 확인`)
    } catch (error) {
      setState('error')
      setMessage(
        error instanceof Error ? `연결 실패: ${error.message}` : '연결에 실패했습니다.',
      )
    }
  }

  return (
    <section className="mt-8 border border-slate-200 p-5" aria-labelledby="api-check-title">
      <h2 id="api-check-title" className="font-semibold">백엔드 연결 확인</h2>
      <p className="mt-1 text-sm text-slate-600">
        백엔드 서버가 실행 중인지 직접 확인합니다. 데이터베이스나 관광정보 연동 여부는 검사하지 않습니다.
      </p>
      <button
        type="button"
        className="mt-4 bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        onClick={() => void runCheck()}
        disabled={state === 'loading'}
      >
        {state === 'loading' ? '확인 중…' : 'API 연결 확인'}
      </button>
      <p aria-live="polite" className={`mt-3 text-sm ${state === 'error' ? 'text-red-700' : 'text-slate-700'}`}>
        {message}
      </p>
    </section>
  )
}
