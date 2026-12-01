import { createClient } from '@supabase/supabase-js'
import type { SupabaseClient } from '@supabase/supabase-js'

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

export const isSupabaseConfigured =
  (url.startsWith('https://') ||
    /^http:\/\/127\.0\.0\.1(:\d+)?$/.test(url) ||
    /^http:\/\/localhost(:\d+)?$/.test(url)) &&
  anonKey.length > 20

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null
