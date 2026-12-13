import { ApiError, buildApiUrl, fetchWithTimeout } from './api'

export interface TripItem {
  id: string
  place_id: string | null
  visit_date: string
  sort_order: number
  name: string
  address: string | null
  latitude: number | null
  longitude: number | null
  external_content_id: string | null
  category: string | null
  description: string | null
}
export interface Trip {
  id: string
  title: string
  start_date: string
  end_date: string
  version: number
  shared: boolean
  items: TripItem[]
}
export interface TripInput { title: string; start_date: string; end_date: string }

async function request<T>(path: string, token: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetchWithTimeout(buildApiUrl(`/api/v1/me/trips${path}`), {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) throw new ApiError(response.status, 'trip')
  return response.json() as Promise<T>
}
export const listTrips = (token: string) => request<Trip[]>('', token)
export const getTrip = (id: string, token: string) => request<Trip>(`/${id}`, token)
export const createTrip = (data: TripInput, token: string) => request<Trip>('', token, 'POST', data)
export const updateTrip = (id: string, data: TripInput, token: string) => request<Trip>(`/${id}`, token, 'PATCH', data)
export const addTripItem = (id: string, placeId: string, day: string, token: string) => request<Trip>(`/${id}/items`, token, 'POST', { place_id: placeId, visit_date: day })
export const deleteTripItem = (id: string, itemId: string, token: string) => request<Trip>(`/${id}/items/${itemId}`, token, 'DELETE')
export const orderTripItems = (id: string, day: string, ids: string[], token: string) => request<Trip>(`/${id}/items/order`, token, 'PUT', { visit_date: day, item_ids: ids })

export interface PublicTripItem {
  id: string; visit_date: string; sort_order: number; name: string
  address: string | null; latitude: number | null; longitude: number | null
  category: string | null; description: string | null
  image_url: string | null; image_credit: string | null
}
export interface PublicTrip {
  title: string; start_date: string; end_date: string; items: PublicTripItem[]
}
export const getShareStatus = (id: string, token: string) => request<{ active: boolean }>(`/${id}/share`, token)
export const createShare = (id: string, token: string) => request<{ active: boolean; token: string }>(`/${id}/share`, token, 'POST')
export const revokeShare = (id: string, token: string) => request<{ active: boolean }>(`/${id}/share`, token, 'DELETE')
export const regenerateShare = (id: string, token: string) => request<{ active: boolean; token: string }>(`/${id}/share/regenerate`, token, 'POST')
export async function getPublicTrip(token: string): Promise<PublicTrip> {
  const response = await fetchWithTimeout(buildApiUrl('/api/v1/shared-trips/lookup'), {
    method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }),
  })
  if (!response.ok) throw new ApiError(response.status, 'share')
  return response.json() as Promise<PublicTrip>
}

const storageKey = (id: string) => `rounovi:share:${id}`
export const savedShareToken = (id: string) => { try { return localStorage.getItem(storageKey(id)) } catch { return null } }
export const rememberShareToken = (id: string, token: string) => { try { localStorage.setItem(storageKey(id), token) } catch { /* The current page can still display the link. */ } }
export const forgetShareToken = (id: string) => { try { localStorage.removeItem(storageKey(id)) } catch { /* Storage may be disabled. */ } }
