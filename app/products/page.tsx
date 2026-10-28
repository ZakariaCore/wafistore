'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import { El_Messiri } from 'next/font/google'
import { SlidersHorizontal, Search, Star, X } from 'lucide-react'
import { ProductCard, hue } from '@/components/store-layout'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import Dropdown from '@/components/ui/dropdown'
import { fetchStorCategories, fetchStoreProducts } from '@/lib/supabase'

/* ------------------------------- الخطوط ------------------------------- */

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

/* --------------------------------- الأنواع --------------------------------- */

type Category = { id: string | number | null; name: string }

type Filters = {
  minPrice: number
  maxPrice: number | null // null = بدون حد أعلى
  rating: number // 0 = الكل
}

type Status = 'loading' | 'ready' | 'error'

const ALL = 'الكل'
const PAGE_SIZE = 24
const BUCKETS = 24
const initialFilters: Filters = { minPrice: 0, maxPrice: null, rating: 0 }

const SORTS = [
  { value: 'default', label: 'الترتيب الافتراضي' },
  { value: 'price-asc', label: 'السعر: الأقل أولاً' },
  { value: 'price-desc', label: 'السعر: الأعلى أولاً' },
  { value: 'rating', label: 'الأعلى تقييماً' },
] as const

const RATINGS = [
  { value: 0, label: 'الكل', aria: 'كل التقييمات' },
  { value: 4.5, label: '٤.٥+', aria: '٤.٥ فأعلى' },
  { value: 4, label: '٤+', aria: '٤ فأعلى' },
  { value: 3, label: '٣+', aria: '٣ فأعلى' },
]

// ارتفاعات الأقواس في الترويسة (نفس لغة هيرو الرئيسية)
const ARCH_HEIGHTS = ['h-[72%]', 'h-full', 'h-[86%]']
// ألوان الأقواس عند عرض "الكل": مرجاني + نعناعي + زبدي
const ARCH_HUES_ALL = [1, 0, 2]

/*
  الشبكات بصيغة grid-cols-[repeat(n,minmax(0,1fr))] عمداً (نفس الصفحة الرئيسية)،
  حتى لا تلتقطها قواعد CSS قديمة تجبر grid-cols على عمود واحد في الهاتف.
*/
const GRID =
  'grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-5 md:grid-cols-[repeat(3,minmax(0,1fr))]'
const HIDE_SCROLLBAR = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

const fmt = (n: number) => n.toLocaleString('ar-SA')

/* --------------------------------- مساعدات --------------------------------- */

function categoryKey(c: Category) {
  return c.id != null ? String(c.id) : c.name
}

function findCategory(list: Category[], key: string) {
  if (key === ALL) return undefined
  return list.find((c) => (c.id != null && String(c.id) === key) || c.name === key)
}

function inCategory(p: any, key: string, cat?: Category) {
  if (key === ALL) return true
  if (cat) return (cat.id != null && String(p.category_id) === String(cat.id)) || p.category === cat.name
  return p.category === key || String(p.category_id) === key
}

function validImageUrl(raw: unknown): string | null {
  const s = typeof raw === 'string' ? raw.trim() : ''
  return /^(data:image\/|https?:\/\/|\/)/.test(s) ? s : null
}

function getProductImage(p: any): string | null {
  return validImageUrl(p?.image ?? p?.img ?? p?.image_url ?? p?.thumbnail ?? (Array.isArray(p?.images) ? p.images[0] : null))
}

/* ---------------------------------- الصفحة ---------------------------------- */

export default function ProductsPage() {
  // useSearchParams يحتاج Suspense حتى لا يفشل البناء الثابت
  return (
    <Suspense
      fallback={
        <main className="overflow-x-clip !px-0 !pt-0">
          <div className="mx-auto max-w-7xl px-4 pt-6 lg:px-8">
            <GridSkeleton />
          </div>
        </main>
      }
    >
      <ProductsContent />
    </Suspense>
  )
}

