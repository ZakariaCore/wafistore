'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { El_Messiri } from 'next/font/google'
import { ArrowLeft, CircleCheck, CreditCard, MapPin, Package, Printer, Receipt, Truck } from 'lucide-react'
import { useStore } from '@/context/store-context'
import { supabaseClient } from '@/lib/supabase-client'
import { formatPrice } from '@/lib/utils'
import { hue } from '@/components/store-layout'
import { Button } from '@/components/ui/button'
import { SectionTitle } from '@/components/section-title'
import './print.css'

/* ------------------------------- الخطوط ------------------------------- */

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const fmt = (n: number) => n.toLocaleString('ar-SA')

type OrderItem = {
  id: string
  product_name: string
  unit_price: number | string
  quantity: number
  line_total: number | string
}

type Order = {
  id: string
  order_number: string | number
  status: string
  created_at: string
  delivered_at: string | null
  customer_confirmed_at: string | null
  customer_name: string | null
  customer_phone: string | null
  notes: string | null
  delivery_province: string | null
  delivery_street: string | null
  payment_method: string | null
  subtotal: number | string
  discount_amount: number | string | null
  promo_code: string | null
  shipping_fee: number | string
  total: number | string
  order_items: OrderItem[]
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })
}

function orderStatus(status: string): string {
  const labels: Record<string, string> = {
    pending: 'قيد التجهيز',
    processing: 'قيد التجهيز',
    shipped: 'قيد الشحن',
    out_for_delivery: 'قيد الشحن',
    delivered: 'تم التسليم',
    completed: 'مكتمل',
    cancelled: 'ملغاة',
  }
  return labels[status] ?? status
}

/* لون الحالة: نفس ألوان صفحة الطلبات */
function statusHue(status: string): number {
  if (status === 'shipped' || status === 'out_for_delivery') return 4
  if (status === 'delivered' || status === 'completed') return 0
  if (status === 'cancelled') return 5
  return 2
}

function InvoiceSkeleton() {
  return (
    <div className="space-y-6" aria-label="جارٍ تحميل الفاتورة" aria-busy="true">
      <div className="h-44 animate-pulse rounded-[2rem] bg-muted" />
      <div className="grid gap-6 md:grid-cols-2">
        <div className="h-60 animate-pulse rounded-[1.75rem] bg-muted" />
        <div className="h-60 animate-pulse rounded-[1.75rem] bg-muted" />
        <div className="h-72 animate-pulse rounded-[1.75rem] bg-muted md:col-span-2" />
      </div>
    </div>
  )
}

