'use client'

import Link from 'next/link'
import { El_Messiri } from 'next/font/google'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Heart, ProductCard, ShieldCheck, Truck, hue } from '@/components/store-layout'
import { fetchStorCategories, fetchStoreProducts } from '@/lib/supabase'
import { buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

/* ------------------------------- الخطوط ------------------------------- */

// خط العناوين: El Messiri (هندسي بنفَس خطّي). النص يبقى Cairo من globals.css
const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

// الشريحة الأولى: مرجاني + نعناعي + زبدي — الثانية: ليلكي + سماوي + وردي
const SLIDE_HUES = [
  [1, 0, 2],
  [3, 4, 5],
]

// ارتفاعات الأقواس الثلاثة في الهيرو
const ARCH_HEIGHTS = ['h-[74%]', 'h-full', 'h-[86%]']

/* --------------------------------- بيانات --------------------------------- */

type Category = {
  id: string | number | null
  name: string
  img?: string | null
  image?: string | null
  image_url?: string | null
  count?: string | number
  _fallback?: boolean
}

const FALLBACK_CATEGORIES: Category[] = [
  { id: 'fallback-clothes', name: 'الملابس', _fallback: true },
  { id: 'fallback-electronics', name: 'الإلكترونيات', _fallback: true },
  { id: 'fallback-home', name: 'المنزل والمطبخ', _fallback: true },
  { id: 'fallback-beauty', name: 'الجمال والعناية', _fallback: true },
  { id: 'fallback-grocery', name: 'البقالة', _fallback: true },
  { id: 'fallback-sports', name: 'الرياضة واللياقة', _fallback: true },
]

const SLIDES = [
  {
    title: 'اكتشف الأشياء التي\nتجعل يومك أجمل',
    text: 'منتجات مختارة بعناية، تصل إلى بابك بتجربة بسيطة وهادئة.',
  },
  {
    title: 'تفاصيل صغيرة،\nفرق كبير',
    text: 'استفد من عروضنا على المنتجات اليومية التي تحبها.',
  },
]

const PROMISES = [
  { Icon: Truck, label: 'توصيل سريع', hue: 1 },
  { Icon: ShieldCheck, label: 'دفع آمن', hue: 0 },
  { Icon: Heart, label: 'اختيارات محبوبة', hue: 3 },
]

/*
  الشبكات بصيغة grid-cols-[repeat(n,minmax(0,1fr))] عمداً، حتى لا تلتقطها
  قواعد الـ CSS القديمة التي تُجبر grid-cols-3/4 على عمود واحد في الهاتف.
*/
const GRID_PRODUCTS =
  'grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-5 md:grid-cols-[repeat(3,minmax(0,1fr))] lg:grid-cols-[repeat(4,minmax(0,1fr))]'
const HIDE_SCROLLBAR = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden'

function validImageUrl(raw: unknown): string | null {
  const s = typeof raw === 'string' ? raw.trim() : ''
  return /^(data:image\/|https?:\/\/|\/)/.test(s) ? s : null
}

function getCategoryMeta(category: Category) {
  const isFallback = category.id == null || String(category.id).startsWith('fallback-')
  const param = isFallback ? encodeURIComponent(category.name) : String(category.id)
  return {
    href: `/products?category=${param}`,
    image: validImageUrl(category.img ?? category.image ?? category.image_url),
  }
}

function getProductImage(p: any): string | null {
  return validImageUrl(p?.image ?? p?.img ?? p?.image_url ?? p?.thumbnail ?? (Array.isArray(p?.images) ? p.images[0] : null))
}

/*
  فسيفساء الفئات على الشاشات الكبيرة (12 عموداً):
  الأولى كبيرة (2×2)، ثم أربع صغيرة تكمل الصفين، وما بعدها صفوف من 4،
  والصف الأخير الناقص يتمدد ليملأ العرض بدون فراغات.
*/
function tileSpan(i: number, n: number): string {
  if (n < 5) return ['md:col-span-12', 'md:col-span-6', 'md:col-span-4', 'md:col-span-3'][n - 1]
  if (i === 0) return 'md:col-span-6 md:row-span-2'
  if (i < 5) return 'md:col-span-3'
  const r = (n - 5) % 4
  if (r > 0 && i >= n - r) return r === 1 ? 'md:col-span-12' : r === 2 ? 'md:col-span-6' : 'md:col-span-4'
  return 'md:col-span-3'
}

/* ---------------------------------- الصفحة ---------------------------------- */

export default function Home() {
  const [slide, setSlide] = useState(0)
  const [paused, setPaused] = useState(false)
  const current = SLIDES[slide]

  const [categories, setCategories] = useState<Category[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [loaded, setLoaded] = useState(false)
  const [catError, setCatError] = useState<string | null>(null)

  const nextSlide = useCallback(() => setSlide((s) => (s + 1) % SLIDES.length), [])

  useEffect(() => {
    if (paused) return
    const t = setInterval(nextSlide, 6500)
    return () => clearInterval(t)
  }, [paused, slide, nextSlide])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const [catRes, prodRes] = await Promise.all([fetchStorCategories(), fetchStoreProducts()])
        if (cancelled) return

        if (catRes.success && catRes.data && catRes.data.length > 0) {
          setCategories(catRes.data)
          setCatError(null)
        } else {
          const detail = catRes.error || 'لا توجد فئات في قاعدة البيانات'
          console.error('فشل جلب الفئات:', detail, catRes)
          setCatError(detail)
          setCategories(FALLBACK_CATEGORIES)
        }

        if (prodRes.success && prodRes.data) setProducts(prodRes.data)
        else console.error('فشل جلب المنتجات:', prodRes.error)
      } catch (err) {
        if (cancelled) return
        console.error('خطأ:', err)
        setCatError(err instanceof Error ? err.message : String(err))
        setCategories(FALLBACK_CATEGORIES)
      } finally {
        if (!cancelled) setLoaded(true)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const enrichedProducts = useMemo(() => {
    if (products.length === 0 || categories.length === 0) return products
    const catIdToName: Record<string, string> = {}
    categories.forEach((c) => {
      if (c.id != null && c.name) catIdToName[String(c.id)] = String(c.name)
    })
    return products.map((p) => {
      const rawCat = String(p.category ?? '')
      const looksLikeId = /^[A-Z]?-?\d/.test(rawCat) || rawCat.length > 20 || /^C-|^cat-|^uuid-/i.test(rawCat)
      if (looksLikeId && catIdToName[rawCat]) return { ...p, category: catIdToName[rawCat] }
      if (looksLikeId && p.category_id != null && catIdToName[String(p.category_id)])
        return { ...p, category: catIdToName[String(p.category_id)] }
      return p
    })
  }, [products, categories])

  // منتجات الأقواس الثلاثة (تتبدل مع الشريحة)
  const heroItems = useMemo(() => {
    const n = products.length
    return Array.from({ length: 3 }, (_, i) => (n > 0 ? products[(slide * 3 + i) % n] : null))
  }, [products, slide])

  const showFallbackWarning =
    process.env.NODE_ENV !== 'production' && catError && categories.some((c) => c._fallback)

  return (
    <main className="overflow-x-clip !px-0 !pt-0">
      {/* ================================ الهيرو ================================ */}
      <section className="mx-auto max-w-7xl px-4 pt-4 sm:pt-6 lg:px-8">
        <div
          className="relative overflow-hidden rounded-[2rem] border sm:rounded-[2.75rem]"
          style={{
            backgroundImage:
              'radial-gradient(55% 70% at 12% 20%, var(--mint-soft), transparent 70%), radial-gradient(45% 60% at 88% 12%, var(--coral-soft), transparent 70%), radial-gradient(50% 70% at 75% 100%, var(--lilac-soft), transparent 70%)',
          }}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onTouchStart={() => setPaused(true)}
          onTouchEnd={() => setPaused(false)}
        >
          <div className="grid items-center gap-8 p-6 sm:p-10 md:grid-cols-[1.05fr_1fr] md:gap-12 md:p-14">
            {/* النص */}
            <div>
              <div key={slide} className="animate-in fade-in duration-500">
                <h1
                  className={`${D} whitespace-pre-line text-balance font-bold tracking-normal max-sm:!text-[2.6rem] max-sm:!leading-[1.2] sm:text-6xl sm:leading-[1.15] lg:text-7xl`}
                >
                  {current.title}
                </h1>
                <p className="mt-5 max-w-md text-base leading-8 text-foreground/70">{current.text}</p>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/products"
                  className={buttonVariants({ size: 'lg', className: 'h-12 rounded-full px-8 shadow-md shadow-black/10' })}
                >
                  تسوق الآن
                </Link>
                <a
                  href="#categories"
                  className={buttonVariants({ variant: 'ghost', size: 'lg', className: 'h-12 rounded-full px-5 hover:bg-white/50' })}
                >
                  تصفح الفئات
                </a>
                <div className="ms-auto flex gap-1.5 sm:ms-3">
                  {SLIDES.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setSlide(i)}
                      aria-label={`الشريحة ${i + 1}`}
                      aria-current={i === slide}
                      className="grid h-8 place-items-center"
                    >
                      <span
                        className={`block h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                          i === slide ? 'w-8 bg-foreground' : 'w-3 bg-foreground/25'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 border-t border-foreground/10 pt-5">
                {PROMISES.map(({ Icon, label, hue: h }) => (
                  <li key={label} className="flex items-center gap-2.5 text-sm font-semibold" style={hue(h)}>
                    <span className="grid size-9 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5">
                      <Icon className="size-4" />
                    </span>
                    {label}
                  </li>
                ))}
              </ul>
            </div>

            {/* الأقواس: لحظة التصميم المميزة */}
            <div className="relative mx-auto flex h-72 w-full max-w-md items-end gap-3 sm:h-96 md:h-[28rem] md:max-w-none">
              {heroItems.map((item, i) => {
                const img = item ? getProductImage(item) : null
                const name = item?.name ?? item?.title ?? null
                return (
                  <div
                    key={i}
                    style={hue(SLIDE_HUES[slide][i])}
                    className={`relative flex-1 overflow-hidden rounded-t-full rounded-b-2xl bg-[var(--soft)] ring-1 ring-black/5 transition-[background-color,height] duration-700 motion-reduce:transition-none sm:rounded-b-3xl ${ARCH_HEIGHTS[i]}`}
                  >
                    {img ? (
                      <img
                        key={`${slide}-${i}`}
                        src={img}
                        alt={name ? String(name) : ''}
                        loading="lazy"
                        className="absolute inset-0 size-full object-cover animate-in fade-in duration-700"
                      />
                    ) : (
                      <span className="absolute inset-x-[18%] bottom-0 top-[22%] rounded-t-full border-2 border-[var(--deep)]/20" />
                    )}
                    {i === 1 && name && (
                      <span className="absolute inset-x-2 bottom-3 truncate rounded-full bg-card/85 px-3 py-1.5 text-center text-xs font-bold backdrop-blur">
                        {String(name)}
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ================================ الفئات ================================ */}
      <section id="categories" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-14 sm:pt-20 lg:px-8">
        <Heading title="تسوق حسب الفئة" subtitle="لكل فئة لونها، اختر ما يناسبك" href="/products" />

        {!loaded && categories.length === 0 ? (
          <CategorySkeleton />
        ) : categories.length === 0 ? (
          <EmptyState text="لا توجد فئات حالياً" />
        ) : (
          <>
            {showFallbackWarning && (
              <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs font-semibold leading-6 text-amber-800">
                تعذر جلب الفئات من قاعدة البيانات، يتم عرض فئات افتراضية. الخطأ: {catError}
              </div>
            )}

            {/* هاتف: أقواس قابلة للسحب */}
            <div className={`-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 md:hidden ${HIDE_SCROLLBAR}`}>
              {categories.map((category, i) => {
                const { href, image } = getCategoryMeta(category)
                return (
                  <Link key={category.id ?? category.name} href={href} className="group w-28 shrink-0" style={hue(i)}>
                    <div className="grid aspect-[3/4] place-items-center overflow-hidden rounded-t-full rounded-b-2xl bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5 transition group-active:scale-95">
                      <CategoryVisual src={image} name={category.name} />
                    </div>
                    <p className="mt-2 line-clamp-2 text-center text-xs font-bold leading-5">{category.name}</p>
                  </Link>
                )
              })}
            </div>

            {/* لوحي/حاسوب: فسيفساء */}
            <div className="hidden gap-4 md:grid md:auto-rows-[9.5rem] md:grid-cols-[repeat(12,minmax(0,1fr))] lg:auto-rows-[11rem]">
              {categories.map((category, i) => {
                const { href, image } = getCategoryMeta(category)
                const big = categories.length >= 5 && i === 0
                return (
                  <Link
                    key={category.id ?? category.name}
                    href={href}
                    style={hue(i)}
                    className={`group relative overflow-hidden rounded-[1.75rem] bg-[var(--soft)] p-5 text-[var(--deep)] ring-1 ring-black/5 transition hover:shadow-lg hover:shadow-black/5 sm:p-6 ${tileSpan(i, categories.length)}`}
                  >
                    <div className="relative z-10 max-w-[55%]">
                      <h3 className={`${D} font-bold leading-tight ${big ? 'text-4xl' : 'text-xl lg:text-2xl'}`}>{category.name}</h3>
                      {category.count ? <p className="mt-1.5 text-sm opacity-70">{category.count}</p> : null}
                    </div>
                    <div
                      className={`absolute bottom-0 end-5 grid place-items-center overflow-hidden rounded-t-full bg-white/50 transition duration-500 group-hover:-translate-y-1.5 dark:bg-white/10 ${
                        big ? 'h-[88%] w-[44%]' : 'h-[82%] w-[34%]'
                      }`}
                    >
                      <CategoryVisual src={image} name={category.name} big={big} />
                    </div>
                  </Link>
                )
              })}
            </div>
          </>
        )}
      </section>

      {/* ================================ المنتجات ================================ */}
      <section id="best" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-14 sm:pt-20 lg:px-8">
        <Heading title="الأكثر طلباً" subtitle="منتجات يحبها زبائننا" href="/products" />

        {categories.length > 0 && (
          <div className={`-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 ${HIDE_SCROLLBAR}`}>
            {categories.slice(0, 8).map((category, i) => (
              <Link
                key={category.id ?? category.name}
                href={getCategoryMeta(category).href}
                style={hue(i)}
                className="inline-flex shrink-0 items-center gap-2 rounded-full border bg-card px-4 py-2 text-sm font-semibold hover:border-transparent hover:bg-[var(--soft)] hover:text-[var(--deep)]"
              >
                <span className="size-2.5 rounded-full bg-[var(--deep)]" />
                {category.name}
              </Link>
            ))}
          </div>
        )}

        {!loaded && products.length === 0 ? (
          <ProductSkeleton />
        ) : products.length === 0 ? (
          <EmptyState text="لا توجد منتجات حالياً" />
        ) : (
          <div className={GRID_PRODUCTS}>
            {enrichedProducts.slice(0, 8).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

    </main>
  )
}

/* -------------------------------- المكونات -------------------------------- */

function Heading({ title, subtitle, href }: { title: string; subtitle?: string; href?: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 sm:mb-8">
      <div>
        <h2 className={`${D} text-3xl font-bold leading-tight sm:text-4xl`}>{title}</h2>
        {subtitle && <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {href && (
        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-1.5 pb-1 text-sm font-bold underline decoration-accent decoration-2 underline-offset-8 hover:text-primary"
        >
          عرض الكل <ArrowLeft className="size-3.5" />
        </Link>
      )}
    </div>
  )
}

function CategoryVisual({ src, name, big }: { src: string | null; name: string; big?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        onError={() => setFailed(true)}
        className="size-full object-cover transition duration-500 group-hover:scale-105"
      />
    )
  }
  // بدون صورة: أول حرف من اسم الفئة كعنصر زخرفي بلون الفئة
  return (
    <span aria-hidden className={`${D} select-none font-bold opacity-40 ${big ? 'text-9xl' : 'text-6xl'}`}>
      {name.trim().charAt(0)}
    </span>
  )
}

function EmptyState({ text }: { text: string }) {
  return (
    <Card className="items-center gap-0 rounded-3xl border-dashed p-10 text-center text-sm text-muted-foreground shadow-none">
      {text}
    </Card>
  )
}

function CategorySkeleton() {
  return (
    <>
      <div className={`-mx-4 flex gap-3 overflow-x-auto px-4 md:hidden ${HIDE_SCROLLBAR}`}>
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="w-28 shrink-0">
            <Skeleton className="aspect-[3/4] w-full rounded-t-full rounded-b-2xl" />
            <Skeleton className="mx-auto mt-2 h-3 w-16 rounded-full" />
          </div>
        ))}
      </div>
      <div className="hidden gap-4 md:grid md:auto-rows-[9.5rem] md:grid-cols-[repeat(12,minmax(0,1fr))] lg:auto-rows-[11rem]">
        <Skeleton className="rounded-[1.75rem] md:col-span-6 md:row-span-2" />
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="rounded-[1.75rem] md:col-span-3" />
        ))}
      </div>
    </>
  )
}

function ProductSkeleton() {
  return (
    <div className={GRID_PRODUCTS}>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-3">
          <Skeleton className="aspect-square w-full rounded-2xl" />
          <Skeleton className="h-3 w-5/6 rounded-full" />
          <Skeleton className="h-3 w-2/4 rounded-full" />
        </div>
      ))}
    </div>
  )
}