function ProductsContent() {
  const searchParams = useSearchParams()
  const urlQ = searchParams.get('q') ?? ''
  const urlCat = searchParams.get('category') || ALL

  const [query, setQuery] = useState(urlQ)
  const [selected, setSelected] = useState<string>(urlCat)
  const [filters, setFilters] = useState<Filters>(initialFilters)
  const [sort, setSort] = useState<(typeof SORTS)[number]['value']>('default')
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [sheetOpen, setSheetOpen] = useState(false)

  const [categories, setCategories] = useState<Category[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [status, setStatus] = useState<Status>('loading')

  /* ---- الرابط → الحالة: بحث الهيدر، روابط الفئات من الرئيسية ---- */
  const written = useRef<{ q: string; cat: string } | null>(null)

  useEffect(() => {
    const w = written.current
    if (w && w.q === urlQ && w.cat === urlCat) return // صدى كتابتنا نحن، تجاهله
    setQuery(urlQ)
    setSelected(urlCat)
  }, [urlQ, urlCat])

  /* ---- الحالة → الرابط: ليبقى الرابط قابلاً للمشاركة ---- */
  useEffect(() => {
    const t = setTimeout(() => {
      const q = query.trim()
      const params = new URLSearchParams()
      if (q) params.set('q', q)
      if (selected !== ALL) params.set('category', selected)
      written.current = { q, cat: selected }
      const qs = params.toString()
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`)
    }, 350)
    return () => clearTimeout(t)
  }, [query, selected])

  /* ---- جلب البيانات: كل المنتجات مرة واحدة، والتصفية في المتصفح ---- */
  const load = useCallback(async () => {
    setStatus('loading')
    try {
      const [catRes, prodRes] = await Promise.all([fetchStorCategories(), fetchStoreProducts()])
      const cats: Category[] = catRes.success && catRes.data ? (catRes.data as Category[]) : []
      setCategories(cats)

      if (!prodRes.success || !prodRes.data) throw new Error((prodRes as any).error || 'تعذر جلب المنتجات')

      const idToName: Record<string, string> = {}
      cats.forEach((c) => {
        if (c.id != null) idToName[String(c.id)] = c.name
      })

      // بعض المنتجات تأتي بمعرّف الفئة بدل اسمها: نحوّله إلى اسم
      const enriched = (prodRes.data as any[]).map((p) => {
        const rawCat = String(p.category ?? '')
        const looksLikeId = /^[A-Z]?-?\d/.test(rawCat) || rawCat.length > 20 || /^C-|^cat-|^uuid-/i.test(rawCat)
        if (looksLikeId && idToName[rawCat]) return { ...p, category: idToName[rawCat] }
        if (looksLikeId && p.category_id != null && idToName[String(p.category_id)])
          return { ...p, category: idToName[String(p.category_id)] }
        return p
      })
      setProducts(enriched)
      setStatus('ready')
    } catch (err) {
      console.error('Load error:', err)
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  /* ---- الفئات: من القاعدة، وإن غابت نشتقّها من المنتجات ---- */
  const chips: Category[] = useMemo(() => {
    if (categories.length > 0) return categories
    const names = Array.from(new Set(products.map((p) => p.category).filter(Boolean).map(String)))
    return names.map((name) => ({ id: null, name }))
  }, [categories, products])

  const selectedCat = findCategory(chips, selected)
  // رابط بفئة غير موجودة: نعرض كل المنتجات بدل صفحة فارغة
  const invalidCategory = status === 'ready' && selected !== ALL && !selectedCat && chips.length > 0
  const activeKey = invalidCategory ? ALL : selected
  const activeCat = invalidCategory ? undefined : selectedCat

  /* ---- نطاق السعر بحسب أغلى منتج ---- */
  const priceBound = useMemo(() => {
    const top = products.reduce((m, p) => Math.max(m, Number(p.price) || 0), 0)
    return top > 0 ? Math.max(100, Math.ceil(top / 100) * 100) : 1000
  }, [products])
  const priceStep = priceBound <= 1000 ? 10 : priceBound <= 5000 ? 50 : 100
  const priceActive = filters.minPrice > 0 || (filters.maxPrice !== null && filters.maxPrice < priceBound)

  // توزيع الأسعار: يظهر فوق المنزلق ليعرف الزائر أين تتركز المنتجات
  const priceBuckets = useMemo(() => {
    const arr = new Array<number>(BUCKETS).fill(0)
    products.forEach((p) => {
      const price = Number(p.price)
      if (!Number.isFinite(price) || price < 0) return
      const i = Math.min(BUCKETS - 1, Math.floor((price / priceBound) * BUCKETS))
      arr[i] += 1
    })
    return arr
  }, [products, priceBound])

  /* ---- التصفية: كل شيء عدا الفئة، ثم الفئة والترتيب ---- */
  const base = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter((p) => {
      if (q && !`${p.name ?? ''} ${p.description ?? ''}`.toLowerCase().includes(q)) return false
      const price = Number(p.price)
      if (filters.minPrice > 0 && price < filters.minPrice) return false
      if (filters.maxPrice !== null && price > filters.maxPrice) return false
      if (filters.rating > 0 && Number(p.rating) < filters.rating) return false
      return true
    })
  }, [products, query, filters])

  // عدّاد كل فئة يحترم بقية الفلاتر
  const counts = useMemo(
    () => chips.map((c) => base.filter((p) => inCategory(p, categoryKey(c), c)).length),
    [chips, base]
  )

  const shown = useMemo(() => {
    const list = base.filter((p) => inCategory(p, activeKey, activeCat))
    if (sort === 'price-asc') return [...list].sort((a, b) => Number(a.price) - Number(b.price))
    if (sort === 'price-desc') return [...list].sort((a, b) => Number(b.price) - Number(a.price))
    if (sort === 'rating') return [...list].sort((a, b) => Number(b.rating) - Number(a.rating))
    return list
  }, [base, activeKey, activeCat, sort])

  useEffect(() => {
    setVisible(PAGE_SIZE)
  }, [query, activeKey, filters, sort])

  /* ---- أفعال ---- */
  const closeSheet = useCallback(() => setSheetOpen(false), [])
  const resetAll = () => {
    setFilters(initialFilters)
    setQuery('')
    setSelected(ALL)
    setSort('default')
  }

  const panelActive = (priceActive ? 1 : 0) + (filters.rating > 0 ? 1 : 0)
  const anyActive = Boolean(query.trim()) || panelActive > 0 || activeKey !== ALL

  const bandIndex = activeCat ? Math.max(0, chips.indexOf(activeCat)) : 0
  const title = activeCat ? activeCat.name : 'كل المنتجات'

  // منتجات الأقواس الثلاثة في الترويسة (من النتائج الحالية)
  const archItems = useMemo(() => shown.slice(0, 3), [shown])

  const panel = (
    <FiltersPanel
      filters={filters}
      onChange={setFilters}
      bound={priceBound}
      step={priceStep}
      buckets={priceBuckets}
    />
  )

  const total = shown.length
  const shownCount = Math.min(visible, total)

  return (
    <main className="overflow-x-clip !px-0 !pt-0">

      <div className="mx-auto max-w-7xl px-4 pt-4 sm:pt-6 lg:px-8">
        {/* ============================== الترويسة ============================== */}
        <section
          style={hue(bandIndex)}
          className="relative overflow-hidden rounded-[2rem] border bg-card sm:rounded-[2.75rem]"
        >
          {/* الكل: تدرّج الرئيسية نفسه. فئة محددة: تتحول الخلفية للونها */}
          <div
            aria-hidden
            className={`absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none ${
              activeCat ? 'opacity-0' : 'opacity-100'
            }`}
            style={{
              backgroundImage:
                'radial-gradient(55% 80% at 10% 0%, var(--mint-soft), transparent 70%), radial-gradient(45% 70% at 90% 10%, var(--coral-soft), transparent 70%), radial-gradient(50% 80% at 70% 100%, var(--lilac-soft), transparent 70%)',
            }}
          />
          <div
            aria-hidden
            className={`absolute inset-0 bg-[var(--soft)] transition-opacity duration-500 motion-reduce:transition-none ${
              activeCat ? 'opacity-100' : 'opacity-0'
            }`}
          />

          <div className="relative grid items-end gap-8 p-6 sm:p-10 md:grid-cols-[1.1fr_1fr] md:gap-10 md:p-12">
            <div>
              <h1
                key={title}
                className={`${D} text-balance text-4xl font-bold leading-[1.15] animate-in fade-in duration-500 motion-reduce:animate-none sm:text-5xl lg:text-6xl`}
              >
                {title}
              </h1>
              <p className="mt-3 max-w-md text-sm leading-7 text-foreground/70">
                {status === 'ready'
                  ? `${fmt(total)} منتج. ابحث بالاسم أو ضيّق النتائج بالسعر والتقييم.`
                  : 'ابحث بالاسم أو ضيّق النتائج بالسعر والتقييم.'}
              </p>

              <div className="relative mt-6 max-w-xl">
                <label htmlFor="products-search" className="sr-only">
                  البحث في المنتجات
                </label>
                <Search
                  className="pointer-events-none absolute start-5 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  id="products-search"
                  type="text"
                  inputMode="search"
                  enterKeyHint="search"
                  autoComplete="off"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ابحث عن منتج"
                  className="h-14 w-full rounded-full border-0 bg-background/90 ps-14 pe-12 text-base shadow-sm shadow-black/5 outline-none ring-1 ring-black/5 backdrop-blur placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="مسح البحث"
                    className={`absolute end-2.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-foreground/5 hover:text-foreground ${FOCUS}`}
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
            </div>

            {/* الأقواس: تعرض أول ثلاثة منتجات من النتائج وتتلوّن بلون الفئة */}
            <div aria-hidden className="hidden h-56 items-end gap-3 md:flex lg:h-64">
              {[0, 1, 2].map((i) => {
                const item = archItems[i]
                const img = item ? getProductImage(item) : null
                const archHue = activeCat ? bandIndex : ARCH_HUES_ALL[i]
                return (
                  <div
                    key={i}
                    style={hue(archHue)}
                    className={`relative flex-1 overflow-hidden rounded-t-full rounded-b-2xl bg-[var(--soft)] ring-1 ring-black/5 transition-[background-color,height] duration-700 motion-reduce:transition-none ${ARCH_HEIGHTS[i]}`}
                  >
                    {img ? (
                      <img
                        key={`${activeKey}-${item?.id ?? i}`}
                        src={img}
                        alt=""
                        loading="lazy"
                        className="absolute inset-0 size-full object-cover animate-in fade-in duration-700 motion-reduce:animate-none"
                      />
                    ) : (
                      <span className="absolute inset-x-[18%] bottom-0 top-[22%] rounded-t-full border-2 border-[var(--deep)]/20" />
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* ============================== الفئات ============================== */}
        <nav
          aria-label="الفئات"
          className={`-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 ${HIDE_SCROLLBAR}`}
        >
          {status === 'loading' && chips.length === 0 ? (
            Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-24 shrink-0 rounded-full" />)
          ) : (
            <>
              <button
                type="button"
                aria-pressed={activeKey === ALL}
                onClick={() => setSelected(ALL)}
                className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors ${FOCUS} ${
                  activeKey === ALL ? 'border-transparent bg-foreground text-background' : 'bg-card hover:bg-foreground/5'
                }`}
              >
                الكل
                <span className="text-xs tabular-nums opacity-70">{fmt(base.length)}</span>
              </button>
              {chips.map((c, i) => {
                const key = categoryKey(c)
                const active = activeCat === c || (!activeCat && activeKey === key)
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelected(key)}
                    style={hue(i)}
                    className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors ${FOCUS} ${
                      active
                        ? 'border-transparent bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5'
                        : 'bg-card hover:border-transparent hover:bg-[var(--soft)] hover:text-[var(--deep)]'
                    }`}
                  >
                    <span aria-hidden className="size-2.5 rounded-full bg-[var(--deep)]" />
                    {c.name}
                    <span className="text-xs tabular-nums opacity-70">{fmt(counts[i] ?? 0)}</span>
                  </button>
                )
              })}
            </>
          )}
        </nav>

        {/* ======================= الفلاتر + النتائج ======================= */}
        <div className="mt-6 grid gap-8 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <aside className="hidden lg:block" aria-label="فلاتر المنتجات">
            <div className="sticky top-24 rounded-[1.75rem] border bg-card p-6">
              <div className="mb-6 flex items-center justify-between">
                <h2 className={`${D} text-xl font-bold`}>تصفية النتائج</h2>
                {anyActive && (
                  <button
                    type="button"
                    onClick={resetAll}
                    className={`rounded-full px-2 py-1 text-xs font-bold text-primary underline-offset-4 hover:underline ${FOCUS}`}
                  >
                    مسح
                  </button>
                )}
              </div>
              {panel}
            </div>
          </aside>

          <section className="min-w-0" aria-label="قائمة المنتجات">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSheetOpen(true)}
                  className={`relative inline-flex h-11 items-center gap-2 rounded-full border bg-card px-5 text-sm font-semibold hover:bg-foreground/5 lg:hidden ${FOCUS}`}
                >
                  <SlidersHorizontal className="size-4" aria-hidden />
                  تصفية
                  {panelActive > 0 && (
                    <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                      {fmt(panelActive)}
                    </span>
                  )}
                </button>

                <div className="w-56">
                  <Dropdown
                    value={sort}
                    onChange={(v) => setSort(v as typeof sort)}
                    options={SORTS.map((s) => ({ value: s.value, label: s.label }))}
                    maxMenuHeight={280}
                    className="w-full"
                  />
                </div>
              </div>
            </div>

            {/* الفلاتر المفعّلة، كل واحد قابل للإزالة */}
            {anyActive && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {query.trim() && <RemovableChip label={`بحث: ${query.trim()}`} onRemove={() => setQuery('')} />}
                {priceActive && (
                  <RemovableChip
                    label={`السعر: ${fmt(filters.minPrice)} – ${fmt(filters.maxPrice ?? priceBound)} ر.س`}
                    onRemove={() => setFilters((f) => ({ ...f, minPrice: 0, maxPrice: null }))}
                  />
                )}
                {filters.rating > 0 && (
                  <RemovableChip
                    label={`التقييم: ${fmt(filters.rating)}+`}
                    onRemove={() => setFilters((f) => ({ ...f, rating: 0 }))}
                  />
                )}
              </div>
            )}

            <div className="mt-5">
              {status === 'loading' && products.length === 0 ? (
                <GridSkeleton />
              ) : status === 'error' ? (
                <StateCard title="تعذر تحميل المنتجات" text="تحقق من اتصالك بالإنترنت ثم أعد المحاولة.">
                  <Button onClick={() => void load()} className="mt-3 h-11 rounded-full px-7">
                    إعادة المحاولة
                  </Button>
                </StateCard>
              ) : products.length === 0 ? (
                <StateCard title="لا توجد منتجات حالياً" text="سنضيف منتجات جديدة قريباً، عد لاحقاً." />
              ) : shown.length === 0 ? (
                <StateCard title="لا توجد منتجات تطابق اختيارك" text="جرّب فئة أخرى، أو وسّع نطاق السعر، أو غيّر كلمة البحث." />
              ) : (
                <>
                  <div className={GRID}>
                    {shown.slice(0, visible).map((p) => (
                      <ProductCard key={p.id} product={p} />
                    ))}
                  </div>

                  {total > PAGE_SIZE && (
                    <div className="mx-auto mt-10 flex max-w-xs flex-col items-center gap-4" style={hue(bandIndex)}>
                      <p className="text-sm text-muted-foreground">
                        تعرض <b className="font-bold tabular-nums text-foreground">{fmt(shownCount)}</b> من{' '}
                        <span className="tabular-nums">{fmt(total)}</span>
                      </p>
                      <div
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={total}
                        aria-valuenow={shownCount}
                        aria-label="عدد المنتجات المعروضة"
                        className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10"
                      >
                        <div
                          className="h-full rounded-full bg-[var(--deep)] transition-[width] duration-500 motion-reduce:transition-none"
                          style={{ width: `${(shownCount / total) * 100}%` }}
                        />
                      </div>
                      {total > visible && (
                        <Button
                          variant="outline"
                          onClick={() => setVisible((v) => v + PAGE_SIZE)}
                          className="h-12 rounded-full px-8"
                        >
                          عرض المزيد
                        </Button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* فلاتر الهاتف واللوحي */}
      <FilterSheet open={sheetOpen} onClose={closeSheet} onReset={resetAll} count={shown.length} canReset={anyActive}>
        {panel}
      </FilterSheet>
    </main>
  )
}

/* -------------------------------- المكونات -------------------------------- */

function FiltersPanel({
  filters,
  onChange,
  bound,
  step,
  buckets,
}: {
  filters: Filters
  onChange: (f: Filters) => void
  bound: number
  step: number
  buckets: number[]
}) {
  const max = filters.maxPrice ?? bound
  return (
    <div className="flex flex-col gap-8">
      <FilterGroup title="السعر" color={0}>
        <PriceRange
          min={filters.minPrice}
          max={max}
          bound={bound}
          step={step}
          buckets={buckets}
          onChange={(lo, hi) => onChange({ ...filters, minPrice: lo, maxPrice: hi >= bound ? null : hi })}
        />
      </FilterGroup>

      <FilterGroup title="التقييم" color={2}>
        <div className="flex flex-wrap gap-2" role="group" aria-label="التقييم">
          {RATINGS.map((r) => {
            const active = filters.rating === r.value
            return (
              <button
                key={r.value}
                type="button"
                aria-pressed={active}
                aria-label={r.aria}
                onClick={() => onChange({ ...filters, rating: r.value })}
                className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors ${FOCUS} ${
                  active
                    ? 'border-transparent bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5'
                    : 'bg-card hover:bg-foreground/5'
                }`}
              >
                {r.value > 0 && <Star className="size-3.5 fill-current" aria-hidden />}
                {r.label}
              </button>
            )
          })}
        </div>
      </FilterGroup>
    </div>
  )
}