export default function OrderDetailsPage() {
  const { id } = useParams<{ id: string }>()
  const { authReady } = useStore()
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!authReady || !id) return

    let active = true
    const loadOrder = async () => {
      setLoading(true)
      setMessage('')
      setOrder(null)

      try {
        const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession()
        if (sessionError) throw sessionError
        if (!sessionData.session) {
          if (active) setMessage('يرجى تسجيل الدخول لعرض الفاتورة.')
          return
        }

        const { data, error } = await supabaseClient
          .from('orders')
          .select(
            'id, order_number, status, created_at, delivered_at, customer_confirmed_at, customer_name, customer_phone, notes, delivery_province, delivery_street, payment_method, subtotal, discount_amount, promo_code, shipping_fee, total, order_items(id, product_name, unit_price, quantity, line_total)'
          )
          .eq('id', id)
          .maybeSingle()

        if (error) throw error
        if (!active) return
        if (!data) {
          setMessage('الطلب غير موجود.')
          return
        }
        setOrder(data as unknown as Order)
      } catch (error) {
        console.error('[order invoice] failed to load:', error)
        if (active) setMessage('تعذر تحميل الفاتورة. يرجى المحاولة مرة أخرى.')
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadOrder()
    return () => {
      active = false
    }
  }, [id, authReady, reloadKey])

  async function confirmDelivery() {
    if (!id) return
    setConfirming(true)
    setMessage('')
    try {
      const { error } = await supabaseClient.rpc('confirm_delivery', { p_order_id: id })
      if (error) {
        setMessage('تعذر تأكيد استلام الطلب. يرجى المحاولة مرة أخرى.')
        return
      }
      setReloadKey((key) => key + 1)
    } catch (error) {
      console.error('[order invoice] failed to confirm delivery:', error)
      setMessage('تعذر تأكيد استلام الطلب. يرجى المحاولة مرة أخرى.')
    } finally {
      setConfirming(false)
    }
  }

  const address = [order?.delivery_province, order?.delivery_street].filter(Boolean).join('، ') || '—'
  const paymentMethod = order?.payment_method === 'bank' ? 'تحويل بنكي' : 'الدفع عند الاستلام'
  const hasDiscount = Number(order?.discount_amount ?? 0) > 0

  return (
    <main className="invoice-page overflow-x-clip !px-0 !pt-0">
      <div className="mx-auto max-w-5xl px-4 pb-16 pt-4 sm:pt-6 lg:px-8">
        <div className="mb-5 flex items-center justify-between gap-3 print:hidden">
          <Link
            href="/orders"
            className={`inline-flex items-center gap-2 rounded-full px-1 py-1 text-sm font-bold underline decoration-accent decoration-2 underline-offset-8 hover:text-primary ${FOCUS}`}
          >
            <ArrowLeft className="size-4 rotate-180" aria-hidden="true" />
            العودة إلى طلباتي
          </Link>
          {order && (
            <button
              type="button"
              onClick={() => window.print()}
              className={`inline-flex h-11 items-center gap-2 rounded-full border bg-card px-5 text-sm font-semibold hover:bg-foreground/5 ${FOCUS}`}
            >
              <Printer className="size-4" aria-hidden="true" />
              طباعة الفاتورة
            </button>
          )}
        </div>

        {loading ? (
          <InvoiceSkeleton />
        ) : !order ? (
          <section className="invoice-section rounded-[2rem] border border-dashed px-6 py-16 text-center sm:py-20">
            <div aria-hidden className="mx-auto flex h-20 items-end justify-center gap-2.5">
              {['h-12', 'h-20', 'h-14'].map((h, i) => (
                <span
                  key={i}
                  style={hue([2, 4, 0][i])}
                  className={`${h} w-10 rounded-t-full border-2 border-b-0 border-[var(--deep)]/25 bg-[var(--soft)]`}
                />
              ))}
            </div>
            <p role="status" className={`${D} mt-8 text-2xl font-bold`}>
              {message || 'الطلب غير موجود.'}
            </p>
            <div className="flex justify-center">
              {message.includes('تسجيل الدخول') && (
                <Button nativeButton={false} render={<Link href="/login" />} size="lg" className="mt-6 h-12 rounded-full px-8 shadow-md shadow-black/10">
                  تسجيل الدخول
                </Button>
              )}
              {message.startsWith('تعذر تحميل') && (
                <Button size="lg" onClick={() => setReloadKey((key) => key + 1)} className="mt-6 h-12 rounded-full px-8 shadow-md shadow-black/10">
                  إعادة المحاولة
                </Button>
              )}
            </div>
          </section>
        ) : (
          <>
            {/* ============================== الترويسة ============================== */}
            <header
              className="invoice-heading invoice-hero invoice-section relative mb-6 overflow-hidden rounded-[2rem] border sm:rounded-[2.75rem]"
              style={{
                backgroundImage:
                  'radial-gradient(55% 90% at 10% 0%, var(--mint-soft), transparent 70%), radial-gradient(45% 80% at 90% 10%, var(--coral-soft), transparent 70%), radial-gradient(50% 90% at 70% 100%, var(--lilac-soft), transparent 70%)',
              }}
            >
              <div aria-hidden className="invoice-arches pointer-events-none absolute bottom-0 end-10 hidden items-end gap-3 md:flex">
                {['h-20 w-12', 'h-32 w-12', 'h-24 w-12'].map((size, i) => (
                  <span key={i} style={hue([2, 4, 0][i])} className={`${size} rounded-t-full bg-[var(--soft)] ring-1 ring-black/5`} />
                ))}
              </div>
              <div className="relative flex flex-wrap items-start justify-between gap-6 p-6 sm:p-10">
                <div>
                  <p className={`${D} text-2xl font-bold lowercase tracking-wide text-primary`}>wafi</p>
                  <h1 className={`${D} mt-3 text-4xl font-bold leading-tight sm:text-5xl`}>فاتورة</h1>
                  <p className="mt-3 text-sm text-foreground/70">
                    رقم الطلب: <b className="font-bold tabular-nums text-foreground">ORD-{order.order_number}</b>
                  </p>
                  <p className="mt-1 text-sm text-foreground/70">التاريخ: {formatDate(order.created_at)}</p>
                </div>
                <span
                  style={hue(statusHue(order.status))}
                  className="rounded-full bg-[var(--soft)] px-4 py-2 text-sm font-bold text-[var(--deep)] ring-1 ring-black/5"
                >
                  {orderStatus(order.status)}
                </span>
              </div>
            </header>

            <div className="grid gap-6 md:grid-cols-2">
              {/* ============================== العميل ============================== */}
              <section className="invoice-section rounded-[1.75rem] border bg-card p-6 sm:p-8">
                <SectionTitle color={4} Icon={Package}>
                  معلومات العميل
                </SectionTitle>
                <dl className="space-y-4 text-sm">
                  <div>
                    <dt className="text-xs font-semibold text-muted-foreground">الاسم</dt>
                    <dd className="mt-1 font-bold">{order.customer_name || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-muted-foreground">الهاتف</dt>
                    <dd dir="ltr" className="mt-1 text-right font-bold tabular-nums">
                      {order.customer_phone || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-muted-foreground">عنوان التوصيل</dt>
                    <dd className="mt-1 flex items-start gap-2 font-bold">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>{address}</span>
                    </dd>
                  </div>
                  {order.notes && (
                    <div>
                      <dt className="text-xs font-semibold text-muted-foreground">ملاحظات</dt>
                      <dd className="mt-1 font-bold">{order.notes}</dd>
                    </div>
                  )}
                </dl>
              </section>

              {/* ============================== الملخص ============================== */}
              <section className="invoice-section rounded-[1.75rem] border bg-card p-6 sm:p-8">
                <SectionTitle color={3} Icon={Receipt}>
                  ملخص الفاتورة
                </SectionTitle>
                <dl className="space-y-3 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">المجموع الفرعي</dt>
                    <dd className="font-semibold tabular-nums">{formatPrice(order.subtotal)}</dd>
                  </div>
                  {hasDiscount && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">
                        الخصم{order.promo_code ? ` (${order.promo_code})` : ''}
                      </dt>
                      <dd style={hue(0)} className="font-bold tabular-nums text-[var(--deep)]">
                        -{formatPrice(order.discount_amount)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">الشحن</dt>
                    <dd className="font-semibold tabular-nums">
                      {Number(order.shipping_fee) === 0 ? 'مجاني' : formatPrice(order.shipping_fee)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4 border-t pt-4">
                    <dt className="font-bold">الإجمالي</dt>
                    <dd className={`${D} text-3xl font-bold tabular-nums`}>{formatPrice(order.total)}</dd>
                  </div>
                  <div className="flex items-center gap-2 border-t pt-4">
                    <CreditCard className="size-4 text-muted-foreground" aria-hidden="true" />
                    <dt className="text-muted-foreground">طريقة الدفع</dt>
                    <dd className="ms-auto font-bold">{paymentMethod}</dd>
                  </div>
                </dl>
              </section>

              {/* ============================== المنتجات ============================== */}
              <section className="invoice-section rounded-[1.75rem] border bg-card p-6 sm:p-8 md:col-span-2">
                <SectionTitle color={0} Icon={Package}>
                  المنتجات
                </SectionTitle>
                <div className="hidden md:block">
                  <table className="w-full text-right text-sm">
                    <thead className="border-b text-xs text-muted-foreground">
                      <tr>
                        <th className="pb-3 font-semibold">المنتج</th>
                        <th className="pb-3 font-semibold">الكمية</th>
                        <th className="pb-3 font-semibold">سعر الوحدة</th>
                        <th className="pb-3 font-semibold">الإجمالي</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {(order.order_items || []).map((item) => (
                        <tr key={item.id}>
                          <td className="py-4 font-bold">{item.product_name}</td>
                          <td className="py-4 tabular-nums">{fmt(item.quantity)}</td>
                          <td className="py-4 tabular-nums">{formatPrice(item.unit_price)}</td>
                          <td className="py-4 font-bold tabular-nums">{formatPrice(item.line_total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="space-y-3 md:hidden">
                  {(order.order_items || []).map((item, i) => (
                    <li key={item.id} style={hue(i)} className="rounded-3xl bg-[var(--soft)] p-4 text-[var(--deep)]">
                      <h3 className="font-bold text-foreground">{item.product_name}</h3>
                      <div className="mt-2 flex justify-between gap-3 text-sm">
                        <span className="tabular-nums">
                          {fmt(item.quantity)} × {formatPrice(item.unit_price)}
                        </span>
                        <span className="font-bold tabular-nums text-foreground">{formatPrice(item.line_total)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            {/* ============================== تأكيد الاستلام ============================== */}
            <section className="invoice-section mt-6 rounded-[1.75rem] border bg-card p-6 sm:p-8">
              {order.customer_confirmed_at ? (
                <p style={hue(0)} className="flex items-center gap-3 font-bold text-[var(--deep)]">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--soft)]">
                    <CircleCheck className="size-5" aria-hidden="true" />
                  </span>
                  تم تأكيد الاستلام بتاريخ {formatDate(order.customer_confirmed_at)}
                </p>
              ) : order.status === 'delivered' ? (
                <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
                  <p className="text-sm leading-7 text-muted-foreground">وصلك الطلب؟ أكّد الاستلام لإغلاقه.</p>
                  <Button size="lg" onClick={confirmDelivery} disabled={confirming} className="h-12 gap-2 rounded-full px-7 shadow-md shadow-black/10 disabled:opacity-60">
                    <CircleCheck className="size-5" aria-hidden="true" />
                    {confirming ? 'جارٍ تأكيد الاستلام...' : 'تم استلام الطلب'}
                  </Button>
                </div>
              ) : (
                <p style={hue(2)} className="flex items-center gap-3 text-sm font-semibold text-[var(--deep)]">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--soft)]">
                    <Truck className="size-5" aria-hidden="true" />
                  </span>
                  الطلب ما زال قيد التجهيز أو الشحن
                </p>
              )}
              {message && (
                <p
                  role="alert"
                  style={hue(5)}
                  className="mt-4 rounded-2xl bg-[var(--soft)] px-4 py-3 text-sm font-semibold leading-6 text-[var(--deep)]"
                >
                  {message}
                </p>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  )
}
