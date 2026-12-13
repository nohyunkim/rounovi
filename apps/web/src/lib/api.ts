export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/$/, '')

export function buildApiUrl(path: `/${string}`, baseUrl = API_BASE_URL): string {
  return `${baseUrl.replace(/\/$/, '')}${path}`
}

export interface Region {
  slug: string
  name: string
  legal_region_code: string
  signgu_code: string | null
  introduction: string
}

export interface TourismImage {
  url: string
  license_type: string
  credit: string
}

export interface Place {
  content_id: string
  name: string
  category: string
  category_name: string | null
  address: string | null
  latitude: number | null
  longitude: number | null
  description: string | null
  image: TourismImage | null
  source: string
  content_type_id: string | null
  usage: Record<string, string> | null
  db_id: string | null
}

export interface PlacePage {
  items: Place[]
  total: number
  page: number
  page_size: number
}

export interface TourismEvent extends Omit<Place, 'description' | 'usage' | 'db_id'> {
  start_date: string
  end_date: string
  status: 'ongoing' | 'upcoming'
}

export interface EventPage {
  items: TourismEvent[]
  total: number
  page: number
  page_size: number
}

export class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(status === 429 ? '요청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.' : '관광 정보를 불러오지 못했습니다. 다시 시도해 주세요.')
  }
}

export function requestFailureMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return '로그인 세션이 만료되었습니다. 다시 로그인해 주세요.'
    if (error.status === 429) return '요청 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.'
    if (error.status >= 500) return '서버나 관광정보 서비스가 일시적으로 응답하지 않습니다. 잠시 후 다시 시도해 주세요.'
  }
  if (error instanceof Error && error.name === 'TimeoutError') return '응답 시간이 초과되었습니다. 서버가 깨어나는 중일 수 있습니다. 다시 시도해 주세요.'
  if (error instanceof TypeError) return '네트워크 연결을 확인한 뒤 다시 시도해 주세요.'
  return fallback
}

export function fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 45_000): Promise<Response> {
  const timeout = AbortSignal.timeout(timeoutMs)
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout
  return fetch(url, { ...options, signal })
}

async function getJson<T>(path: `/${string}`, signal?: AbortSignal, accessToken?: string): Promise<T> {
  const response = await fetchWithTimeout(buildApiUrl(path), {
    signal,
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
  })
  if (!response.ok) {
    let code = 'upstream'
    try {
      const data = await response.json()
      if (typeof data.code === 'string') code = data.code
    } catch { /* Keep a generic error. */ }
    throw new ApiError(response.status, code)
  }
  return response.json() as Promise<T>
}

export interface PlaceFilters {
  keyword?: string
  region?: string
  category?: string
  page?: number
  page_size?: number
  sort?: 'title' | 'updated' | 'created'
}

export function buildPlacesPath(filters: PlaceFilters): `/api/v1/places${string}` {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value))
  })
  const query = params.toString()
  return `/api/v1/places${query ? `?${query}` : ''}`
}

export const listPlaces = (filters: PlaceFilters, signal?: AbortSignal) => getJson<PlacePage>(buildPlacesPath(filters), signal)
export const getPlace = (id: string, signal?: AbortSignal) => getJson<Place>(`/api/v1/places/${encodeURIComponent(id)}`, signal)
export const getPlaceImages = (id: string, signal?: AbortSignal) => getJson<TourismImage[]>(`/api/v1/places/${encodeURIComponent(id)}/images`, signal)
export const listRegions = (signal?: AbortSignal) => getJson<Region[]>('/api/v1/regions', signal)
export const listCategories = (signal?: AbortSignal) => getJson<{ code: string; name: string }[]>('/api/v1/categories', signal)
export const getRegion = (slug: string, signal?: AbortSignal) => getJson<Region>(`/api/v1/regions/${encodeURIComponent(slug)}`, signal)
export const listEvents = (region?: string, signal?: AbortSignal, pageSize = 12) => {
  const params = new URLSearchParams({ page_size: String(pageSize) })
  if (region) params.set('region', region)
  return getJson<EventPage>(`/api/v1/events?${params}`, signal)
}

export interface Favorite {
  place_id: string
  external_content_id: string
  name: string
  category: string
  address: string | null
  created_at: string
}

export const listFavorites = (accessToken: string) =>
  getJson<Favorite[]>('/api/v1/me/favorites', undefined, accessToken)

async function favoriteRequest<T>(placeId: string, accessToken: string, method: 'PUT' | 'DELETE'): Promise<T> {
  const response = await fetch(buildApiUrl(`/api/v1/me/favorites/${encodeURIComponent(placeId)}`), {
    method,
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!response.ok) throw new ApiError(response.status, 'favorite')
  return (response.status === 204 ? undefined : await response.json()) as T
}

export const putFavorite = (placeId: string, accessToken: string) => favoriteRequest<Favorite>(placeId, accessToken, 'PUT')
export const deleteFavorite = (placeId: string, accessToken: string) => favoriteRequest<void>(placeId, accessToken, 'DELETE')
