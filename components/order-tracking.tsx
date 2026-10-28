'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { CheckCircle2, Clipboard, Copy, Package, Printer, Truck, MessageCircle, ShoppingCart } from 'lucide-react'
import { useState } from 'react'
import { useStore, type StoreProduct } from '@/context/store-context'

type AnyOrder = { id: string; date?: string; status?: string; address?: string; total?: number; items?: { id: string; product?: StoreProduct; product_id?: string; quantity?: number }[] }

const steps = [
  { title: 'تم الدفع', icon: CheckCircle2, detail: 'تم تأكيد طلبك بنجاح' },
  { title: 'قيد التحضير', icon: Package, detail: 'يجري تجهيز منتجاتك بعناية' },
  { title: 'مع شركة الشحن', icon: Truck, detail: 'الشحنة في طريقها إليك' },
  { title: 'تم التسليم', icon: CheckCircle2, detail: 'تم استلام الطلب بنجاح' },
]

const formatPrice = (value: number): string => {
  try { return `${Number(value).toLocaleString('ar-SA')} ر.س` } catch { return `${value} ر.س` }
}

export function OrderTracking({ orderId }: { orderId?: string }) {
  const params = useParams<{ id?: string }>()
  const [copied, setCopied] = useState('')
  const { isAuthenticated, authReady, currentOrder, cart } = useStore()

  // طلب تجريبي محلي في حال عدم وجود طلب فعلي
  const fallbackOrder: AnyOrder = {
    id: orderId || params?.id || currentOrder?.id || 'ORD-DEMO',
    date: currentOrder ? 'اليوم' : '٢٠٢٤/١٠/٠٥',
    status: currentOrder ? 'قيد التحضير' : 'قيد التحضير',
    address: 'الرياض، حي الملقا، شارع الملك فهد، عمارة رقم ١٢',
    total: currentOrder?.total ?? (cart.reduce((s, i) => s + i.price * i.quantity, 0) || 299),
    items: cart.length > 0 ? cart.map((item) => ({
      id: `${item.id}-${item.quantity}`, product: item as StoreProduct, quantity: item.quantity,
    })) : [],
  }

  const id = orderId || params?.id || currentOrder?.id || fallbackOrder.id
  const order: AnyOrder = fallbackOrder
  if (!authReady) return <main className="mx-auto max-w-6xl px-4 py-20" dir="rtl" />
  if (!isAuthenticated || !order) return <main className="mx-auto max-w-6xl px-4 py-20 text-center" dir="rtl"><h1 className="text-3xl font-bold">لا يوجد طلبات نشطة</h1><p className="mt-3 text-muted-foreground">ستظهر تفاصيل طلبك هنا بعد إتمام عملية الشراء.</p><Link href="/products" className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground">تصفح المنتجات</Link></main>
  const trackingNumber = `SMSA-${order.id.replace('ORD-', '')}-SA`
  const isDelivered = order.status === 'تم التسليم'
  const activeStep = isDelivered ? 3 : order.status === 'قيد التحضير' ? 1 : 0
  const orderItems = (order.items || []).map((item) => ({
    product: item.product || {
      id: item.product_id || item.id || '', name: 'منتج', price: 0, image: '/placeholder.svg', category: '', stock: 0,
    },
    quantity: item.quantity ?? 1,
  }))
  const copy = async (value: string, label: string) => { await navigator.clipboard.writeText(value); setCopied(label); window.setTimeout(() => setCopied(''), 1800) }
  const repeat = (productId: string) => { if (productId) { window.localStorage.setItem('wafi-repeat-product', productId); setCopied('تمت الإضافة') } }
  return <main className="mx-auto max-w-6xl px-4 py-10 pb-28 lg:px-8 lg:py-14" dir="rtl">
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><p className="mb-2 text-xs font-semibold tracking-[0.2em] text-primary">شفافية في كل خطوة</p><h1 className="text-3xl font-bold sm:text-4xl">تتبع طلبك</h1><p className="mt-3 text-muted-foreground">نخبرك بمكان طلبك حتى يصل إلى بابك.</p></div><div className="flex flex-wrap gap-2 print:hidden"><button type="button" onClick={() => copy(order.id, 'رقم الطلب')} className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted"><Copy className="size-4" />نسخ رقم الطلب</button><button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm hover:bg-muted"><Printer className="size-4" />طباعة</button></div></div>
    {copied && <div role="status" className="mb-5 rounded-xl bg-green-100 px-4 py-3 text-sm font-semibold text-green-700">{copied === 'تمت الإضافة' ? copied : `${copied} تم النسخ ✓`}</div>}
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section className="glass rounded-3xl p-5 sm:p-8"><div className="grid gap-4 border-b border-border pb-6 sm:grid-cols-2 lg:grid-cols-4"><Info label="رقم الطلب"><button onClick={() => copy(order.id, 'رقم الطلب')} className="font-bold text-primary underline-offset-4 hover:underline">{order.id}</button></Info><Info label="تاريخ الطلب">{order.date}</Info><Info label="الحالة الحالية"><span className="font-semibold text-primary">{order.status}</span></Info><Info label="التسليم المتوقع">غداً بين 10 صباحاً و 3 مساءً</Info></div>
        <div className="mt-8"><h2 className="mb-8 text-xl font-bold">مراحل الطلب</h2><div className="relative space-y-7 before:absolute before:right-[19px] before:top-5 before:h-[calc(100%-40px)] before:w-1 before:rounded-full before:bg-border">{steps.map((step, index) => { const complete = index <= activeStep; const current = index === activeStep; const Icon = step.icon; return <div key={step.title} className="relative flex gap-4"><span className={`z-10 grid size-10 shrink-0 place-items-center rounded-full border-4 border-background ${complete ? 'bg-green-500 text-white' : current ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}><Icon className="size-5" /></span><div className="min-w-0 pt-1"><div className="flex flex-wrap items-center gap-2"><h3 className={`font-bold ${complete ? 'text-foreground' : 'text-muted-foreground'}`}>{step.title}</h3>{current && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">جارية</span>}{complete && !current && <span className="text-xs font-semibold text-green-600">مكتملة</span>}</div><p className="mt-1 text-sm text-muted-foreground">{index === 0 ? order.date : index === 1 ? 'غداً' : index === 2 ? 'في الطريق' : isDelivered ? 'تم التسليم بنجاح' : 'بانتظار الإرسال'}</p><p className="mt-1 text-sm text-muted-foreground">{step.detail}</p>{index === 2 && complete && <button onClick={() => copy(trackingNumber, 'رقم التتبع')} className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"><Clipboard className="size-4" />{trackingNumber}</button>}</div></div> })}</div></div>
      </section>
      <aside className="space-y-6"><section className="glass rounded-3xl p-5"><h2 className="mb-4 text-lg font-bold">تفاصيل التوصيل</h2><p className="text-sm leading-7 text-muted-foreground">{order.address}</p><div className="mt-4 border-t border-border pt-4 text-sm"><p className="font-semibold">SMSA Express</p><p className="mt-1 text-muted-foreground">رقم التتبع</p><button onClick={() => copy(trackingNumber, 'رقم التتبع')} className="mt-1 inline-flex items-center gap-2 font-bold text-primary">{trackingNumber}<Copy className="size-3.5" /></button></div></section><section className="glass rounded-3xl p-5"><h2 className="mb-4 text-lg font-bold">منتجات الطلب</h2><div className="space-y-4">{orderItems.map(({ product, quantity }) => <div key={product.id} className="flex gap-3"><img src={product.image || '/placeholder.svg'} alt={product.name} className="size-16 rounded-xl bg-muted object-cover" /><div className="min-w-0 flex-1"><p className="line-clamp-2 text-sm font-semibold">{product.name}</p><p className="mt-1 text-xs text-muted-foreground">الكمية: {quantity} · {formatPrice(product.price || 0)}</p><button onClick={() => repeat(product.id)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"><ShoppingCart className="size-3.5" />اطلب نفس المنتج مجدداً</button></div></div>)}</div></section><section className="rounded-3xl bg-primary/10 p-5"><h2 className="font-bold">تحتاج مساعدة؟</h2><p className="mt-2 text-sm text-muted-foreground">فريقنا جاهز لمساعدتك في أي وقت.</p><a href="https://wa.me/966500000000" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"><MessageCircle className="size-4" />اتصل بالدعم</a></section></aside>
    </div>
  </main>
}
function Info({ label, children }: { label: string; children: React.ReactNode }) { return <div><p className="text-xs text-muted-foreground">{label}</p><div className="mt-1 text-sm">{children}</div></div> }
export default function TrackingPage() { return <OrderTracking /> }
