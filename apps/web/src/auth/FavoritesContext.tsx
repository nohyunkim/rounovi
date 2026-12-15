import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useAuth } from './AuthContext'
import { deleteFavorite, getPlace, listFavorites, putFavorite, type Favorite, type Place } from '../lib/api'

interface FavoritesValue {
  favorites: Favorite[]
  loading: boolean
  error: string | null
  toggle: (place: Place) => Promise<void>
  refresh: () => Promise<void>
  isFavorite: (place: Place) => boolean
}

const FavoritesContext = createContext<FavoritesValue | null>(null)

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [favorites, setFavorites] = useState<Favorite[]>([])
  const [favoritesToken, setFavoritesToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestVersion = useRef(0)
  const activeToken = useRef<string | null>(session?.access_token ?? null)
  activeToken.current = session?.access_token ?? null

  const refresh = useCallback(async () => {
    const request = ++requestVersion.current
    if (!session) {
      setFavorites([])
      setFavoritesToken(null)
      setLoading(false)
      setError(null)
      return
    }
    setFavorites([])
    setFavoritesToken(session.access_token)
    setLoading(true)
    setError(null)
    try {
      const result = await listFavorites(session.access_token)
      if (request === requestVersion.current && activeToken.current === session.access_token) {
        setFavorites(result)
        setFavoritesToken(session.access_token)
      }
    } catch {
      if (request === requestVersion.current && activeToken.current === session.access_token) {
        setError('즐겨찾기를 불러오지 못했습니다.')
      }
    } finally {
      if (request === requestVersion.current) setLoading(false)
    }
  }, [session])

  useEffect(() => { void refresh() }, [refresh])

  const isFavorite = useCallback((place: Place) => favorites.some((favorite) =>
    (place.db_id && favorite.place_id === place.db_id) || favorite.external_content_id === place.content_id,
  ), [favorites])

  const toggle = useCallback(async (place: Place) => {
    if (!session) {
      const returnTo = `${location.pathname}${location.search}${location.hash}`
      navigate(`/auth/login?returnTo=${encodeURIComponent(returnTo)}`)
      return
    }
    const existing = favorites.find((favorite) =>
      (place.db_id && favorite.place_id === place.db_id) || favorite.external_content_id === place.content_id,
    )
    const previous = favorites
    const localFavorite: Favorite = {
      place_id: place.db_id ?? `pending:${place.content_id}`,
      external_content_id: place.content_id,
      name: place.name,
      category: place.category,
      address: place.address,
      created_at: new Date().toISOString(),
    }
    setError(null)
    setFavorites(existing
      ? favorites.filter((favorite) => favorite !== existing)
      : [localFavorite, ...favorites])
    try {
      if (existing) {
        await deleteFavorite(existing.place_id, session.access_token)
      } else {
        const savedPlace = place.db_id ? place : await getPlace(place.content_id)
        if (!savedPlace.db_id) throw new Error('장소 정보를 저장하지 못했습니다.')
        const saved = await putFavorite(savedPlace.db_id, session.access_token)
        if (activeToken.current !== session.access_token) return
        setFavorites((current) => current.map((favorite) =>
          favorite.external_content_id === saved.external_content_id ? saved : favorite,
        ))
      }
    } catch {
      if (activeToken.current !== session.access_token) return
      setFavorites(previous)
      setError('즐겨찾기를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.')
      throw new Error('Favorite request failed')
    }
  }, [favorites, location.hash, location.pathname, location.search, navigate, session])

  const visibleFavorites = useMemo(
    () => session?.access_token === favoritesToken ? favorites : [],
    [favorites, favoritesToken, session?.access_token],
  )
  const value = useMemo(() => ({ favorites: visibleFavorites, loading, error, toggle, refresh, isFavorite }),
    [error, isFavorite, loading, refresh, toggle, visibleFavorites])
  return <FavoritesContext.Provider value={value}>{children}{error && <span className="sr-only" role="status">{error}</span>}</FavoritesContext.Provider>
}

export function useFavorites() {
  const value = useContext(FavoritesContext)
  if (!value) throw new Error('useFavorites must be used within FavoritesProvider')
  return value
}
