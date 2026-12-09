import { describe, expect, it } from 'vitest'
import { isSupabaseProjectUrl, isSupabasePublishableKey, safeReturnTo } from './supabase'

describe('safeReturnTo', () => {
  it('allows internal paths with query and hash', () => {
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { origin: 'https://rounovi.test' } } })
    expect(safeReturnTo('/places/123?q=jeju#details')).toBe('/places/123?q=jeju#details')
  })

  it.each(['https://attacker.test', '//attacker.test/path', '/\\attacker.test', '/auth/callback'])('rejects unsafe return path %s', (path) => {
    expect(safeReturnTo(path)).toBe('/explore')
  })
})

describe('Supabase browser configuration validation', () => {
  it('accepts only hosted project URLs and public key formats', () => {
    const anonPayload = btoa(JSON.stringify({ role: 'anon' })).replace(/=/g, '')
    expect(isSupabaseProjectUrl('https://project.supabase.co')).toBe(true)
    expect(isSupabaseProjectUrl('https://accounts.google.com')).toBe(false)
    expect(isSupabasePublishableKey(`sb_publishable_${'a'.repeat(32)}`)).toBe(true)
    expect(isSupabasePublishableKey(`eyJheader.${anonPayload}.signature`)).toBe(true)
    expect(isSupabasePublishableKey('sb_secret_example')).toBe(false)
    expect(isSupabasePublishableKey('not-a-supabase-key')).toBe(false)
  })
})