function FilterGroup({ title, color, children }: { title: string; color: number; children: ReactNode }) {
  return (
    <section style={hue(color)}>
      <h3 className={`${D} mb-4 flex items-center gap-2 text-lg font-bold`}>
        <span aria-hidden className="size-2.5 rounded-full bg-[var(--deep)]" />
        {title}
      </h3>
      {children}
    </section>
  )
}

/* مقبضان أصليان (input range) فوق بعض: يعملان بلوحة المفاتيح ولمس الهاتف */
const THUMB = [
  'pointer-events-none absolute inset-x-0 top-1/2 h-6 w-full -translate-y-1/2 appearance-none bg-transparent outline-none',
  '[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:size-6 [&::-webkit-slider-thumb]:cursor-grab [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-[3px] [&::-webkit-slider-thumb]:border-background [&::-webkit-slider-thumb]:bg-[var(--deep)] [&::-webkit-slider-thumb]:shadow-md',
  '[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:size-6 [&::-moz-range-thumb]:cursor-grab [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-[3px] [&::-moz-range-thumb]:border-solid [&::-moz-range-thumb]:border-background [&::-moz-range-thumb]:bg-[var(--deep)] [&::-moz-range-thumb]:shadow-md',
  '[&:focus-visible::-webkit-slider-thumb]:ring-2 [&:focus-visible::-webkit-slider-thumb]:ring-ring [&:focus-visible::-moz-range-thumb]:ring-2 [&:focus-visible::-moz-range-thumb]:ring-ring',
].join(' ')

