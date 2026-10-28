'use client'
import Link from 'next/link'
import { El_Messiri } from 'next/font/google'
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { ProductCard, formatPrice, hue, useStore } from '@/components/store-layout'
import { ArrowLeft, BadgePercent, Copy, Heart, MessageCircle, Minus, Plus, Send, Share2, Star } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import { StickyPriceBar } from '@/components/sticky-price-bar'
import { ReviewsSection } from '@/components/reviews-section'
import { fetchStoreProductById, fetchStoreProducts } from '@/lib/supabase'
import { offerBadgeText, offerPrice } from '@/lib/product-offers'
import { OfferCountdown } from '@/components/offer-countdown'
import type { StoreProduct } from '@/context/store-context'

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

const fallbackProduct: StoreProduct = {
  id: 'fallback',
  name: 'جاري تحميل المنتج...',
  category: '',
  stock: 0,
  price: 0,
  rating: 0,
  reviews: 0,
  image: '',
  description: '',
}

function ProductDetailSkeleton() {
  return (
    <main className="overflow-x-clip mx-auto max-w-7xl px-4 pt-10 sm:pt-6 pb-36 lg:px-8 lg:pb-10">
      <Link href="/products" className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="size-4" /> العودة للمنتجات
      </Link>
      <div className="grid gap-10 lg:grid-cols-2">
        <div style={hue(1)} className="relative overflow-hidden rounded-t-full rounded-b-[2rem] bg-[var(--soft)] p-3 ring-1 ring-black/5 sm:p-5">
          <Skeleton className="aspect-[4/5] w-full rounded-t-full rounded-b-3xl" />
        </div>
        <div className="flex flex-col justify-center gap-5">
          <Skeleton className="h-3 w-20 rounded" />
          <Skeleton className="h-4 w-40 rounded" />
          <Skeleton className="h-11 w-full rounded-2xl" />
          <Skeleton className="h-10 w-3/4 rounded" />
          <Skeleton className="h-4 w-1/3 rounded" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-9 w-32 rounded" />
          <Skeleton className="h-14 w-full rounded-2xl" />
        </div>
      </div>
    </main>
  )
}

