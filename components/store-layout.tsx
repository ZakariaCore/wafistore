'use client'

import Link from 'next/link'
import { El_Messiri } from 'next/font/google'
import { usePathname, useRouter } from 'next/navigation'
import { Search, ShoppingBag, UserRound, Menu, X, ArrowLeft, Truck, ShieldCheck, Heart, ChevronLeft, Star, Plus, Minus, Trash2, Check, MapPin, Phone, CreditCard, Upload, Package, Clock3, CircleCheck, Sun, Moon, Grid2X2, Home } from 'lucide-react'
import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useStore, type StoreProduct } from '@/context/store-context'
import { supabaseClient } from '@/lib/supabase-client'
import { offerPrice } from '@/lib/product-offers'
import { OfferBadge } from '@/components/offer-countdown'

type Product = StoreProduct

const formatPrice = (value: number): string => {
  try {
    return `${Number(value).toLocaleString('ar-SA')} ر.س`
  } catch {
    return `${value} ر.س`
  }
}

/* ============================ الهوية: الخط والألوان ============================ */

// خط العناوين: نفس إعداد الصفحة الرئيسية (Next يدمج الاستدعاءات المتطابقة)
const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

/*
  ألوان الصفحة الرئيسية على مستوى الموقع كله، ليقرأها الهيدر والفوتر والشريط السفلي.
  أضف <PaletteStyles /> مرة واحدة داخل <body> في layout.tsx.
*/
const PALETTE_CSS = `
:root {
  --mint-soft: oklch(0.93 0.05 175);  --mint-deep: oklch(0.42 0.09 185);
  --coral-soft: oklch(0.92 0.06 45);  --coral-deep: oklch(0.5 0.15 35);
  --butter-soft: oklch(0.95 0.08 95); --butter-deep: oklch(0.48 0.1 80);
  --lilac-soft: oklch(0.93 0.05 300); --lilac-deep: oklch(0.44 0.13 300);
  --sky-soft: oklch(0.93 0.04 235);   --sky-deep: oklch(0.43 0.11 245);
  --rose-soft: oklch(0.93 0.05 10);   --rose-deep: oklch(0.48 0.15 10);
}
.dark {
  --mint-soft: oklch(0.3 0.045 185);  --mint-deep: oklch(0.86 0.08 175);
  --coral-soft: oklch(0.3 0.05 40);   --coral-deep: oklch(0.86 0.09 45);
  --butter-soft: oklch(0.32 0.05 90); --butter-deep: oklch(0.88 0.09 95);
  --lilac-soft: oklch(0.3 0.05 300);  --lilac-deep: oklch(0.86 0.08 300);
  --sky-soft: oklch(0.3 0.045 240);   --sky-deep: oklch(0.86 0.07 235);
  --rose-soft: oklch(0.3 0.05 10);    --rose-deep: oklch(0.86 0.08 10);
}
`

export function PaletteStyles() {
  return <style>{PALETTE_CSS}</style>
}

const HUES = ['mint', 'coral', 'butter', 'lilac', 'sky', 'rose'] as const

/* يعيّن --soft و --deep لعنصر ما بحسب رقم اللون */
export function hue(i: number): CSSProperties {
  const name = HUES[((i % HUES.length) + HUES.length) % HUES.length]
  return { '--soft': `var(--${name}-soft)`, '--deep': `var(--${name}-deep)` } as CSSProperties
}

/* شعار wafi: ثلاثة أقواس بارتفاعات مختلفة، نفس أقواس الهيرو مصغّرة */
function BrandMark({ className = 'h-7' }: { className?: string }) {
  const arches = [
    { height: 'h-[62%]', color: 1 },
    { height: 'h-full', color: 0 },
    { height: 'h-[80%]', color: 2 },
  ]
  return (
    <span aria-hidden className={`flex items-end gap-[3px] ${className}`}>
      {arches.map((a) => (
        <span
          key={a.color}
          style={hue(a.color)}
          className={`w-[0.6rem] rounded-b-[3px] rounded-t-full bg-[var(--deep)] ${a.height}`}
        />
      ))}
    </span>
  )
}

/* ================================== الهيدر ================================== */

const NAV = [
  { href: '/', label: 'الرئيسية', color: 0, match: (p: string) => p === '/' },
  { href: '/products', label: 'المنتجات', color: 1, match: (p: string) => p.startsWith('/products') },
  { href: '/orders', label: 'طلباتي', color: 3, match: (p: string) => p.startsWith('/orders') },
]