function PriceRange({
  min,
  max,
  bound,
  step,
  buckets,
  onChange,
}: {
  min: number
  max: number
  bound: number
  step: number
  buckets: number[]
  onChange: (min: number, max: number) => void
}) {
  const left = ((bound - max) / bound) * 100
  const right = (min / bound) * 100
  const peak = Math.max(1, ...buckets)
  const w = bound / buckets.length

  return (
    <div>
      {/* توزيع الأسعار: الأعمدة داخل النطاق تأخذ لون الفئة */}
      <div aria-hidden className="mb-1 flex h-12 items-end gap-[3px]">
        {buckets.map((n, i) => {
          const inRange = (i + 1) * w > min && i * w < max
          return (
            <span
              key={i}
              className={`flex-1 rounded-t-full transition-colors duration-200 motion-reduce:transition-none ${
                inRange ? 'bg-[var(--deep)]/55' : 'bg-foreground/10'
              }`}
              style={{ height: `${Math.max(n > 0 ? 12 : 4, (n / peak) * 100)}%` }}
            />
          )
        })}
      </div>

      <div dir="rtl" className="relative h-8" role="group" aria-label="نطاق السعر">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-foreground/10" aria-hidden />
        <div
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[var(--deep)]"
          style={{ left: `${left}%`, right: `${right}%` }}
          aria-hidden
        />
        <input
          type="range"
          min={0}
          max={bound}
          step={step}
          value={min}
          aria-label="الحد الأدنى للسعر"
          onChange={(e) => onChange(Math.min(Number(e.target.value), max - step), max)}
          className={`${THUMB} ${min > bound / 2 ? 'z-20' : 'z-10'}`}
        />
        <input
          type="range"
          min={0}
          max={bound}
          step={step}
          value={max}
          aria-label="الحد الأعلى للسعر"
          onChange={(e) => onChange(min, Math.max(Number(e.target.value), min + step))}
          className={`${THUMB} z-[15]`}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-2xl bg-[var(--soft)] px-3.5 py-2 text-[var(--deep)]">
          <p className="text-[11px] font-semibold opacity-70">من</p>
          <p className="font-bold tabular-nums">{fmt(min)} ر.س</p>
        </div>
        <div className="rounded-2xl bg-[var(--soft)] px-3.5 py-2 text-[var(--deep)]">
          <p className="text-[11px] font-semibold opacity-70">إلى</p>
          <p className="font-bold tabular-nums">{fmt(max)} ر.س</p>
        </div>
      </div>
    </div>
  )
}

