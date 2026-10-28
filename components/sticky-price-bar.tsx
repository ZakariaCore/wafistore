'use client'

import { useEffect, useState } from 'react'
import { ShoppingCart, Star } from 'lucide-react'
import type { StoreProduct } from '@/context/store-context'
import { formatPrice } from '@/components/store-layout'
import { offerPrice } from '@/lib/product-offers'

type StickyPriceBarProps = {
  product: StoreProduct
  onAdd: () => void
}

export function StickyPriceBar({ product, onAdd }: StickyPriceBarProps) {
  const [visible, setVisible] = useState(false)
  const [priceVisible, setPriceVisible] = useState(true)

  useEffect(() => {
    const priceAnchor = document.querySelector('[data-product-price-anchor]')
    const observer = priceAnchor ? new IntersectionObserver(([entry]) => setPriceVisible(entry.isIntersecting), { threshold: 0.1 }) : null
    observer?.observe(priceAnchor as Element)

    let previousY = window.scrollY
    const handleScroll = () => {
      const currentY = window.scrollY
      setVisible(currentY > 300 && currentY > previousY)
      previousY = currentY
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      observer?.disconnect()
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  const isShown = visible && !priceVisible && product.stock > 0

  // السعر النهائي بعد عرض المنتج إن وُجد
  const finalPrice = offerPrice(product.price, product.offer)
  const hasOfferDiscount = Boolean(product.offer && product.offer.type === 'percent' && finalPrice < product.price)

  return (
    <aside aria-label="شراء سريع" className={`fixed inset-x-0 bottom-[68px] z-40 border-t border-border bg-white/95 p-3 shadow-[0_-8px_24px_rgba(15,23,42,0.12)] backdrop-blur-xl transition-transform duration-300 dark:bg-slate-950/95 md:hidden ${isShown ? 'translate-y-0' : 'translate-y-[calc(100%+80px)]'}`}>
      <div className="mx-auto flex max-w-lg items-center gap-3">
        <div className="min-w-0 shrink-0">
          <p className="flex items-baseline gap-2 text-2xl font-bold leading-none text-[#FF7A00]">
            {formatPrice(finalPrice)}
            {hasOfferDiscount && <del className="text-xs font-normal text-muted-foreground">{formatPrice(product.price)}</del>}
          </p>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Star className="size-3.5 fill-yellow-400 text-yellow-400" /> {product.rating}</p>
        </div>
        <button type="button" onClick={onAdd} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#FF7A00] px-4 text-sm font-bold text-white shadow-lg shadow-orange-500/20 transition hover:bg-[#e96d00] active:scale-[0.98]"><ShoppingCart className="size-5" />أضف إلى السلة</button>
      </div>
    </aside>
  )
}

export default StickyPriceBar
