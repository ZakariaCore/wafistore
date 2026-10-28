'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { El_Messiri } from 'next/font/google'
import { Button } from '@/components/ui/button'
import { hue } from '@/components/store-layout'
import { useStore } from '@/context/store-context'

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

export function CheckoutExitGuard({ active }: { active: boolean }) {
  const router = useRouter()
  const { clearCart } = useStore()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState<string | null>(null)
  const allowLeave = useRef(false)

  const navigate = (target: string) => {
    if (target === '__back__') {
      window.history.go(-2)
    } else {
      router.push(target)
    }
  }

  useEffect(() => {
    if (!active) return

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!allowLeave.current) {
        event.preventDefault()
        event.returnValue = ''
      }
    }

    const handleClick = (e: MouseEvent) => {
      const anchor = (e.target as Element).closest('a[href]') as HTMLAnchorElement | null
      if (!anchor || anchor.target === '_blank' || allowLeave.current) return
      const url = new URL(anchor.href)
      if (url.origin !== window.location.origin) return
      if (url.pathname === '/checkout') return
      e.preventDefault()
      e.stopPropagation()
      setPending(url.pathname + url.search + url.hash)
      setOpen(true)
    }

    const handlePopState = () => {
      if (allowLeave.current) return
      window.history.pushState({ wafiGuard: true }, '', window.location.href)
      setPending('__back__')
      setOpen(true)
    }

    window.history.pushState({ wafiGuard: true }, '', window.location.href)

    window.addEventListener('beforeunload', handleBeforeUnload)
    document.addEventListener('click', handleClick, true)
    window.addEventListener('popstate', handlePopState)

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      document.removeEventListener('click', handleClick, true)
      window.removeEventListener('popstate', handlePopState)
    }
  }, [active])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-foreground/20 p-4 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="exit-title" dir="rtl">
      <div className="w-full max-w-sm rounded-[2rem] border bg-card p-7 shadow-2xl shadow-black/10 animate-in fade-in zoom-in-95 duration-200 motion-reduce:animate-none">
        <h2 id="exit-title" className={`${D} text-xl font-bold text-center`}>لديك منتجات في سلتك</h2>
        <p className="text-center text-sm leading-7 text-muted-foreground">هل تريد الاحتفاظ بالسلة للمتابعة لاحقاً، أم إلغاءها؟</p>
        <div className="flex flex-col gap-2">
          <Button
            type="button"
            style={hue(0)}
            onClick={() => {
              setOpen(false)
              setPending(null)
            }}
            className="mt-6 h-12 w-full rounded-full shadow-md shadow-black/10 bg-[var(--deep)] text-white hover:opacity-90"
          >
            البقاء في صفحة الدفع
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              allowLeave.current = true
              setOpen(false)
              navigate(pending ?? '/')
            }}
            className="mt-2 h-12 w-full rounded-full"
          >
            الاحتفاظ بالسلة والخروج
          </Button>
          <button
            type="button"
            onClick={async () => {
              allowLeave.current = true
              await clearCart()
              setOpen(false)
              navigate(pending ?? '/')
            }}
            className="mt-3 w-full py-2 text-sm font-semibold text-destructive hover:underline underline-offset-4"
          >
            إلغاء السلة والخروج
          </button>
        </div>
      </div>
    </div>
  )
}
