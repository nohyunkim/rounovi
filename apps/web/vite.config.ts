import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

export default defineConfig(({ mode }) => {
  if (process.env.CF_PAGES === '1') {
    const env = loadEnv(mode, process.cwd(), 'VITE_')
    for (const name of ['VITE_API_BASE_URL', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY']) {
      if (!env[name]?.trim()) throw new Error(`Cloudflare Pages build requires ${name}`)
    }
    for (const name of ['VITE_API_BASE_URL', 'VITE_SUPABASE_URL']) {
      let url: URL
      try { url = new URL(env[name]) }
      catch { throw new Error(`${name} must be a valid HTTPS origin`) }
      if (url.protocol !== 'https:' || !url.hostname || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
        throw new Error(`${name} must be a valid HTTPS origin`)
      }
    }
    if (!new URL(env.VITE_SUPABASE_URL).hostname.endsWith('.supabase.co')) {
      throw new Error('VITE_SUPABASE_URL must point to a Supabase project')
    }
  }
  return {
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
  },
  test: {
    environment: 'node',
  },
  }
})
