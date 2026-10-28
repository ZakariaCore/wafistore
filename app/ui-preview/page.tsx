'use client'

import dynamic from 'next/dynamic'
import { useState } from 'react'
import { El_Messiri } from 'next/font/google'
import { Heart, MapPin, ShoppingCart } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { hue } from '@/components/store-layout'
import { useStore } from '@/context/store-context'

const LocationPicker = dynamic(() => import('@/components/location-picker'), { ssr: false })

/* ------------------------------- الخطوط ------------------------------- */

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

/* ------------------------------- الألوان ------------------------------- */
/* نفس لوحة بقية الصفحات */
const PALETTE_CSS = `
.wafi-preview {
  --mint-soft: oklch(0.93 0.05 175);  --mint-deep: oklch(0.42 0.09 185);
  --coral-soft: oklch(0.92 0.06 45);  --coral-deep: oklch(0.5 0.15 35);
  --butter-soft: oklch(0.95 0.08 95); --butter-deep: oklch(0.48 0.1 80);
  --lilac-soft: oklch(0.93 0.05 300); --lilac-deep: oklch(0.44 0.13 300);
  --sky-soft: oklch(0.93 0.04 235);   --sky-deep: oklch(0.43 0.11 245);
  --rose-soft: oklch(0.93 0.05 10);   --rose-deep: oklch(0.48 0.15 10);
}
.dark .wafi-preview {
  --mint-soft: oklch(0.3 0.045 185);  --mint-deep: oklch(0.86 0.08 175);
  --coral-soft: oklch(0.3 0.05 40);   --coral-deep: oklch(0.86 0.09 45);
  --butter-soft: oklch(0.32 0.05 90); --butter-deep: oklch(0.88 0.09 95);
  --lilac-soft: oklch(0.3 0.05 300);  --lilac-deep: oklch(0.86 0.08 300);
  --sky-soft: oklch(0.3 0.045 240);   --sky-deep: oklch(0.86 0.07 235);
  --rose-soft: oklch(0.3 0.05 10);    --rose-deep: oklch(0.86 0.08 10);
}
`

type PickedLocation = { label: string; province: string; street: string }

export default function UiPreviewPage() {
  const { showToast } = useStore()
  const [locationOpen, setLocationOpen] = useState(false)
  const [pickedLocation, setPickedLocation] = useState<PickedLocation | null>(null)

  return (
    <main dir="rtl" className="wafi-preview overflow-x-clip !px-0 !pt-0">
      <style>{PALETTE_CSS}</style>

      <div className="mx-auto max-w-5xl px-4 pb-16 pt-4 sm:pt-6 lg:px-8">
        <header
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
            <h1 className={`${D} text-4xl font-bold leading-tight sm:text-5xl`}>معاينة النوافذ والإشعارات</h1>
            <p className="mt-3 max-w-md text-sm leading-7 text-foreground/70">
              افتح منتقي الموقع أو جرّب معاينة إشعارات المتجر.
            </p>
          </div>
        </header>

        <section aria-label="النوافذ والإشعارات" className="mt-8">
          <div className="grid gap-4 md:grid-cols-3">
            {/* منتقي الموقع */}
            <article style={hue(0)} className="flex flex-col items-start gap-5 rounded-[1.75rem] border bg-card p-6">
              <span className="grid size-12 place-items-center rounded-t-full rounded-b-xl bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5">
                <MapPin className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className={`${D} text-xl font-bold`}>تحديد موقع التوصيل</h2>
                <p className="mt-1.5 text-sm leading-6 text-muted-foreground">افتح الخريطة لاختيار موقع وعنوان.</p>
              </div>

              {pickedLocation && (
                <p
                  aria-live="polite"
                  className="w-full rounded-2xl bg-[var(--soft)] px-4 py-3 text-sm font-semibold leading-6 text-[var(--deep)]"
                >
                  {`${pickedLocation.label}: ${pickedLocation.province}، ${pickedLocation.street}`}
                </p>
              )}

              <Button type="button" onClick={() => setLocationOpen(true)} className="mt-auto h-11 rounded-full px-6">
                <MapPin className="size-4" aria-hidden="true" />
                فتح الخريطة
              </Button>
            </article>

            {/* إشعار السلة */}
            <article style={hue(1)} className="flex flex-col items-start gap-5 rounded-[1.75rem] border bg-card p-6">
              <span className="grid size-12 place-items-center rounded-t-full rounded-b-xl bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5">
                <ShoppingCart className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className={`${D} text-xl font-bold`}>إشعار السلة</h2>
                <p className="mt-1.5 text-sm leading-6 text-muted-foreground">اعرض رسالة إضافة منتج إلى السلة.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => showToast('تمت إضافة المنتج إلى السلة')}
                className="mt-auto h-11 rounded-full px-6"
              >
                <ShoppingCart className="size-4" aria-hidden="true" />
                عرض إشعار السلة
              </Button>
            </article>

            {/* إشعار المفضلة */}
            <article style={hue(5)} className="flex flex-col items-start gap-5 rounded-[1.75rem] border bg-card p-6">
              <span className="grid size-12 place-items-center rounded-t-full rounded-b-xl bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5">
                <Heart className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className={`${D} text-xl font-bold`}>إشعار المفضلة</h2>
                <p className="mt-1.5 text-sm leading-6 text-muted-foreground">اعرض رسالة إضافة منتج إلى المفضلة.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => showToast('تمت إضافة المنتج إلى المفضلة')}
                className="mt-auto h-11 rounded-full px-6"
              >
                <Heart className="size-4" aria-hidden="true" />
                عرض إشعار المفضلة
              </Button>
            </article>
          </div>
        </section>
      </div>

      {locationOpen && (
        <LocationPicker
          onClose={() => setLocationOpen(false)}
          onConfirm={(location) => setPickedLocation(location)}
        />
      )}
    </main>
  )
}