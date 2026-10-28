'use client'

import Link from 'next/link'
import { El_Messiri } from 'next/font/google'
import { ArrowLeft, Check, Clock3, Package, ShoppingBag, Truck, X } from 'lucide-react'
import { formatPrice } from '@/lib/utils'
import { hue } from '@/components/store-layout'
import { Button, buttonVariants } from '@/components/ui/button'
import { StateBlock } from '@/components/state-block'
import { useStore } from '@/context/store-context'
import { supabaseClient } from '@/lib/supabase-client'
import { useEffect, useState } from 'react'

/* ------------------------------- الخطوط ------------------------------- */

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const fmt = (n: number) => n.toLocaleString('ar-SA')

type OrderItem = { id: string; product_name: string; quantity: number; line_total: number }
type OrderRow = {
  id: string
  order_number: number | string
  status: string
  created_at: string
  total: number
  subtotal?: number | null
  discount_amount?: number | null
  shipping_fee?: number | null
  promo_code?: string | null
  payment_method?: string | null
  receipt_url?: string | null
  delivery_province?: string | null
  delivery_street?: string | null
  order_items: OrderItem[]
}

function mapStatus(raw: unknown): string {
  if (!raw) return 'قيد التحضير'
  const s = String(raw)
  const map: Record<string, string> = {
    pending: 'قيد التحضير',
    processing: 'قيد التحضير',
    shipped: 'قيد الشحن',
    delivered: 'تم التسليم',
    cancelled: 'ملغاة',
  }
  return map[s] ?? s
}

function formatDate(raw: unknown): string {
  if (!raw) return '—'
  try {
    const d = raw instanceof Date ? raw : new Date(String(raw))
    if (!Number.isFinite(d.getTime())) return String(raw)
    return d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })
  } catch {
    return String(raw)
  }
}

/* لون كل حالة من اللوحة، ويتكرر في العنوان والبطاقة والشارة */
const STATUS_HUE: Record<string, number> = {
  'قيد التحضير': 2, // زبدي
  'قيد الشحن': 4, // سماوي
  'تم التسليم': 0, // نعناعي
  'ملغاة': 5, // وردي
}
const statusHue = (status: string) => STATUS_HUE[status] ?? 3

function OrdersSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="جاري تحميل الطلبات">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 rounded-[1.75rem] border bg-card p-5">
          <div className="flex items-center gap-4">
            <div className="h-14 w-12 animate-pulse rounded-t-full rounded-b-xl bg-muted" />
            <div className="flex flex-col gap-2">
              <div className="h-4 w-32 animate-pulse rounded-full bg-muted" />
              <div className="h-3 w-48 animate-pulse rounded-full bg-muted" />
            </div>
          </div>
          <div className="h-6 w-20 animate-pulse rounded-full bg-muted" />
        </div>
      ))}
    </div>
  )
}

