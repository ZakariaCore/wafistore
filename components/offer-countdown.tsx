'use client'

import { useEffect, useState } from 'react'
import { Clock3 } from 'lucide-react'
import { offerBadgeText, type StoreOffer } from '@/lib/product-offers'

const pad = (n: number) => String(n).padStart(2, '0')

/* hh:mm:ss عند تجاوز الساعة، وإلا mm:ss — بأرقام غربية */
function countdownText(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

/* عدّاد حيّ يتحدّث كل ثانية، ويختفي عند انتهاء العرض */
export function OfferCountdown({ expiresAt, className = '' }: { expiresAt: string | null; className?: string }) {
  const [, tick] = useState(0)

  useEffect(() => {
    if (!expiresAt) return
    const timer = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [expiresAt])

  if (!expiresAt) return null
  const ms = new Date(expiresAt).getTime() - Date.now()
  if (!Number.isFinite(ms) || ms <= 0) return null

  return (
    <span dir="ltr" className={`tabular-nums ${className}`}>
      {countdownText(ms)}
    </span>
  )
}

/* شارة العرض على المنتج: نص العرض + الوقت المتبقي */
export function OfferBadge({ offer, className = '' }: { offer: StoreOffer; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground ${className}`}>
      <Clock3 className="size-3" aria-hidden />
      <span>{offerBadgeText(offer)}</span>
      {offer.expiresAt && (
        <>
          <span aria-hidden>·</span>
          <OfferCountdown expiresAt={offer.expiresAt} />
        </>
      )}
    </span>
  )
}

export default OfferBadge
