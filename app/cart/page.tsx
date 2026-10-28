'use client'

import Link from 'next/link'
import { El_Messiri } from 'next/font/google'
import { ShoppingBag, Minus, Plus, Trash2, ShieldCheck, Truck, formatPrice, useStore, hue } from '@/components/store-layout'
import { PromoCode, PromoSummary } from '@/components/promo-code'
import { buttonVariants } from '@/components/ui/button'
import { FREE_SHIPPING_FROM, SHIPPING_FEE, shippingFor } from '@/lib/shipping'

/* ------------------------------- الخطوط ------------------------------- */

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const fmt = (n: number) => n.toLocaleString('ar-SA')

function validImageUrl(raw: unknown): string | null {
  const s = typeof raw === 'string' ? raw.trim() : ''
  return /^(data:image\/|https?:\/\/|\/)/.test(s) ? s : null
}

/* ---------------------------------- الصفحة ---------------------------------- */

export default function CartPage() {
  const { cart, cartTotal, discountedTotal, promoFreeShipping, offerFreeShipping, updateQuantity, removeFromCart } = useStore()

  // الشحن مجاني عند كود شحن مجاني أو عرض توصيل مجاني على منتج بالسلة أو تجاوز حد الشحن
  const shipsFree = promoFreeShipping || offerFreeShipping
  const count = cart.reduce((n: number, item: any) => n + (Number(item.quantity) || 0), 0)
  const freeShipping = shipsFree || discountedTotal >= FREE_SHIPPING_FROM
  const shipping = shipsFree ? 0 : shippingFor(discountedTotal)
  const remaining = freeShipping ? 0 : Math.max(0, FREE_SHIPPING_FROM - discountedTotal)
  const progress = freeShipping ? 100 : Math.min(100, (discountedTotal / FREE_SHIPPING_FROM) * 100)

  return (
    <main className="overflow-x-clip !px-0 !pt-0">
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:pt-6 lg:px-8">
        {/* ============================== الترويسة ============================== */}
        <section
          className="relative overflow-hidden rounded-[2rem] border sm:rounded-[2.75rem]"
          style={{
            backgroundImage:
              'radial-gradient(55% 90% at 10% 0%, var(--mint-soft), transparent 70%), radial-gradient(45% 80% at 90% 10%, var(--coral-soft), transparent 70%), radial-gradient(50% 90% at 70% 100%, var(--lilac-soft), transparent 70%)',
          }}
        >
          <div aria-hidden className="pointer-events-none absolute bottom-0 end-10 hidden items-end gap-3 md:flex">
            {['h-24 w-14', 'h-36 w-14', 'h-28 w-14'].map((size, i) => (
              <span key={i} style={hue([1, 0, 2][i])} className={`${size} rounded-t-full bg-[var(--soft)] ring-1 ring-black/5`} />
            ))}
          </div>
          <div className="relative p-6 sm:p-10 md:p-12">
            <h1 className={`${D} text-4xl font-bold leading-tight sm:text-5xl`}>سلة التسوق</h1>
            <p className="mt-3 text-sm leading-7 text-foreground/70">
              {cart.length === 0 ? 'لم تضف أي منتج بعد.' : `${fmt(count)} منتج في سلتك، راجعها قبل إتمام الطلب.`}
            </p>
          </div>
        </section>

        {cart.length === 0 ? (
          /* ============================== سلة فارغة ============================== */
          <section className="mt-8 rounded-[2rem] border border-dashed px-6 py-16 text-center sm:py-20">
            <div aria-hidden className="mx-auto flex h-24 items-end justify-center gap-2.5">
              {['h-14', 'h-24', 'h-16'].map((h, i) => (
                <span
                  key={i}
                  style={hue([1, 0, 2][i])}
                  className={`${h} w-12 rounded-t-full border-2 border-b-0 border-[var(--deep)]/25 bg-[var(--soft)]`}
                />
              ))}
            </div>
            <h2 className={`${D} mt-8 text-2xl font-bold`}>سلتك فارغة</h2>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-7 text-muted-foreground">
              تصفح المنتجات وأضف ما يعجبك، وسيظهر هنا.
            </p>
            <Link href="/products" className={buttonVariants({ size: 'lg', className: 'mt-7 h-12 rounded-full px-8 shadow-md shadow-black/10' })}>
              تصفح المنتجات
            </Link>
          </section>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
            {/* ============================== المنتجات ============================== */}
            <section aria-label="منتجات السلة" className="flex min-w-0 flex-col gap-4">
              {/* شريط الشحن المجاني */}
              <div style={hue(0)} className="rounded-[1.75rem] bg-[var(--soft)] p-4 text-[var(--deep)] ring-1 ring-black/5 sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white/60 dark:bg-white/10">
                    <Truck className="size-5" aria-hidden />
                  </span>
                  <p className="text-sm font-bold leading-6" aria-live="polite">
                    {freeShipping
                      ? 'شحن طلبك مجاني'
                      : `أضف ${formatPrice(remaining)} لتحصل على شحن مجاني`}
                  </p>
                </div>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={FREE_SHIPPING_FROM}
                  aria-valuenow={Math.min(discountedTotal, FREE_SHIPPING_FROM)}
                  aria-label="التقدم نحو الشحن المجاني"
                  className="mt-3 h-2 overflow-hidden rounded-full bg-white/60 dark:bg-white/10"
                >
                  <div
                    className="h-full rounded-full bg-[var(--deep)] transition-[width] duration-500 motion-reduce:transition-none"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              <ul className="flex flex-col gap-4">
                {cart.map((item: any, i: number) => {
                  const img = validImageUrl(item.image)
                  const rawCategory = String(item.category)
                  const categoryLooksLikeId =
                    typeof item.category === 'number' ||
                    /^[A-Z]?-?\d/.test(rawCategory) ||
                    rawCategory.length > 20 ||
                    /^C-|^cat-|^uuid-/i.test(rawCategory)
                  const category = categoryLooksLikeId ? item.category_name || item.category : item.category
                  return (
                    <li
                      key={item.id}
                      style={hue(i + 1)}
                      className="flex gap-4 rounded-[1.75rem] border bg-card p-3 sm:gap-5 sm:p-4"
                    >
                      <div className="relative w-24 shrink-0 overflow-hidden rounded-t-full rounded-b-2xl bg-[var(--soft)] ring-1 ring-black/5 sm:w-28">
                        <div className="aspect-[3/4]">
                          {img ? (
                            <img src={img} alt={item.name} loading="lazy" className="size-full object-cover" />
                          ) : (
                            <span className="absolute inset-x-[18%] bottom-0 top-[22%] rounded-t-full border-2 border-[var(--deep)]/20" />
                          )}
                        </div>
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col py-1">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            {category && (
                              <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--deep)]">
                                <span aria-hidden className="size-2 rounded-full bg-[var(--deep)]" />
                                <span className="truncate">{category}</span>
                              </p>
                            )}
                            <h2 className="mt-1 line-clamp-2 font-bold leading-6">{item.name}</h2>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.id)}
                            aria-label={`حذف ${item.name}`}
                            className={`-me-1 -mt-1 grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive ${FOCUS}`}
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>

                        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-4">
                          <div role="group" aria-label={`الكمية: ${item.name}`} className="inline-flex h-11 items-center rounded-full border bg-background">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              disabled={item.quantity <= 1}
                              aria-label="إنقاص الكمية"
                              className={`grid size-11 place-items-center rounded-full hover:bg-foreground/5 disabled:opacity-35 disabled:hover:bg-transparent ${FOCUS}`}
                            >
                              <Minus className="size-4" />
                            </button>
                            <span aria-live="polite" className="w-8 text-center text-sm font-bold tabular-nums">
                              {fmt(item.quantity)}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              aria-label="زيادة الكمية"
                              className={`grid size-11 place-items-center rounded-full hover:bg-foreground/5 ${FOCUS}`}
                            >
                              <Plus className="size-4" />
                            </button>
                          </div>

                          <div className="text-end">
                            <p className={`${D} text-xl font-bold tabular-nums`}>{formatPrice(item.price * item.quantity)}</p>
                            {item.quantity > 1 && (
                              <p className="text-xs text-muted-foreground tabular-nums">{formatPrice(item.price)} للقطعة</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>

              <Link
                href="/products"
                className={`self-start rounded-full px-2 py-1 text-sm font-bold underline decoration-accent decoration-2 underline-offset-8 hover:text-primary ${FOCUS}`}
              >
                متابعة التسوق
              </Link>
            </section>

            {/* ============================== الملخص ============================== */}
            <aside aria-label="ملخص الطلب" className="rounded-[1.75rem] border bg-card p-6 lg:sticky lg:top-24">
              <h2 className={`${D} mb-5 text-2xl font-bold`}>ملخص الطلب</h2>

              <div className="mb-6">
                <PromoCode />
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">المجموع</span>
                  <span className="font-semibold tabular-nums">{formatPrice(cartTotal)}</span>
                </div>
                <PromoSummary />
                <div className="flex justify-between">
                  <span className="text-muted-foreground">الشحن</span>
                  <span className={`font-semibold tabular-nums ${freeShipping ? 'text-[var(--deep)]' : ''}`} style={freeShipping ? hue(0) : undefined}>
                    {freeShipping ? 'مجاني' : formatPrice(SHIPPING_FEE)}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-baseline justify-between border-t pt-5">
                <span className="font-bold">الإجمالي</span>
                <span className={`${D} text-3xl font-bold tabular-nums`}>{formatPrice(discountedTotal + shipping)}</span>
              </div>

              <Link href="/checkout" className={buttonVariants({ size: 'lg', className: 'mt-6 h-12 w-full rounded-full shadow-md shadow-black/10' })}>
                إتمام الطلب
              </Link>

              <p style={hue(3)} className="mt-4 flex items-center justify-center gap-2 text-xs font-semibold text-[var(--deep)]">
                <ShieldCheck className="size-4" aria-hidden />
                دفع آمن ومحمي
              </p>
            </aside>
          </div>
        )}
      </div>
    </main>
  )
}