export default function OrdersPage() {
  const { isAuthenticated, authReady, currentUser } = useStore()
  const [orders, setOrders] = useState<OrderRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function loadOrders() {
      if (!authReady || !isAuthenticated) {
        setLoading(false)
        return
      }
      setLoading(true)
      setError(null)
      try {
        const { data: sessionData } = await supabaseClient.auth.getSession()
        const authUserId = sessionData.session?.user?.id
        if (!authUserId) { if (!cancelled) setLoading(false); return }

        const { data, error } = await supabaseClient
          .from('orders')
          .select(
            'id, order_number, status, created_at, total, subtotal, discount_amount, shipping_fee, promo_code, payment_method, receipt_url, delivery_province, delivery_street, order_items(id, product_name, quantity, line_total)'
          )
          .eq('user_id', authUserId)
          .order('created_at', { ascending: false })

        if (error) {
          console.error('[orders] فشل جلب الطلبات:', error)
          setError('تعذّر تحميل الطلبات، حاول مرة أخرى لاحقاً.')
          if (!cancelled) setOrders([])
          return
        }

        const mapped: OrderRow[] = (data ?? []).map((r: any) => ({
          id: String(r.id),
          order_number: r.order_number,
          status: mapStatus(r.status),
          created_at: r.created_at,
          total: Number(r.total ?? 0),
          subtotal: r.subtotal != null ? Number(r.subtotal) : null,
          discount_amount: r.discount_amount != null ? Number(r.discount_amount) : null,
          shipping_fee: r.shipping_fee != null ? Number(r.shipping_fee) : null,
          promo_code: r.promo_code ?? null,
          payment_method: r.payment_method ?? null,
          receipt_url: r.receipt_url ?? null,
          delivery_province: r.delivery_province ?? null,
          delivery_street: r.delivery_street ?? null,
          order_items: Array.isArray(r.order_items)
            ? r.order_items.map((i: any) => ({
                id: String(i.id),
                product_name: i.product_name || 'منتج',
                quantity: Number(i.quantity ?? 0),
                line_total: Number(i.line_total ?? 0),
              }))
            : [],
        }))

        if (!cancelled) setOrders(mapped)
      } catch (e) {
        console.error('[orders] فشل جلب الطلبات:', e instanceof Error ? e.message : String(e))
        setError('تعذّر تحميل الطلبات، حاول مرة أخرى لاحقاً.')
        if (!cancelled) setOrders([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void loadOrders()
    return () => {
      cancelled = true
    }
  }, [authReady, isAuthenticated])

  const current = orders.filter((o) => o.status === 'قيد التحضير')
  const inTransit = orders.filter((o) => o.status === 'قيد الشحن')
  const delivered = orders.filter((o) => o.status === 'تم التسليم')
  const cancelled = orders.filter((o) => o.status === 'ملغاة')
  const activeCount = current.length + inTransit.length

  if (!authReady)
    return <main className="mx-auto max-w-5xl px-4 py-12 lg:px-8" />

  const header = (subtitle: string) => (
    <section
      className="relative overflow-hidden rounded-[2rem] border sm:rounded-[2.75rem]"
      style={{
        backgroundImage:
          'radial-gradient(55% 90% at 10% 0%, var(--mint-soft), transparent 70%), radial-gradient(45% 80% at 90% 10%, var(--coral-soft), transparent 70%), radial-gradient(50% 90% at 70% 100%, var(--lilac-soft), transparent 70%)',
      }}
    >
      <div aria-hidden className="pointer-events-none absolute bottom-0 end-10 hidden items-end gap-3 md:flex">
        {['h-24 w-14', 'h-36 w-14', 'h-28 w-14'].map((size, i) => (
          <span key={i} style={hue([2, 4, 0][i])} className={`${size} rounded-t-full bg-[var(--soft)] ring-1 ring-black/5`} />
        ))}
      </div>
      <div className="relative p-6 sm:p-10 md:p-12">
        <h1 className={`${D} text-4xl font-bold leading-tight sm:text-5xl`}>طلباتي</h1>
        <p className="mt-3 max-w-md text-sm leading-7 text-foreground/70">{subtitle}</p>
      </div>
    </section>
  )

  if (!isAuthenticated)
    return (
      <main className="overflow-x-clip !px-0 !pt-0">
        <div className="mx-auto max-w-5xl px-4 pb-16 pt-4 sm:pt-6 lg:px-8">
          {header('تابع طلباتك الحالية وراجع مشترياتك السابقة.')}
          <StateBlock title="سجّل الدخول لعرض طلباتك" text="نحتاج حسابك لنعرض طلباتك وحالتها.">
            <Link href="/login" className={buttonVariants({ size: 'lg', className: 'mt-6 h-12 rounded-full px-8 shadow-md shadow-black/10' })}>
              تسجيل الدخول
            </Link>
          </StateBlock>
        </div>
      </main>
    )

  return (
    <main className="overflow-x-clip !px-0 !pt-0">
      <div className="mx-auto max-w-5xl px-4 pb-16 pt-4 sm:pt-6 lg:px-8">
        {header(
          !loading && orders.length > 0
            ? `${fmt(activeCount)} طلب قيد التنفيذ من أصل ${fmt(orders.length)}. اضغط على أي طلب لتتبّعه.`
            : 'تابع طلباتك الحالية وراجع مشترياتك السابقة بسهولة.'
        )}

        <div className="mt-8">
          {loading ? (
            <OrdersSkeleton />
          ) : error ? (
            <p
              role="alert"
              style={hue(5)}
              className="rounded-[1.75rem] bg-[var(--soft)] p-8 text-center text-sm font-semibold leading-7 text-[var(--deep)]"
            >
              {error}
            </p>
          ) : orders.length === 0 ? (
            <StateBlock title="لا توجد طلبات حتى الآن" text="أكمل أول طلب ليظهر هنا، وتتابع حالته خطوة بخطوة.">
              <Link href="/products" className={buttonVariants({ size: 'lg', className: 'mt-6 h-12 gap-2 rounded-full px-8 shadow-md shadow-black/10' })}>
                تصفح المنتجات
              </Link>
            </StateBlock>
          ) : (
            <div className="flex flex-col gap-12">
              <OrderGroup title="الطلبات الحالية" status="قيد التحضير" Icon={Clock3} orders={current} active />
              <OrderGroup title="قيد الشحن" status="قيد الشحن" Icon={Truck} orders={inTransit} active />
              <OrderGroup title="الطلبات المكتملة" status="تم التسليم" Icon={Check} orders={delivered} />
              <OrderGroup title="ملغاة" status="ملغاة" Icon={X} orders={cancelled} />
            </div>
          )}
        </div>
      </div>
    </main>
  )
}

/* -------------------------------- المكونات -------------------------------- */

function OrderGroup({
  title,
  status,
  Icon,
  orders,
}: {
  title: string
  status: string
  Icon: React.ComponentType<{ className?: string }>
  orders: OrderRow[]
  active?: boolean
}) {
  if (orders.length === 0) return null
  return (
    <section aria-label={title}>
      <h2 style={hue(statusHue(status))} className={`${D} mb-5 flex items-center gap-3 text-2xl font-bold sm:text-3xl`}>
        <span className="grid size-10 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5">
          <Icon className="size-5" />
        </span>
        {title}
        <span className="rounded-full bg-[var(--soft)] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[var(--deep)]">
          {fmt(orders.length)}
        </span>
      </h2>
      <ul className="grid gap-4">
        {orders.map((order) => (
          <li key={order.id}>
            <OrderCard order={order} />
          </li>
        ))}
      </ul>
    </section>
  )
}

const STAGES = ['التحضير', 'الشحن', 'التسليم']

function OrderCard({ order }: { order: OrderRow }) {
  const totalQty = order.order_items.reduce((sum, i) => sum + i.quantity, 0)
  const location = [order.delivery_street, order.delivery_province].filter(Boolean).join('، ') || '—'
  const isBank = order.payment_method === 'bank'
  const hasDiscount = Number(order.discount_amount ?? 0) > 0
  const active = order.status === 'قيد التحضير' || order.status === 'قيد الشحن'
  const stage = order.status === 'قيد التحضير' ? 1 : order.status === 'قيد الشحن' ? 2 : 3

  return (
    <Link
      href={`/orders/${order.id}/tracking`}
      style={hue(statusHue(order.status))}
      className={`group flex flex-col gap-5 rounded-[1.75rem] border bg-card p-4 transition-shadow sm:p-5 md:flex-row md:items-center md:justify-between ${FOCUS} ${
        active ? 'hover:shadow-lg hover:shadow-black/5' : 'opacity-75 hover:opacity-100'
      }`}
    >
      <div className="flex min-w-0 items-start gap-4">
        <span className="grid h-14 w-12 shrink-0 place-items-center rounded-t-full rounded-b-xl bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5">
          {active ? <Package className="size-5" aria-hidden /> : <ShoppingBag className="size-5" aria-hidden />}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold tabular-nums">ORD-{order.order_number}</h3>
            <span className="rounded-full bg-[var(--soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--deep)]">
              {order.status}
            </span>
            {isBank && (
              <span style={hue(2)} className="rounded-full bg-[var(--soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--deep)]">
                {order.receipt_url ? 'تم رفع الإيصال' : 'تحويل بنكي'}
              </span>
            )}
          </div>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span>{formatDate(order.created_at)}</span>
            <span>{fmt(totalQty)} منتجات</span>
            <span className="min-w-0 break-words">{location}</span>
          </p>
          {hasDiscount && (
            <p style={hue(0)} className="mt-1.5 text-xs font-bold text-[var(--deep)]">
              خصم {order.promo_code ?? ''}: -{formatPrice(order.discount_amount)}
            </p>
          )}
          {active && (
            <div className="mt-3 flex items-center gap-1.5" role="img" aria-label={`المرحلة ${fmt(stage)} من ${fmt(STAGES.length)}: ${STAGES[stage - 1]}`}>
              {STAGES.map((s, i) => (
                <span
                  key={s}
                  className={`h-1.5 rounded-full transition-all motion-reduce:transition-none ${
                    i < stage ? 'w-8 bg-[var(--deep)]' : 'w-3 bg-foreground/15'
                  }`}
                />
              ))}
              <span className="ms-1 text-xs font-semibold text-muted-foreground">{STAGES[stage - 1]}</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-6 md:justify-end">
        <strong className={`${D} text-xl font-bold tabular-nums`}>{formatPrice(order.total)}</strong>
        <ArrowLeft className="size-5 text-muted-foreground transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
      </div>
    </Link>
  )
}
