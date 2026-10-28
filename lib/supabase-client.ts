import { createClient } from '@supabase/supabase-js'
import { apiConfig } from '@/lib/api-config'

const { url, anonKey } = apiConfig.supabase

export const supabaseClient = createClient(url, anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})
