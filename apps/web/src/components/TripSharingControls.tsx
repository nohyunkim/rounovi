import { useCallback, useEffect, useRef, useState } from 'react'
import { createShare, forgetShareToken, getShareStatus, regenerateShare, rememberShareToken, revokeShare, savedShareToken, type Trip } from '../lib/trips'

export function TripSharingControls({ trip, accessToken, compact = false }: { trip: Trip; accessToken: string; compact?: boolean }) {
  const [active, setActive] = useState(trip.shared)
  const [shareToken, setShareToken] = useState<string | null>(() => savedShareToken(trip.id))
  const [busy, setBusy] = useState(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const [message, setMessage] = useState('')
  const busyRef = useRef(false)
  useEffect(() => { setActive(trip.shared) }, [trip.shared])
  const refresh = useCallback(async () => {
    try {
      const status = await getShareStatus(trip.id, accessToken)
      setActive(status.active)
      if (!status.active) { setShareToken(null); forgetShareToken(trip.id) }
    } catch { setMessage('공유 상태를 불러오지 못했습니다.') }
  }, [trip.id, accessToken])
  // The trip response already includes the current share state. A status request
  // per card would repeat it for every trip in the list.
  const url = active && shareToken ? `${window.location.origin}/share/${shareToken}` : ''
  async function perform(action: 'create' | 'revoke' | 'regenerate') {
    if (busyRef.current) return
    busyRef.current = true; setBusy(true); setMessage('')
    try {
      if (action === 'revoke') {
        await revokeShare(trip.id, accessToken)
        setActive(false); setShareToken(null); forgetShareToken(trip.id)
        setMessage('공유를 중지했습니다. 이전 링크는 더 이상 열리지 않습니다.')
      } else {
        const result = action === 'create' ? await createShare(trip.id, accessToken) : await regenerateShare(trip.id, accessToken)
        setActive(true); setShareToken(result.token); rememberShareToken(trip.id, result.token)
        setMessage(action === 'create' ? '공유 링크를 만들었습니다.' : '새 링크를 만들었습니다. 이전 링크는 무효화되었습니다.')
      }
    } catch (cause) { setMessage(cause instanceof Error && cause.name === 'TimeoutError' ? '공유 변경 결과를 확인하지 못했습니다. 재시도 전에 공유 상태와 기존 링크를 확인해 주세요.' : '공유 설정을 변경하지 못했습니다. 상태를 다시 확인해 주세요.'); void refresh() }
    finally { busyRef.current = false; setBusy(false) }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(url); setMessage('링크를 복사했습니다.') }
    catch { setMessage('복사하지 못했습니다. 링크를 선택해 직접 복사해 주세요.') }
  }
  async function pdf() {
    if (pdfBusy) return
    setPdfBusy(true); setMessage('')
    try {
      const { createTripPdf, downloadTripPdf } = await import('../lib/tripPdf')
      const data = { title: trip.title, start_date: trip.start_date, end_date: trip.end_date,
        items: trip.items.map(item => ({ ...item, image_url: null, image_credit: null })) }
      downloadTripPdf(await createTripPdf(data), trip.title)
      setMessage('PDF 파일을 다운로드했습니다.')
    } catch { setMessage('PDF를 만들지 못했습니다. 다시 시도해 주세요.') }
    finally { setPdfBusy(false) }
  }
  return <div className={`trip-sharing ${compact ? 'compact' : ''}`}>
    <div className="trip-sharing-actions"><span className={`trip-share-status ${active ? 'is-active' : ''}`}>{active ? '공유 중' : '비공개'}</span>
      {!active && <button type="button" className="trip-primary" disabled={busy} onClick={() => void perform('create')}>공유 링크 만들기</button>}
      {active && !compact && <><button type="button" className="trip-secondary" disabled={busy} onClick={() => void perform('revoke')}>공유 중지</button><button type="button" className="trip-secondary" disabled={busy} onClick={() => void perform('regenerate')}>링크 재발급</button></>}
      <button type="button" className="trip-secondary" disabled={pdfBusy} onClick={() => void pdf()}>{pdfBusy ? 'PDF 생성 중…' : 'PDF 다운로드'}</button>
    </div>
    {active && compact && <details className="trip-share-manage"><summary>공유 관리</summary><div><button type="button" className="trip-secondary" disabled={busy} onClick={() => void perform('revoke')}>공유 중지</button><button type="button" className="trip-secondary" disabled={busy} onClick={() => void perform('regenerate')}>링크 재발급</button></div></details>}
    {url && <div className="trip-share-link"><label>읽기 전용 링크<input readOnly value={url} onFocus={event => event.currentTarget.select()} /></label><button type="button" className="trip-secondary" onClick={() => void copy()}>복사</button><a className="trip-secondary" href={url} target="_blank" rel="noopener noreferrer">열기</a></div>}
    {active && !url && <p className="trip-sharing-hint" role="status">공유는 활성 상태지만 이 브라우저에는 링크가 저장되어 있지 않습니다. 기존 링크는 복구할 수 없습니다. 링크 재발급 시 이전 링크가 즉시 무효화됩니다.</p>}
    {active && url && <p className="trip-sharing-hint">다른 기기에서 링크를 재발급했다면 이 링크는 더 이상 열리지 않을 수 있습니다. 공유 중지나 재발급 시 이전 링크가 즉시 무효화됩니다.</p>}
    {pdfBusy && <p className="trip-sharing-hint" role="status">PDF를 준비하고 있습니다. 처음에는 파일을 불러오는 데 시간이 걸릴 수 있습니다.</p>}
    {message && <p className="trip-feedback" role="status">{message}</p>}
  </div>
}
