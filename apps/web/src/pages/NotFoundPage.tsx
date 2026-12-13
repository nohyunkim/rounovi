import { useEffect } from 'react'
import { Link } from 'react-router'

export function NotFoundPage() {
  useEffect(() => {
    const previousTitle = document.title
    document.title = '페이지를 찾을 수 없습니다 | ROUNOVI'
    return () => { document.title = previousTitle }
  }, [])
  return <main className="not-found-page"><p>404</p><h1>페이지를 찾을 수 없습니다</h1><p>주소를 다시 확인하거나 여행지 탐색에서 원하는 장소를 찾아보세요.</p><div><Link className="ui-button ui-button-primary" to="/explore">여행지 탐색</Link><Link className="ui-button ui-button-secondary" to="/">홈으로</Link></div></main>
}
