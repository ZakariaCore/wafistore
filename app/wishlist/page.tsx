'use client'

import Link from 'next/link'
import { El_Messiri } from 'next/font/google'
import { Heart } from 'lucide-react'
import { ProductCard, hue, useStore } from '@/components/store-layout'
import { buttonVariants } from '@/components/ui/button'

/* ------------------------------- الخطوط ------------------------------- */

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

/* ------------------------------- الألوان ------------------------------- */
/* نفس لوحة بقية الصفحات */
const PALETTE_CSS = `
.wafi-wishlist {
  --mint-soft: oklch(0.93 0.05 175);  --mint-deep: oklch(0.42 0.09 185);
  --coral-soft: oklch(0.92 0.06 45);  --coral-deep: oklch(0.5 0.15 35);
  --butter-soft: oklch(0.95 0.08 95); --butter-deep: oklch(0.48 0.1 80);
  --lilac-soft: oklch(0.93 0.05 300); --lilac-deep: oklch(0.44 0.13 300);
  --sky-soft: oklch(0.93 0.04 235);   --sky-deep: oklch(0.43 0.11 245);
  --rose-soft: oklch(0.93 0.05 10);   --rose-deep: oklch(0.48 0.15 10);
}
.dark .wafi-wishlist {
  --mint-soft: oklch(0.3 0.045 185);  --mint-deep: oklch(0.86 0.08 175);
  --coral-soft: oklch(0.3 0.05 40);   --coral-deep: oklch(0.86 0.09 45);
  --butter-soft: oklch(0.32 0.05 90); --butter-deep: oklch(0.88 0.09 95);
  --lilac-soft: oklch(0.3 0.05 300);  --lilac-deep: oklch(0.86 0.08 300);
  --sky-soft: oklch(0.3 0.045 240);   --sky-deep: oklch(0.86 0.07 235);
  --rose-soft: oklch(0.3 0.05 10);    --rose-deep: oklch(0.86 0.08 10);
}
`

const ARCH_HEIGHTS = ['h-[72%]', 'h-full', 'h-[86%]']
const ARCH_HUES = [5, 1, 3]

/* بصيغة repeat(n,minmax(0,1fr)) عمداً، مثل بقية الصفحات */
const GRID =
  'grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-5 md:grid-cols-[repeat(3,minmax(0,1fr))] lg:grid-cols-[repeat(4,minmax(0,1fr))]'

const fmt = (n: number) => n.toLocaleString('ar-SA')

function validImageUrl(raw: unknown): string | null {
  const s = typeof raw === 'string' ? raw.trim() : ''
  return /^(data:image\/|https?:\/\/|\/)/.test(s) ? s : null
}

function getProductImage(p: any): string | null {
  return validImageUrl(p?.image ?? p?.img ?? p?.image_url ?? p?.thumbnail ?? (Array.isArray(p?.images) ? p.images[0] : null))
}

export default function WishlistPage() {
  const { wishlist } = useStore()
  const count = wishlist.length

  return (
    <main className="wafi-wishlist overflow-x-clip !px-0 !pt-0">
      <style>{PALETTE_CSS}</style>

      <div className="mx-auto max-w-7xl px-4 pb-16 pt-4 sm:pt-6 lg:px-8">
        {/* ============================== الترويسة ============================== */}
        <section
          className="relative overflow-hidden rounded-[2rem] border sm:rounded-[2.75rem]"
          style={{
            backgroundImage:
              'radial-gradient(55% 90% at 10% 0%, var(--rose-soft), transparent 70%), radial-gradient(45% 80% at 90% 10%, var(--coral-soft), transparent 70%), radial-gradient(50% 90% at 70% 100%, var(--lilac-soft), transparent 70%)',
          }}
        >
          <div className="relative grid items-end gap-8 p-6 sm:p-10 md:grid-cols-[1.1fr_1fr] md:gap-10 md:p-12">
            <div>
              <h1 className={`${D} text-balance text-4xl font-bold leading-[1.15] sm:text-5xl lg:text-6xl`}>قائمتي المفضلة</h1>
              <p className="mt-3 max-w-md text-sm leading-7 text-foreground/70">
                {count > 0
                  ? `${fmt(count)} منتج محفوظ لتعود إليه وقتما تشاء.`
                  : 'المنتجات التي تحفظها ستظهر هنا.'}
              </p>
            </div>

            {/* الأقواس تعرض أول ثلاثة منتجات محفوظة */}
            <div aria-hidden className="hidden h-48 items-end gap-3 md:flex lg:h-56">
              {[0, 1, 2].map((i) => {
                const item = wishlist[i]
                const img = item ? getProductImage(item) : null
                return (
                  <div
                    key={i}
                    style={hue(ARCH_HUES[i])}
                    className={`relative flex-1 overflow-hidden rounded-t-full rounded-b-2xl bg-[var(--soft)] ring-1 ring-black/5 ${ARCH_HEIGHTS[i]}`}
                  >
                    {img ? (
                      <img src={img} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
                    ) : (
                      <span className="absolute inset-x-[18%] bottom-0 top-[22%] rounded-t-full border-2 border-[var(--deep)]/20" />
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* ============================== المحتوى ============================== */}
        {count > 0 ? (
          <section aria-label="المنتجات المحفوظة" className="mt-8">
            <p aria-live="polite" className="mb-5 text-sm text-muted-foreground">
              <b className="font-bold tabular-nums text-foreground">{fmt(count)}</b> منتج
            </p>
            <div className={GRID}>
              {wishlist.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        ) : (
          <section className="mt-8 rounded-[2rem] border border-dashed px-6 py-16 text-center sm:py-20">
            <div aria-hidden className="mx-auto flex h-24 items-end justify-center gap-2.5">
              {['h-14', 'h-24', 'h-16'].map((h, i) => (
                <span
                  key={i}
                  style={hue(ARCH_HUES[i])}
                  className={`${h} relative grid w-12 place-items-start justify-items-center rounded-t-full border-2 border-b-0 border-[var(--deep)]/25 bg-[var(--soft)] pt-3`}
                >
                  {i === 1 && <Heart className="size-5 fill-[var(--deep)] text-[var(--deep)]" />}
                </span>
              ))}
            </div>
            <h2 className={`${D} mt-8 text-2xl font-bold`}>لا توجد منتجات في الأفضليات</h2>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-7 text-muted-foreground">
              اضغط على القلب في أي منتج لتجده هنا لاحقاً.
            </p>
            <Link
              href="/products"
              className={buttonVariants({ size: 'lg', className: 'mt-7 h-12 rounded-full px-8 shadow-md shadow-black/10' })}
            >
              تصفح المنتجات
            </Link>
          </section>
        )}
      </div>
    </main>
  )
}