import { apiConfig } from '@/lib/api-config'

/* عرض فعّال على منتج واحد (مبني على صف product_offers) */
export type StoreOffer = {
  productId: string
  type: 'percent' | 'free_shipping'
  value: number
  label: string | null
  expiresAt: string | null
}

/* سعر المنتج بعد خصم العرض المئوي (توصيل مجاني لا يغيّر السعر) */
export function offerPrice(price: number, offer?: StoreOffer | null): number {
  if (!offer || offer.type !== 'percent') return price
  const percent = Math.min(100, Math.max(0, Number(offer.value) || 0))
  return Math.round(price * (100 - percent)) / 100
}

/* نص الشارة: نسبة الخصم أو شحن مجاني */
export function offerBadgeText(offer: StoreOffer): string {
  return offer.type === 'free_shipping' ? 'توصيل مجاني' : `عرض خصم ${offer.value}%`
}

/* هل العرض ما زال سارياً حسب وقت بدايته وانتهائه؟ */
export function isOfferLive(offer: { starts_at?: string | null; expires_at?: string | null }): boolean {
  const now = Date.now()
  if (offer.starts_at && new Date(offer.starts_at).getTime() > now) return false
  if (offer.expires_at && new Date(offer.expires_at).getTime() <= now) return false
  return true
}

/*
  العروض الفعّالة تُقرأ بمفتاح anon (RLS قراءة عامة على product_offers).
  نُعيد قاموساً بمفتاح product_id لأن العرض واحد لكل منتج (unique partial index).
*/
export async function fetchActiveOffers(): Promise<Record<string, StoreOffer>> {
  try {
    const { url, anonKey } = apiConfig.supabase
    const res = await fetch(
      `${url}/rest/v1/product_offers?select=product_id,offer_type,discount_value,label,starts_at,expires_at&is_active=eq.true`,
      { headers: { 'Content-Type': 'application/json', apikey: anonKey }, cache: 'no-store' }
    )
    if (!res.ok) return {}

    const rows = (await res.json()) as Array<{
      product_id: string
      offer_type: string
      discount_value: number
      label: string | null
      starts_at: string | null
      expires_at: string | null
    }>

    if (!Array.isArray(rows)) return {}

    const map: Record<string, StoreOffer> = {}
    for (const row of rows) {
      if (!isOfferLive(row)) continue
      map[String(row.product_id)] = {
        productId: String(row.product_id),
        type: row.offer_type === 'free_shipping' ? 'free_shipping' : 'percent',
        value: Number(row.discount_value) || 0,
        label: row.label ?? null,
        expiresAt: row.expires_at ?? null,
      }
    }
    return map
  } catch (err) {
    console.error('[product-offers] فشل جلب العروض:', err instanceof Error ? err.message : err)
    return {}
  }
}
