import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

export function isSupabaseProjectUrl(value: string | undefined): boolean {
  if (!value) return false
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:'
      && Boolean(parsed.hostname)
      && parsed.hostname.endsWith('.supabase.co')
      && parsed.pathname === '/'
      && !parsed.search
      && !parsed.hash
  } catch {
    return false
  }
}

export function isSupabasePublishableKey(value: string | undefined): boolean {
  if (!value) return false
  if (/^sb_publishable_[A-Za-z0-9_-]{24,}$/.test(value)) return true
  const segments = value.split('.')
  if (segments.length !== 3 || !segments[0].startsWith('eyJ')) return false
  try {
    const payload = segments[1].replace(/-/g, '+').replace(/_/g, '/')
    const claims = JSON.parse(atob(payload)) as { role?: string }
    return claims.role === 'anon'
  } catch {
    return false
  }
}

export const supabase = url && publishableKey && isSupabaseProjectUrl(url) && isSupabasePublishableKey(publishableKey)
  ? createClient(url, publishableKey, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null

export function safeReturnTo(value: string | null | undefined, fallback = '/explore'): string {
  const containsControlCharacter = value ? [...value].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127) : false
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\') || containsControlCharacter) {
    return fallback
  }
  try {
    const parsed = new URL(value, window.location.origin)
    if (parsed.origin !== window.location.origin) return fallback
    if (parsed.pathname === '/auth/callback' || parsed.pathname.startsWith('/auth/callback/')) return fallback
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return fallback
  }
}
