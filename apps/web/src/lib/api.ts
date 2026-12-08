export interface HealthResponse {
  status: 'ok'
  service: string
}

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/$/, '')

export function buildApiUrl(path: `/${string}`, baseUrl = API_BASE_URL): string {
  return `${baseUrl.replace(/\/$/, '')}${path}`
}

export async function checkApiHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const response = await fetch(buildApiUrl('/api/v1/health'), { signal })
  if (!response.ok) {
    throw new Error(`API 응답 오류 (${response.status})`)
  }
  const data: unknown = await response.json()
  if (
    typeof data !== 'object' ||
    data === null ||
    !('status' in data) ||
    data.status !== 'ok' ||
    !('service' in data) ||
    typeof data.service !== 'string'
  ) {
    throw new Error('예상하지 못한 API 응답')
  }
  return { status: 'ok', service: data.service }
}
