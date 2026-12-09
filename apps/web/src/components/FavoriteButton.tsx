import type { Place } from '../lib/api'
import { useFavorites } from '../auth/FavoritesContext'

export function FavoriteButton({ place, className = '' }: { place: Place; className?: string }) {
  const { isFavorite, toggle, error } = useFavorites()
  const active = isFavorite(place)
  return <>
    <button
      className={`favorite-button ${active ? 'is-favorite' : ''} ${className}`.trim()}
      type="button"
      aria-label={active ? `${place.name} 즐겨찾기 해제` : `${place.name} 즐겨찾기 저장`}
      aria-pressed={active}
      onClick={() => void toggle(place).catch(() => {})}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.8 8.7c0 4.4-8.8 10-8.8 10s-8.8-5.6-8.8-10a4.8 4.8 0 0 1 8.8-2.6 4.8 4.8 0 0 1 8.8 2.6Z" />
      </svg>
    </button>
    {error && <span className="sr-only" role="status">{error}</span>}
  </>
}
