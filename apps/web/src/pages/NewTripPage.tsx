import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext'
import { createTrip } from '../lib/trips'
import { requestFailureMessage } from '../lib/api'

export function NewTripPage() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy || !session) return
    if (!title.trim() || !start || !end || start > end) { setError('제목과 올바른 여행 날짜를 입력해 주세요.'); return }
    setBusy(true); setError('')
    try {
      const trip = await createTrip({ title: title.trim(), start_date: start, end_date: end }, session.access_token)
      navigate(`/trips/${trip.id}`)
    } catch (cause) { setError(cause instanceof Error && cause.name === 'TimeoutError' ? '저장 결과를 확인하지 못했습니다. 다시 만들기 전에 내 여행 목록에서 생성 여부를 확인해 주세요.' : requestFailureMessage(cause, '여행을 저장하지 못했습니다. 다시 시도해 주세요.')) }
    finally { setBusy(false) }
  }
  return <main className="catalog-page trip-new"><Link className="back-link" to="/my-trips">‹ 내 여행</Link>
    <h1>새 여행 만들기</h1><p>제목과 날짜를 정하면 일정 편집을 시작할 수 있습니다.</p>
    <form onSubmit={submit}><label>여행 제목<input maxLength={200} required value={title} onChange={e => setTitle(e.target.value)} placeholder="예: 제주 여행" /></label>
      <label>시작 날짜<input type="date" required value={start} onChange={e => setStart(e.target.value)} /></label>
      <label>종료 날짜<input type="date" required min={start} value={end} onChange={e => setEnd(e.target.value)} /></label>
      {error && <p role="alert" className="auth-error">{error}</p>}
      <button className="trip-primary" disabled={busy}>{busy ? '저장 중…' : '일정 만들기'}</button>
    </form>
  </main>
}