export default function ProductDetail() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [product, setProduct] = useState<StoreProduct>(fallbackProduct)
  const [related, setRelated] = useState<StoreProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [quantity, setQuantity] = useState(1)
  const [adding, setAdding] = useState(false)
  const { addToCart, isAuthenticated, isWishlisted, toggleWishlist } = useStore()
  const [currentUrl, setCurrentUrl] = useState('')

  useEffect(() => { setCurrentUrl(window.location.href) }, [id])

  useEffect(() => {
    const load = async () => {
      try {
        const [prodRes, listRes] = await Promise.all([
          fetchStoreProductById(String(id)),
          fetchStoreProducts(),
        ])
        if (prodRes.success && prodRes.data) {
          setProduct(prodRes.data as StoreProduct)
        }
        if (listRes.success && Array.isArray(listRes.data)) {
          const all = listRes.data as StoreProduct[]
          setRelated(all.filter((p: StoreProduct) => String(p.id) !== String(id)).slice(0, 4))
        }
      } catch (err) {
        console.error('Product load error:', err)
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [id])

  const notifyWhenAvailable = () => {
    const email = window.prompt('أدخل بريدك الإلكتروني')
    if (!email) return
    const phone = window.prompt('رقم الهاتف (اختياري)') || ''
    const alerts = JSON.parse(window.localStorage.getItem('product-stock-alerts') || '[]')
    window.localStorage.setItem('product-stock-alerts', JSON.stringify([...alerts, { productId: product.id, email, phone }]))
    toast.success('سنخبرك بمجرد توفر المنتج ✓')
  }

  const handleWishlist = () => {
    const was = isWishlisted(product.id)
    toggleWishlist(product)
    toast.success(was ? 'تم الحذف' : 'تمت الإضافة ✓')
  }

  const copyProductLink = async () => {
    await navigator.clipboard.writeText(currentUrl || window.location.href)
    toast.success('تم النسخ ✓')
  }

  const shareLinks = {
    whatsapp: `whatsapp://send?text=${encodeURIComponent(`تحقق من هذا المنتج: ${product.name} ${currentUrl}`)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(currentUrl)}`,
    twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(product.name)}&url=${encodeURIComponent(currentUrl)}`,
  }
  if (loading) {
    return <ProductDetailSkeleton />
  }

  // العرض يظهر مباشرة على المنتج مع الوقت المتبقي
  const offer = product.offer ?? null
  const finalPrice = offerPrice(product.price, offer)
  const hasOfferDiscount = Boolean(offer && offer.type === 'percent' && finalPrice < product.price)

  return (
    <main className="overflow-x-clip mx-auto max-w-7xl px-4 pt-10 sm:pt-6 pb-36 lg:px-8 lg:pb-10">
      <Link href="/products" className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="size-4" /> العودة للمنتجات
      </Link>
      <div className="grid gap-10 lg:grid-cols-2">
        <div style={hue(1)} className="relative overflow-hidden rounded-t-full rounded-b-[2rem] bg-[var(--soft)] p-3 ring-1 ring-black/5 sm:p-5">
          {product.image ? (
            <img src={product.image} alt={product.name} className="aspect-[4/5] w-full rounded-t-full rounded-b-3xl object-cover" />
          ) : (
            <span aria-hidden className={`${D} grid aspect-[4/5] w-full place-items-center rounded-t-full rounded-b-3xl text-9xl font-bold text-[var(--deep)] opacity-40`}>
              {product.name.trim().charAt(0)}
            </span>
          )}
        </div>
        <div className="flex flex-col justify-center">
          <div className="mb-3">
            <span style={hue(0)} className="inline-flex items-center gap-2 rounded-full bg-[var(--soft)] px-3 py-1 text-xs font-semibold text-[var(--deep)]">
              <span aria-hidden className="size-2 rounded-full bg-[var(--deep)]" />{product.category}
            </span>
          </div>
          {offer && (
            <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-primary/10 px-4 py-3 text-sm font-bold text-primary ring-1 ring-primary/15">
              <span className="inline-flex items-center gap-2">
                <BadgePercent className="size-4" aria-hidden />
                {offerBadgeText(offer)}
              </span>
              {offer.expiresAt && (
                <span className="inline-flex items-center gap-1.5 font-semibold text-muted-foreground">
                  متاح لمدة
                  <OfferCountdown expiresAt={offer.expiresAt} className="font-bold text-primary" />
                </span>
              )}
            </div>
          )}
          <section aria-labelledby="share-product-heading" className="mb-6">
            <h2 id="share-product-heading" className="mb-3 text-sm font-semibold text-muted-foreground">شارك هذا المنتج</h2>
            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap" dir="rtl">
              <a href={shareLinks.whatsapp} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#25D366] px-4 text-sm font-semibold text-white transition hover:brightness-110" aria-label="شارك على WhatsApp">
                <MessageCircle className="size-5" />شارك على WhatsApp
              </a>
              <a href={shareLinks.facebook} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#1877F2] px-4 text-sm font-semibold text-white transition hover:brightness-110" aria-label="شارك على Facebook">
                <Share2 className="size-5" />شارك على Facebook
              </a>
              <a href={shareLinks.twitter} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-black px-4 text-sm font-semibold text-white transition hover:bg-zinc-800" aria-label="شارك على X">
                <Send className="size-5" />شارك على X
              </a>
              <button type="button" onClick={copyProductLink} className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#6B7280] px-4 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring" aria-label="نسخ الرابط">
                <Copy className="size-5" />نسخ الرابط
              </button>
            </div>
          </section>
          {product.stock === 0 && (
            <Card className="mb-4 rounded-2xl border-destructive/30 bg-destructive/5 p-4 text-sm font-semibold text-destructive shadow-none">❌ المنتج غير متوفر حالياً</Card>
          )}
          <div className="flex items-start justify-between gap-4">
            <h1 className={`${D} text-balance text-3xl font-bold leading-relaxed md:text-4xl`}>{product.name}</h1>
            <button
              type="button"
              onClick={handleWishlist}
              className="grid size-12 shrink-0 place-items-center rounded-full border border-border bg-background shadow-sm transition hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={isWishlisted(product.id) ? 'إزالة من الأفضليات' : 'إضافة إلى الأفضليات'}
            >
              <Heart className={`size-6 ${isWishlisted(product.id) ? 'fill-[#FF0000] text-[#FF0000]' : 'text-[#D1D5DB]'}`} />
            </button>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <span className="flex items-center gap-1 text-sm">
              <Star className="size-4 fill-amber-400 text-amber-400" />
              {product.rating}
            </span>
            <span className="text-sm text-muted-foreground">({product.reviews} مراجعة)</span>
          </div>
          <p className="mt-7 max-w-xl leading-8 text-muted-foreground">{product.description}</p>
          <div className="mt-8 flex flex-wrap items-end gap-3">
            <span className={`${D} text-3xl font-bold text-[var(--deep)]`} style={hue(0)}>
              <span data-product-price-anchor>{formatPrice(finalPrice)}</span>
            </span>
            {(hasOfferDiscount || product.oldPrice) && (
              <del className="text-sm text-muted-foreground">
                {formatPrice(hasOfferDiscount ? product.price : (product.oldPrice as number))}
              </del>
            )}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-full border border-border bg-card p-1">
              <Button variant="ghost" size="icon" aria-label="إنقاص الكمية" onClick={() => setQuantity(Math.max(1, quantity - 1))} className="rounded-full">
                <Minus className="size-4" />
              </Button>
              <span className="w-10 text-center font-semibold">{quantity}</span>
              <Button variant="ghost" size="icon" aria-label="زيادة الكمية" onClick={() => setQuantity(quantity + 1)} className="rounded-full">
                <Plus className="size-4" />
              </Button>
            </div>
            <Button
              size="lg"
              disabled={adding || product.stock === 0}
              onClick={async () => {
                if (product.stock === 0) return
                if (!isAuthenticated) {
                  router.push(`/login?next=/products/${product.id}`)
                  return
                }
                setAdding(true)
                try {
                  await addToCart(product, quantity)
                } finally {
                  setAdding(false)
                }
              }}
              className="h-14 flex-1 rounded-full text-base shadow-md shadow-black/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {adding ? 'جارٍ الإضافة...' : 'أضف إلى السلة'}
            </Button>
            {product.stock === 0 && (
              <Button variant="outline" size="lg" onClick={notifyWhenAvailable} className="h-14 rounded-full">
                أبلغني عند التوفر
              </Button>
            )}
          </div>
        </div>
      </div>

      <section className="mt-20">
        <h2 className={`${D} mb-6 text-2xl font-bold`}>قد يعجبك أيضاً</h2>
        <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-5 md:grid-cols-[repeat(4,minmax(0,1fr))]">
          {related.map((p: StoreProduct) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      <ReviewsSection product={product} />

      <StickyPriceBar
        product={product}
        onAdd={async () => { await addToCart(product, quantity) }}
      />
    </main>
  )
}
