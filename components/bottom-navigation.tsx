'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Grid2X2, Home, Search, ShoppingCart, User } from 'lucide-react'
import { useStore } from '@/context/store-context'
import { hue } from '@/components/store-layout'

// الترتيب بحسب اتجاه RTL: الرئيسية أقصى اليمين، وحسابي أقصى اليسار
const items = [
  { href: '/', label: 'الرئيسية', icon: Home, match: (p: string) => p === '/' },
  { href: '/products?categories=all', label: 'الفئات', icon: Grid2X2, match: () => false },
  { href: '/products', label: 'البحث', icon: Search, match: (p: string) => p.startsWith('/products') },
  { href: '/cart', label: 'السلة', icon: ShoppingCart, match: (p: string) => p.startsWith('/cart') },
  { href: '/profile', label: 'حسابي', icon: User, match: (p: string) => p.startsWith('/profile') },
]

export function BottomNavigation() {
  const pathname = usePathname()
  const { cartCount, isAuthenticated, authReady } = useStore()

  return (
    <nav
      aria-label="التنقل الرئيسي للموبايل"
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-50 md:hidden"
    >
      <div className="mx-auto flex max-w-md items-center justify-between rounded-full border bg-background/85 p-1.5 shadow-lg shadow-black/10 backdrop-blur-xl">
        {items.map(({ href, label, icon: Icon, match }, i) => {
          const active = match(pathname)
          const targetHref = label === 'حسابي'
            ? authReady && isAuthenticated
              ? '/profile'
              : '/login?next=/profile'
            : href
          return (
            <Link
              key={label}
              href={targetHref}
              style={hue(i)}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              className={`flex h-11 items-center justify-center gap-1.5 rounded-full transition-[background-color,padding] duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none ${
                active ? 'bg-[var(--soft)] px-3.5 text-[var(--deep)]' : 'w-11 text-foreground/60 active:scale-95'
              }`}
            >
              <span className="relative">
                <Icon className="size-5" strokeWidth={active ? 2.4 : 2} />
                {label === 'السلة' && cartCount > 0 && (
                  <span className="absolute -end-2 -top-2 grid h-4 min-w-4 place-items-center rounded-full bg-[var(--deep)] px-1 text-[9px] font-bold leading-none text-[var(--soft)] ring-2 ring-background">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </span>
              {active && (
                <span className="text-xs font-bold animate-in fade-in duration-300 motion-reduce:animate-none">{label}</span>
              )}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

export default BottomNavigation