const MENU = [
  { href: '/', label: 'الرئيسية', Icon: Home, color: 0 },
  { href: '/products', label: 'كل المنتجات', Icon: Grid2X2, color: 1 },
  { href: '/orders', label: 'طلباتي', Icon: Package, color: 3 },
]

const ICON_BTN =
  'grid size-10 shrink-0 place-items-center rounded-full text-foreground/80 transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function Header() {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const { cartCount, darkMode, toggleDarkMode, isAuthenticated, authReady } = useStore()
  const router = useRouter()
  const pathname = usePathname()

  const guest = authReady && !isAuthenticated
  const member = authReady && isAuthenticated

  useEffect(() => {
    setOpen(false)
  }, [pathname])

  const submitSearch = (e: FormEvent) => {
    e.preventDefault()
    const q = search.trim()
    router.push(`/products${q ? `?q=${encodeURIComponent(q)}` : ''}`)
    setOpen(false)
  }

  return (
    <>
      {/* شريط الإعلان */}
      <div className="hidden bg-[var(--butter-soft)] px-4 py-2 text-xs font-semibold text-[var(--butter-deep)] sm:block">
        <p className="mx-auto flex max-w-7xl items-center justify-center gap-x-6">
          <span className="inline-flex items-center gap-1.5">
            <Truck className="size-3.5" aria-hidden />
            شحن مجاني للطلبات فوق ٢٠٠ ر.س
          </span>
          <span className="hidden items-center gap-1.5 sm:inline-flex">
            <ShieldCheck className="size-3.5" aria-hidden />
            إرجاع سهل خلال ١٤ يوماً
          </span>
        </p>
      </div>

      {/* الهيدر العائم: الغلاف لا يلتقط النقرات، فقط الحبّة نفسها */}
      <header className="pointer-events-none sticky top-0 z-40 px-3 lg:px-8 lg:pt-3">
        <div className="pointer-events-auto relative mx-auto max-w-7xl">
          <div className="relative flex h-14 items-center rounded-2xl border bg-background/95 px-2 shadow-sm shadow-black/5 backdrop-blur-xl lg:h-16 lg:gap-1 lg:rounded-full lg:bg-background/80 sm:gap-2 sm:px-3">
            <button
              type="button"
              className={`${ICON_BTN} absolute left-2 top-1/2 -translate-y-1/2 lg:hidden`}
              onClick={() => setOpen((v) => !v)}
              aria-label="القائمة"
              aria-expanded={open}
              aria-controls="mobile-menu"
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>

            <Link href="/" aria-label="wafi، الصفحة الرئيسية" className="absolute left-1/2 flex -translate-x-1/2 shrink-0 items-center gap-2.5 px-2 lg:static lg:translate-x-0 lg:ps-3">
              <BrandMark className="h-6" />
              <span className={`${D} text-2xl font-bold leading-none`}>wafi</span>
            </Link>

            <nav aria-label="التنقل الرئيسي" className="ms-4 hidden items-center gap-1 lg:flex">
              {NAV.map((item) => {
                const active = item.match(pathname)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    style={hue(item.color)}
                    aria-current={active ? 'page' : undefined}
                    className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active
                        ? 'bg-[var(--soft)] text-[var(--deep)]'
                        : 'text-foreground/65 hover:bg-foreground/5 hover:text-foreground'
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>

            {/* بحث للشاشات الواسعة */}
            <form onSubmit={submitSearch} role="search" className="relative ms-auto hidden xl:block">
              <label htmlFor="header-search" className="sr-only">
                ابحث في المنتجات
              </label>
              <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                id="header-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث عن منتج"
                className="h-10 w-52 rounded-full bg-foreground/5 ps-10 pe-4 text-sm outline-none transition-[width,background-color] duration-300 placeholder:text-muted-foreground focus:w-72 focus:bg-foreground/[0.07] focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
              />
            </form>

            <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1 lg:static lg:ms-auto lg:translate-y-0 xl:ms-2">
              {guest && (
                <Link
                  href="/login"
                  className="hidden rounded-full px-4 py-2 text-sm font-semibold text-foreground/70 transition-colors hover:bg-foreground/5 hover:text-foreground lg:inline-flex"
                >
                  تسجيل الدخول
                </Link>
              )}
              {guest && (
                <Link
                  href="/signup"
                  className="hidden h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-md shadow-black/10 transition hover:opacity-90 lg:inline-flex"
                >
                  إنشاء حساب
                </Link>
              )}

              <button
                type="button"
                onClick={toggleDarkMode}
                  className={`${ICON_BTN} hidden lg:grid`}
                aria-label={darkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
              >
                {darkMode ? <Sun className="size-5" /> : <Moon className="size-5" />}
              </button>

              {member && (
                <Link href="/profile" className={`${ICON_BTN} hidden lg:grid`} aria-label="الملف الشخصي">
                  <UserRound className="size-5" />
                </Link>
              )}

              <Link
                href="/cart"
                style={hue(1)}
                className={`${ICON_BTN} relative`}
                aria-label={cartCount > 0 ? `السلة، ${cartCount} منتجات` : 'السلة'}
              >
                <ShoppingBag className="size-5" />
                {cartCount > 0 && (
                  <span className="absolute -end-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--deep)] px-1 text-[10px] font-bold leading-none text-[var(--soft)] ring-2 ring-background">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </Link>
            </div>
          </div>

          {/* قائمة الهاتف واللوحي */}
          {open && (
            <nav
              id="mobile-menu"
              aria-label="القائمة"
              className="absolute inset-x-3 top-full mt-2 rounded-3xl border bg-background/95 p-2 shadow-xl backdrop-blur-xl animate-in fade-in duration-200 motion-reduce:animate-none lg:hidden"
            >
              <form onSubmit={submitSearch} role="search" className="relative p-1">
                <label htmlFor="menu-search" className="sr-only">
                  ابحث في المنتجات
                </label>
                <Search className="pointer-events-none absolute start-5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <input
                  id="menu-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث عن منتج"
                  className="h-11 w-full rounded-full bg-foreground/5 ps-11 pe-4 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                />
              </form>

              <ul className="mt-1">
                {MENU.map(({ href, label, Icon, color }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      style={hue(color)}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 rounded-2xl p-2.5 text-sm font-semibold transition-colors hover:bg-foreground/5"
                    >
                      <span className="grid size-9 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5">
                        <Icon className="size-4" />
                      </span>
                      {label}
                    </Link>
                  </li>
                ))}
                {member && (
                  <li>
                    <Link
                      href="/profile"
                      style={hue(4)}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-3 rounded-2xl p-2.5 text-sm font-semibold transition-colors hover:bg-foreground/5"
                    >
                      <span className="grid size-9 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5">
                        <UserRound className="size-4" />
                      </span>
                      الملف الشخصي
                    </Link>
                  </li>
                )}
                <li>
                  <button
                    type="button"
                    onClick={toggleDarkMode}
                    className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-sm font-semibold transition-colors hover:bg-foreground/5"
                  >
                    <span className="grid size-9 place-items-center rounded-full bg-foreground/5 text-foreground ring-1 ring-black/5">
                      {darkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
                    </span>
                    {darkMode ? 'الوضع الفاتح' : 'الوضع الداكن'}
                  </button>
                </li>
              </ul>

              {guest && (
                <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2 p-1 pt-2">
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="grid h-11 place-items-center rounded-full border text-sm font-semibold hover:bg-foreground/5"
                  >
                    تسجيل الدخول
                  </Link>
                  <Link
                    href="/signup"
                    onClick={() => setOpen(false)}
                    className="grid h-11 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-md shadow-black/10"
                  >
                    إنشاء حساب
                  </Link>
                </div>
              )}
            </nav>
          )}
        </div>
      </header>
    </>
  )
}

/* ================================== الفوتر ================================== */

const FOOTER_COLUMNS = [
  {
    title: 'تسوق',
    color: 0,
    links: [
      { href: '/products', label: 'تسوق الآن' },
      { href: '/orders', label: 'طلباتي' },
      { href: '/profile', label: 'حسابي' },
    ],
  },
  {
    title: 'مساعدة',
    color: 1,
    links: [
      { href: '/shipping', label: 'الشحن' },
      { href: '/returns', label: 'الإرجاع' },
      { href: '/faq', label: 'الأسئلة الشائعة' },
    ],
  },
  {
    title: 'قانوني',
    color: 3,
    links: [
      { href: '/privacy', label: 'الخصوصية' },
      { href: '/terms', label: 'الشروط' },
    ],
  },
]

// ست ارتفاعات تتكرر: أفق من الأقواس يصعد من حافة الفوتر السفلية
const ARCH_HEIGHTS = [
  'h-10 sm:h-16 lg:h-20',
  'h-16 sm:h-24 lg:h-32',
  'h-12 sm:h-20 lg:h-24',
  'h-20 sm:h-28 lg:h-36',
  'h-14 sm:h-20 lg:h-28',
  'h-16 sm:h-24 lg:h-32',
]

export function Footer() {
  const year = new Intl.NumberFormat('ar-SA', { useGrouping: false }).format(new Date().getFullYear())

  return (
    <footer className="mx-auto mt-16 max-w-7xl px-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:mt-20 md:pb-8 lg:px-8">
      <div
        className="relative overflow-hidden rounded-[2rem] border bg-card sm:rounded-[2.75rem]"
        style={{
          backgroundImage:
            'radial-gradient(45% 60% at 92% 0%, var(--butter-soft), transparent 70%), radial-gradient(50% 60% at 4% 100%, var(--sky-soft), transparent 70%)',
        }}
      >
        <div className="grid gap-10 p-7 sm:p-10 lg:grid-cols-[1.1fr_1.4fr] lg:gap-16 lg:p-14">
          {/* الهوية والنشرة */}
          <div>
            <Link href="/" aria-label="wafi، الصفحة الرئيسية" className="inline-flex items-center gap-3">
              <BrandMark className="h-9" />
              <span className={`${D} text-3xl font-bold leading-none`}>wafi</span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-7 text-foreground/70">
              كل ما تحب، في مكان واحد. تجربة تسوق هادئة ومختارة بعناية.
            </p>
            <Newsletter />
          </div>

          {/* الروابط */}
          <nav
            aria-label="روابط المتجر"
            className="grid grid-cols-[repeat(2,minmax(0,1fr))] content-start gap-x-6 gap-y-9 sm:grid-cols-[repeat(3,minmax(0,1fr))]"
          >
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.title} style={hue(col.color)}>
                <h3 className={`${D} flex items-center gap-2 text-lg font-bold`}>
                  <span aria-hidden className="size-2.5 rounded-full bg-[var(--deep)]" />
                  {col.title}
                </h3>
                <ul className="mt-4 space-y-3">
                  {col.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="text-sm text-foreground/70 decoration-[var(--deep)] decoration-2 underline-offset-8 transition-colors hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            <a
              href="https://wa.me/"
              target="_blank"
              rel="noreferrer"
              style={hue(0)}
              className="col-span-full inline-flex w-fit items-center gap-2.5 rounded-full bg-[var(--soft)] px-5 py-3 text-sm font-bold text-[var(--deep)] ring-1 ring-black/5 transition hover:shadow-md hover:shadow-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Phone className="size-4" aria-hidden />
              تواصل معنا عبر واتساب
            </a>
          </nav>
        </div>

        <p className="mx-7 border-t border-foreground/10 py-5 text-xs text-muted-foreground sm:mx-10 lg:mx-14">
          © {year} wafi. جميع الحقوق محفوظة.
        </p>

        {/* أفق الأقواس */}
        <div aria-hidden className="flex items-end gap-2 px-7 sm:gap-3 sm:px-10 lg:px-14">
          {Array.from({ length: 12 }).map((_, i) => (
            <span
              key={i}
              style={hue(i)}
              className={`flex-1 rounded-t-full bg-[var(--soft)] ring-1 ring-black/5 ${ARCH_HEIGHTS[i % ARCH_HEIGHTS.length]} ${
                i >= 6 ? 'hidden sm:block' : ''
              }`}
            />
          ))}
        </div>
      </div>
    </footer>
  )
}

function Newsletter() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const { isAuthenticated, authReady, signInStep } = useStore()
  const router = useRouter()

  if (!authReady || isAuthenticated) return null

  return (
    <form
      className="mt-7 max-w-md"
      onSubmit={async (e) => {
        e.preventDefault()
        const trimmedEmail = email.trim()
        if (!trimmedEmail.includes('@')) {
          toast.error('يرجى إدخال بريد إلكتروني صحيح')
          return
        }

        setBusy(true)
        try {
          const { data, error } = await supabaseClient.rpc('user_exists_by_email', {
            p_email: trimmedEmail,
          })

          if (error) {
            toast.error('تعذر التحقق، حاول لاحقاً')
            return
          }

          if (data === true) {
            const result = await signInStep(trimmedEmail)
            if (result.success) {
              router.push(`/login?email=${encodeURIComponent(trimmedEmail)}&step=otp`)
            } else {
              toast.error(result.message)
            }
          } else if (data === false) {
            router.push(`/signup?email=${encodeURIComponent(trimmedEmail)}`)
          }
        } catch {
          toast.error('تعذر التحقق، حاول لاحقاً')
        } finally {
          setBusy(false)
        }
      }}
    >
      <Label htmlFor="footer-email" className="mb-2.5 block text-sm font-semibold">
        كن أول من يعرف بالعروض الجديدة
      </Label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="footer-email"
          type="email"
          required
          dir="ltr"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@example.com"
          className="h-12 flex-1 rounded-full border-0 bg-background/80 px-5 text-base sm:text-sm"
        />
        <Button type="submit" size="lg" className="h-12 rounded-full px-8" disabled={busy}>
          {busy ? 'جارٍ التحقق...' : 'اشترك'}
        </Button>
      </div>
    </form>
  )
}

/* ============================ بقية المكونات (بدون تغيير) ============================ */

export function ProductCard({ product }: { product: Product }) {
  const { addToCart, isAuthenticated, isWishlisted, toggleWishlist } = useStore()
  const router = useRouter()

  // العرض التلقائي يظهر مباشرة على المنتج (بدون كود)
  const finalPrice = offerPrice(product.price, product.offer)
  const hasOfferDiscount = Boolean(product.offer && product.offer.type === 'percent' && finalPrice < product.price)

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    const was = isWishlisted(product.id)
    toggleWishlist(product)
    toast.success(was ? 'تم الحذف' : 'تمت الإضافة ✓')
  }

  return (
    <article className="group glass relative overflow-hidden rounded-3xl transition duration-300 hover:-translate-y-1 hover:shadow-lg">
      <Link href={`/products/${product.id}`} className="relative block aspect-square overflow-hidden bg-muted/50">
        <img
          src={product.image || 'https://via.placeholder.com/300'}
          alt={product.name}
          className={`size-full object-cover transition duration-500 group-hover:scale-105 ${product.stock === 0 ? 'opacity-50' : ''}`}
        />
        {product.stock === 0 && (
          <span className="absolute right-3 top-3 rounded-full bg-red-100 px-3 py-1 text-[11px] font-semibold text-red-600">
            غير متاح
          </span>
        )}
        {product.stock !== 0 && product.offer && (
          <OfferBadge offer={product.offer} className="absolute right-3 top-3 shadow-sm" />
        )}
        {product.stock !== 0 && !product.offer && product.badge && (
          <span className="absolute right-3 top-3 rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground">
            {product.badge}
          </span>
        )}
        <button
          type="button"
          onClick={handleWishlist}
          className="absolute left-3 top-3 grid size-10 place-items-center rounded-full bg-white/90 shadow-sm backdrop-blur transition hover:scale-105"
          aria-label={isWishlisted(product.id) ? 'إزالة من الأفضليات' : 'إضافة إلى الأفضليات'}
        >
          <Heart className={`size-5 ${isWishlisted(product.id) ? 'fill-[#FF0000] text-[#FF0000]' : 'text-[#D1D5DB]'}`} />
        </button>
        <button
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            if (!isAuthenticated) {
              router.push(`/login?next=/products`)
              return
            }
            addToCart(product)
          }}
          className="absolute bottom-3 left-3 grid size-10 place-items-center rounded-full bg-white/90 text-primary shadow-sm backdrop-blur transition hover:bg-primary hover:text-primary-foreground"
          aria-label="أضف إلى السلة"
        >
          <ShoppingBag className="size-4" />
        </button>
      </Link>
      <div className="p-4">
        <div className="mb-1 text-xs text-muted-foreground">{product.category}</div>
        <Link href={`/products/${product.id}`} className="line-clamp-1 font-semibold hover:text-primary">
          {product.name}
        </Link>
        <div className="mt-3 flex items-center justify-between">
          <div>
            <span className="font-bold text-primary">{product.stock !== 0 && formatPrice(finalPrice)}</span>
            {(hasOfferDiscount || product.oldPrice) && (
              <del className="mr-2 text-xs text-muted-foreground">
                {formatPrice(hasOfferDiscount ? product.price : (product.oldPrice as number))}
              </del>
            )}
          </div>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Star className="size-3.5 fill-amber-400 text-amber-400" />{product.rating}
          </span>
        </div>
      </div>
    </article>
  )
}

export function SectionTitle({ title, action = 'عرض الكل', href = '/products' }: { title: string; action?: string; href?: string }) { return <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-6"><div className="min-w-0"><div className="mb-1 text-[11px] font-semibold orders-widest text-primary sm:mb-2 sm:text-xs">اختيارات wafi</div><h2 className="text-xl font-bold orders-tight sm:text-2xl md:text-3xl">{title}</h2></div><Link href={href} className="shrink-0 flex items-center gap-1 text-xs font-medium text-primary hover:gap-2 sm:text-sm">{action}<ArrowLeft className="size-4" /></Link></div> }

export { Search, ShoppingBag, UserRound, ArrowLeft, Truck, ShieldCheck, Heart, ChevronLeft, Star, Plus, Minus, Trash2, Check, MapPin, Phone, CreditCard, Upload, Package, Clock3, CircleCheck, formatPrice, useStore }