function FilterSheet({
  open,
  onClose,
  onReset,
  count,
  canReset,
  children,
}: {
  open: boolean
  onClose: () => void
  onReset: () => void
  count: number
  canReset: boolean
  children: ReactNode
}) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[70] lg:hidden">
      <button
        type="button"
        aria-label="إغلاق"
        onClick={onClose}
        className="absolute inset-0 bg-black/40 animate-in fade-in duration-200 motion-reduce:animate-none"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="تصفية النتائج"
        tabIndex={-1}
        className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-[2rem] border-t bg-background px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 outline-none animate-in slide-in-from-bottom duration-300 motion-reduce:animate-none"
      >
        <span aria-hidden className="mx-auto mb-4 block h-1.5 w-10 rounded-full bg-foreground/15" />
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h2 className={`${D} text-2xl font-bold`}>تصفية النتائج</h2>
            {canReset && (
              <button
                type="button"
                onClick={onReset}
                className={`rounded-full px-2 py-1 text-xs font-bold text-primary underline-offset-4 hover:underline ${FOCUS}`}
              >
                مسح
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className={`grid size-10 place-items-center rounded-full hover:bg-foreground/5 ${FOCUS}`}
          >
            <X className="size-5" />
          </button>
        </div>

        {children}

        <div className="mt-8 flex gap-3">
          <Button onClick={onClose} className="h-12 flex-1 rounded-full">
            عرض {fmt(count)} منتج
          </Button>
        </div>
      </div>
    </div>
  )
}

function RemovableChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-foreground/5 py-1.5 ps-3.5 pe-1.5 text-xs font-semibold">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`إزالة ${label}`}
        className={`grid size-5 place-items-center rounded-full hover:bg-foreground/10 ${FOCUS}`}
      >
        <X className="size-3" />
      </button>
    </span>
  )
}

function StateCard({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <Card className="items-center gap-1.5 rounded-3xl border-dashed p-10 text-center shadow-none">
      <p className={`${D} text-xl font-bold`}>{title}</p>
      <p className="text-sm text-muted-foreground">{text}</p>
      {children}
    </Card>
  )
}

function GridSkeleton() {
  return (
    <div className={GRID}>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex flex-col gap-3">
          <Skeleton className="aspect-square w-full rounded-3xl" />
          <Skeleton className="h-3 w-5/6 rounded-full" />
          <Skeleton className="h-3 w-2/4 rounded-full" />
        </div>
      ))}
    </div>
  )
}