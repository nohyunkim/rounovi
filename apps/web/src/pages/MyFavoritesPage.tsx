import { Link } from 'react-router'
import { useFavorites } from '../auth/FavoritesContext'
import { useAuth } from '../auth/AuthContext'
import type { Place } from '../lib/api'

export function MyFavoritesPage() {
  const { favorites, loading, error, toggle, refresh } = useFavorites()
  const { session } = useAuth()

  function remove(placeId: string, externalId: string, name: string, category: string, address: string | null) {
    if (!session) return
    const place: Place = {
      db_id: placeId, content_id: externalId, name, category, category_name: null,
      address, latitude: null, longitude: null, description: null, image: null,
      source: 'TourAPI', content_type_id: null, usage: null,
    }
    void toggle(place).catch(() => {})
  }

  return <main className="catalog-page">
    <header className="catalog-heading"><h1>내 여행</h1><p>저장한 여행지를 모아볼 수 있습니다.</p></header>
    <section aria-labelledby="favorites-title">
      <div className="section-heading"><div><h2 id="favorites-title">즐겨찾기</h2><p>나중에 다시 보고 싶은 장소</p></div><Link className="section-more" to="/explore">여행지 탐색</Link></div>
      {loading && <p className="data-message" role="status">즐겨찾기를 불러오고 있습니다.</p>}
      {error && <div className="data-message" role="alert">{error} <button type="button" onClick={() => void refresh()}>다시 시도</button></div>}
      {!loading && !error && favorites.length === 0 && <p className="data-message">저장한 여행지가 없습니다. 마음에 드는 장소를 저장해 보세요.</p>}
      {favorites.length > 0 && <div className="favorite-list">{favorites.map((favorite) => <article className="favorite-row" key={favorite.place_id}>
        <div><h3><Link to={`/places/${favorite.external_content_id}`}>{favorite.name}</Link></h3><p>{favorite.category}{favorite.address ? ` · ${favorite.address}` : ''}</p></div>
        <button className="favorite-remove" type="button" onClick={() => remove(favorite.place_id, favorite.external_content_id, favorite.name, favorite.category, favorite.address)}>저장 취소</button>
      </article>)}</div>}
    </section>
  </main>
}
