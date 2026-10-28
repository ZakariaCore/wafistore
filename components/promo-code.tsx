'use client'

import { useState } from 'react'
import { Check, Tag, X } from 'lucide-react'
import { formatPrice, useStore } from '@/components/store-layout'

export function PromoCode() {
  const { appliedPromo, applyPromo, removePromo } = useStore()
  const [code, setCode] = useState(appliedPromo?.code ?? '')
  const [message, setMessage] = useState('')
  const [isError, setIsError] = useState(false)
  const [pending, setPending] = useState(false)

  const submit = async (event?: React.FormEvent | React.KeyboardEvent | React.MouseEvent) => {
    event?.preventDefault()
    if (pending) return
    setPending(true)
    try {
      const result = await applyPromo(code.trim().toUpperCase())
      setMessage(result.message)
      setIsError(!result.success)
    } finally {
      setPending(false)
    }
  }

  return <section className="rounded-2xl border border-primary/15 bg-primary/5 p-4" aria-labelledby="promo-heading">
    <h2 id="promo-heading" className="mb-3 flex items-center gap-2 font-semibold"><Tag className="size-4 text-primary" />هل لديك كود ترويجي؟</h2>
    <label htmlFor="promo-code" className="mb-2 block text-sm text-muted-foreground">أدخل الكود الترويجي</label>
    <div className="flex flex-col gap-2 sm:flex-row">
      <input id="promo-code" value={code} onChange={event => setCode(event.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submit(e as any) } }} placeholder="مثال: SAVE10" aria-describedby="promo-message" disabled={pending} className="min-w-0 flex-1 rounded-xl border border-input bg-background px-3 py-2.5 text-sm uppercase outline-none focus:border-primary disabled:opacity-60" />
      <button type="button" onClick={submit} disabled={pending} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60">{pending ? 'جارٍ التحقق...' : 'تطبيق الكود'}</button>
    </div>
    {message && <p id="promo-message" role="status" aria-live="polite" className={`mt-2 flex items-center gap-1 text-sm font-semibold ${isError ? 'text-destructive' : 'text-green-600'}`}>{!isError && <Check className="size-4" />}{message}</p>}
    {appliedPromo && <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-green-50 px-3 py-2 text-xs text-green-700"><span>تم تطبيق الكود {appliedPromo.code} مسبقاً</span><button type="button" onClick={() => { removePromo(); setCode(''); setMessage('تم حذف الكود ✓'); setIsError(false) }} className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600 transition hover:scale-105 hover:bg-red-200" aria-label="حذف الكود الترويجي"><X className="size-4" /></button></div>}
  </section>
}

export function PromoSummary() {
  const { appliedPromo, promoDiscount, promoFreeShipping, offerDiscount } = useStore()
  // الكود فعّال فقط إذا حقّق أثره (شحن مجاني أو خصم)، والعرض فعّال إذا أنتج خصماً
  const hasPromo = Boolean(appliedPromo && (promoFreeShipping || promoDiscount > 0))
  const hasOffer = offerDiscount > 0
  if (!hasPromo && !hasOffer) return null

  const promoLabel = appliedPromo
    ? promoFreeShipping
      ? `الشحن المجاني (${appliedPromo.code})`
      : `الخصم (${appliedPromo.code}${appliedPromo.type === 'percent' ? ` · ${appliedPromo.value}%` : ''})`
    : ''

  return (
    <>
      {hasPromo && (
        <div className="flex justify-between text-green-600">
          <span>{promoLabel}</span>
          <span className="tabular-nums">{promoFreeShipping ? 'مطبّق ✓' : `-${formatPrice(promoDiscount)}`}</span>
        </div>
      )}
      {hasOffer && (
        <div className="flex justify-between text-green-600">
          <span>خصم العروض</span>
          <span className="tabular-nums">-{formatPrice(offerDiscount)}</span>
        </div>
      )}
    </>
  )
}
