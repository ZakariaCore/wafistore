import { createClient } from '@supabase/supabase-js'
import { createHash } from 'crypto'
import { apiConfig } from '@/lib/api-config'

export async function POST(request: Request) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) {
    return Response.json({ error: 'not_authenticated' }, { status: 401 })
  }

  if (!process.env.CLOUDINARY_API_SECRET || process.env.CLOUDINARY_API_SECRET.trim() === '') {
    return Response.json({ error: 'server_misconfigured' }, { status: 500 })
  }

  const supabase = createClient(apiConfig.supabase.url, apiConfig.supabase.anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token)

  if (error || !user) {
    return Response.json({ error: 'not_authenticated' }, { status: 401 })
  }

  const timestamp = Math.floor(Date.now() / 1000)
  const folder = `receipts/${user.id}`
  const paramsToSign = `folder=${folder}&timestamp=${timestamp}`
  const signature = createHash('sha1')
    .update(paramsToSign + process.env.CLOUDINARY_API_SECRET)
    .digest('hex')

  const apiKey = process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  if (!apiKey || apiKey.trim() === '' || !cloudName || cloudName.trim() === '') {
    return Response.json({ error: 'server_misconfigured' }, { status: 500 })
  }

  return Response.json({
    signature,
    timestamp,
    folder,
    apiKey,
    cloudName,
  })
}
