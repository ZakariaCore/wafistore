'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { El_Messiri } from 'next/font/google'
import {
  Check,
  CreditCard,
  Headphones,
  Landmark,
  LockKeyhole,
  MapPin,
  Package,
  Phone,
  Plus,
  RotateCcw,
  Upload,
} from 'lucide-react'
import { formatPrice, hue, useStore } from '@/components/store-layout'
import { PromoCode, PromoSummary } from '@/components/promo-code'
import { supabaseClient } from '@/lib/supabase-client'
import { CheckoutExitGuard } from '@/components/checkout-exit-guard'
import { Button } from '@/components/ui/button'
import { SHIPPING_FEE, shippingFor } from '@/lib/shipping'

const LocationPicker = dynamic(() => import('@/components/location-picker'), { ssr: false })

/* ------------------------------- الخطوط ------------------------------- */

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const INPUT =
  'h-12 w-full rounded-2xl border border-input bg-background px-4 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring sm:text-sm'

function validImageUrl(raw: unknown): string | null {
  const s = typeof raw === 'string' ? raw.trim() : ''
  return /^(data:image\/|https?:\/\/|\/)/.test(s) ? s : null
}

type BankAccount = { id: number; bank_name: string; account_holder: string; image_url: string }
type DeliveryChoice = {
  key: string
  label: string
  province: string
  street: string
  lat: number
  lng: number
}
type SavedAddress = DeliveryChoice & {
  id: number
  is_default: boolean
}

const ALLOWED_RECEIPT_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024

function userMessage(err: unknown) {
  const message = (err as { message?: string })?.message || 'حدث خطأ غير متوقع، حاول مرة أخرى'
  if (message.includes('insufficient_stock')) return 'بعض المنتجات غير متوفرة بالكمية المطلوبة'
  if (message.includes('product_unavailable')) return 'بعض المنتجات غير متاحة حالياً'
  if (message.includes('invalid_promo')) return 'كود الخصم غير صالح أو منتهي'
  return message
}

export default function CheckoutPage() {
  const router = useRouter()
  const { cart, cartTotal, discountedTotal, appliedPromo, promoFreeShipping, offerFreeShipping, createOrder, currentUser, isAuthenticated, authReady } = useStore()
  const [payment, setPayment] = useState<'cod' | 'bank'>('cod')
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [receiptError, setReceiptError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [locationOpen, setLocationOpen] = useState(false)
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([])
  const [selected, setSelected] = useState<{ key: string; province: string; street: string; lat: number; lng: number; label: string } | null>(null)
  const [saveTemporaryAddress, setSaveTemporaryAddress] = useState(false)
  const [addressesLoading, setAddressesLoading] = useState(true)
  const [addressesError, setAddressesError] = useState('')
  const [bank, setBank] = useState<BankAccount | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // الشحن مجاني عند كود شحن مجاني أو عرض توصيل مجاني على منتج بالسلة
  const shipping = (promoFreeShipping || offerFreeShipping) ? 0 : shippingFor(discountedTotal)
  const total = discountedTotal + shipping
  const addressChoices = selected?.key.startsWith('temp-') ? [...savedAddresses, selected] : savedAddresses

  // تعبئة الاسم والهاتف تلقائياً من حساب العميل (يبقى الحقل قابلاً للتعديل)
  useEffect(() => {
    if (currentUser) {
      setName((n) => n || `${currentUser.firstName} ${currentUser.lastName}`.trim())
      setPhone((p) => p || currentUser.phoneNumber || '')
    }
  }, [currentUser])

  useEffect(() => {
    if (!authReady) return
    let cancelled = false

    async function loadSavedAddresses() {
      setAddressesLoading(true)
      setAddressesError('')
      try {
        const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession()
        if (sessionError) throw sessionError
        const userId = sessionData.session?.user?.id
        if (!userId) {
          if (!cancelled) {
            setSavedAddresses([])
            setSelected((current) => current?.key.startsWith('saved-') ? null : current)
          }
          return
        }

        const { data, error } = await supabaseClient
          .from('customer_addresses')
          .select('id, label, province, street, lat, lng, is_default')
          .eq('user_id', userId)
          .order('is_default', { ascending: false })
          .order('created_at', { ascending: false })
        if (error) throw error
        if (cancelled) return

        const addresses: SavedAddress[] = ((data ?? []) as Array<{
          id: number
          label: string
          province: string | null
          street: string | null
          lat: number | null
          lng: number | null
          is_default: boolean
        }>).map((address) => ({
            key: `saved-${address.id}`,
            id: address.id,
            label: address.label,
            province: address.province as string,
            street: address.street as string,
            lat: address.lat as number,
            lng: address.lng as number,
            is_default: address.is_default,
          }))
        setSavedAddresses(addresses)
        setSelected((current) => current ?? addresses.find((address) => address.is_default) ?? addresses[0] ?? null)
      } catch (loadError) {
        console.error('[checkout] failed to load saved addresses:', loadError)
        if (!cancelled) {
          setSavedAddresses([])
          setSelected((current) => current?.key.startsWith('saved-') ? null : current)
          setAddressesError('تعذر تحميل العناوين المحفوظة.')
        }
      } finally {
        if (!cancelled) setAddressesLoading(false)
      }
    }

    void loadSavedAddresses()
    return () => {
      cancelled = true
    }
  }, [authReady])

  // جلب الحساب البنكي الفعّال من Supabase
  useEffect(() => {
    const loadBank = async () => {
      const { data, error } = await supabaseClient
        .from('bank_accounts')
        .select('id, bank_name, account_holder, image_url')
        .eq('is_active', true)
        .limit(1)
        .maybeSingle()
      if (error) console.error('[checkout] فشل جلب الحساب البنكي:', error)
      else setBank(data as BankAccount | null)
    }
    void loadBank()
  }, [])

  const selectTemporaryAddress = (location: { label: string; province: string; street: string; lat: number; lng: number }) => {
    setSelected({
      key: `temp-${Date.now()}`,
      label: location.label,
      province: location.province,
      street: location.street,
      lat: location.lat,
      lng: location.lng,
    })
    setSaveTemporaryAddress(false)
    setLocationOpen(false)
  }

  const uploadReceipt = async (file: File, token: string): Promise<string> => {
    const sigRes = await fetch('/api/receipt-signature', { method: 'POST', headers: { Authorization: `Bearer ${token}` } })
    if (!sigRes.ok) throw new Error('تعذر تجهيز رفع الإيصال')
    const { signature, timestamp, folder, apiKey, cloudName } = await sigRes.json()
    if (!apiKey || !cloudName) throw new Error('إعدادات رفع الإيصال غير مكتملة')
    const form = new FormData()
    form.append('file', file)
    form.append('api_key', apiKey)
    form.append('timestamp', String(timestamp))
    form.append('signature', signature)
    form.append('folder', folder)
    const upRes = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: 'POST', body: form })
    const upData = await upRes.json()
    if (!upRes.ok || !upData.secure_url) {
      console.error('[upload] cloudinary response:', upRes.status, upData)
      throw new Error(upData?.error?.message ?? 'فشل رفع الإيصال إلى السيرفر')
    }
    return upData.secure_url as string
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    if (!selected) {
      setError('اختر عنوان التوصيل أولاً')
      return
    }
    setSubmitting(true)
    try {
      const { data: sessionData } = await supabaseClient.auth.getSession()
      const token = sessionData.session?.access_token
      let deliveryChoice: DeliveryChoice = selected

      let receiptUrl: string | null = null
      if (payment === 'bank' && !receiptFile) {
        throw new Error('يرجى إرفاق إيصال التحويل قبل تأكيد الطلب')
      }
      if (payment === 'bank' && receiptFile && !token) {
        throw new Error('يجب تسجيل الدخول من جديد')
      }
      if (payment === 'bank') {
        receiptUrl = await uploadReceipt(receiptFile!, token!)
      }

      if (deliveryChoice.key.startsWith('temp-') && saveTemporaryAddress) {
        const userId = sessionData.session?.user?.id
        if (!userId) throw new Error('يجب تسجيل الدخول لحفظ عنوان التوصيل.')

        const { data: insertedAddress, error: addressInsertError } = await supabaseClient
          .from('customer_addresses')
          .insert({
            user_id: userId,
            label: deliveryChoice.label,
            province: deliveryChoice.province,
            street: deliveryChoice.street,
            lat: deliveryChoice.lat,
            lng: deliveryChoice.lng,
            is_default: savedAddresses.length === 0,
          })
          .select('id')
          .single()
        if (addressInsertError) throw addressInsertError

        deliveryChoice = { ...deliveryChoice, key: `saved-${insertedAddress.id}` }
        const savedAddress: SavedAddress = { ...deliveryChoice, id: insertedAddress.id, is_default: savedAddresses.length === 0 }
        setSavedAddresses((addresses) => [savedAddress, ...addresses])
        setSelected(deliveryChoice)
      }

      const { data, error } = await supabaseClient.rpc('place_order', {
        p_items: cart.map((item) => ({ product_id: item.id, quantity: item.quantity })),
        p_customer_name: name,
        p_customer_phone: phone,
        p_notes: notes || null,
        p_province: selected?.province ?? null,
        p_street: selected?.street ?? null,
        p_lat: selected?.lat ?? null,
        p_lng: selected?.lng ?? null,
        p_payment_method: payment,
        p_bank_account_id: payment === 'bank' ? bank?.id ?? null : null,
        p_promo_code: appliedPromo?.code ?? null,
        p_receipt_url: receiptUrl,
      })
      if (error) throw error
      const result = data as { order_number: number; total: number }
      setSubmitted(true)
      createOrder({ id: `ORD-${result.order_number}`, total: result.total })
      router.push('/order-confirmation')
    } catch (err) {
      const e = err as { message?: string; code?: string; details?: string; hint?: string }
      console.error('[checkout] فشل إنشاء الطلب:', { message: e?.message, code: e?.code, details: e?.details, hint: e?.hint, raw: JSON.stringify(err) })
      setError(userMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const freeShipping = shipping === 0

  return (
    <main className="overflow-x-clip !px-0 !pt-0">
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-4 sm:pt-6 lg:px-8">
        {/* ============================== الترويسة ============================== */}
        <section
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
            <h1 className={`${D} text-4xl font-bold leading-tight sm:text-5xl`}>إتمام الطلب</h1>
            <p className="mt-3 text-sm leading-7 text-foreground/70">أدخل بيانات الشحن واختر طريقة الدفع، ثم أكّد طلبك.</p>
          </div>
        </section>

        <CheckoutExitGuard active={cart.length > 0 && !submitted && !submitting} />

        {authReady && !isAuthenticated ? (
          <StateBlock title="سجّل الدخول لإتمام الطلب" text="نحتاج حسابك لحفظ الطلب وعناوين التوصيل.">
            <Button render={<Link href="/login?next=/checkout" />} size="lg" className="mt-6 h-12 rounded-full px-8 shadow-md shadow-black/10">
              تسجيل الدخول
            </Button>
          </StateBlock>
        ) : cart.length === 0 && !submitted ? (
          <StateBlock title="سلتك فارغة" text="أضف منتجات إلى السلة لتتمكن من إتمام الطلب.">
            <Button size="lg" onClick={() => router.push('/products')} className="mt-6 h-12 rounded-full px-8 shadow-md shadow-black/10">
              تصفح المنتجات
            </Button>
          </StateBlock>
        ) : (
          <form onSubmit={submit} className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start">
            <div className="flex min-w-0 flex-col gap-6">
              {/* ============================== الشحن ============================== */}
              <section className="rounded-[1.75rem] border bg-card p-5 sm:p-8" aria-labelledby="shipping-heading">
                <SectionTitle id="shipping-heading" color={0} Icon={MapPin}>
                  بيانات الشحن
                </SectionTitle>

                <div className="mb-6 space-y-3">
                  {addressesError && (
                    <p role="alert" className="text-sm font-semibold text-destructive">
                      {addressesError}
                    </p>
                  )}
                  {addressesLoading ? (
                    <div className="grid gap-3 sm:grid-cols-2" aria-busy="true" aria-label="جاري تحميل العناوين">
                      <div className="h-24 animate-pulse rounded-3xl bg-muted" />
                      <div className="h-24 animate-pulse rounded-3xl bg-muted" />
                    </div>
                  ) : addressChoices.length === 0 ? (
                    <div className="rounded-3xl border border-dashed p-6 text-center">
                      <p className="mb-4 text-sm text-muted-foreground">لا توجد عناوين محفوظة بعد</p>
                      <button
                        type="button"
                        onClick={() => setLocationOpen(true)}
                        className={`inline-flex h-11 items-center gap-2 rounded-full border bg-background px-5 text-sm font-semibold hover:bg-foreground/5 ${FOCUS}`}
                      >
                        <Plus className="size-4" aria-hidden />
                        إضافة عنوان جديد
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {addressChoices.map((address, i) => {
                          const isSelected = selected?.key === address.key
                          const isTemporary = address.key.startsWith('temp-')
                          return (
                            <div key={address.key} className={isTemporary ? 'space-y-2' : undefined}>
                              <button
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => setSelected(address)}
                                style={hue(i)}
                                className={`flex w-full items-start gap-3 rounded-3xl border p-4 text-start transition-colors ${FOCUS} ${
                                  isSelected
                                    ? 'border-transparent bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5'
                                    : 'bg-background hover:bg-foreground/5'
                                }`}
                              >
                                <span
                                  aria-hidden
                                  className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors ${
                                    isSelected ? 'border-[var(--deep)] bg-[var(--deep)] text-[var(--soft)]' : 'border-foreground/25'
                                  }`}
                                >
                                  {isSelected && <Check className="size-3" strokeWidth={3} />}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="flex flex-wrap items-center gap-2 font-bold text-foreground">
                                    {isTemporary ? 'عنوان مؤقت' : address.label}
                                    {isTemporary ? (
                                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                                        لن يُحفظ
                                      </span>
                                    ) : 'is_default' in address && address.is_default ? (
                                      <span className="rounded-full bg-[var(--soft)] px-2 py-0.5 text-xs font-semibold text-[var(--deep)]">
                                        افتراضي
                                      </span>
                                    ) : null}
                                  </span>
                                  <span className="mt-1.5 block text-sm leading-6 text-muted-foreground">
                                    {[address.province, address.street].filter(Boolean).join('، ') || '—'}
                                  </span>
                                  {isTemporary && <span className="mt-1 block text-xs text-muted-foreground">{address.label}</span>}
                                </span>
                              </button>
                              {isTemporary && (
                                <label className="flex cursor-pointer items-center gap-2 px-2 text-sm">
                                  <input
                                    type="checkbox"
                                    checked={saveTemporaryAddress}
                                    onChange={(event) => setSaveTemporaryAddress(event.target.checked)}
                                    className="size-4 accent-primary"
                                  />
                                  احفظ هذا العنوان لطلباتي القادمة
                                </label>
                              )}
                            </div>
                          )
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={() => setLocationOpen(true)}
                        className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-dashed px-4 text-sm font-semibold hover:bg-foreground/5 ${FOCUS}`}
                      >
                        <Plus className="size-4" aria-hidden />
                        إضافة عنوان جديد
                      </button>
                    </>
                  )}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <label className="flex flex-col gap-2 text-sm font-semibold">
                    الاسم الكامل
                    <input
                      required
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="مثال: ليان أحمد"
                      className={INPUT}
                    />
                  </label>
                  <label className="flex flex-col gap-2 text-sm font-semibold">
                    رقم الهاتف
                    <div className="relative">
                      <Phone
                        className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden
                      />
                      <input
                        required
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="٠٥٠ ١٢٣ ٤٥٦٧"
                        className={`${INPUT} ps-11`}
                      />
                    </div>
                  </label>
                  <label className="flex flex-col gap-2 text-sm font-semibold md:col-span-2">
                    ملاحظات (اختياري)
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={3}
                      placeholder="مثال: الطابق الثاني، بجانب الصيدلية"
                      className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                    />
                  </label>
                </div>
              </section>

              {/* ============================== الدفع ============================== */}
              <section className="rounded-[1.75rem] border bg-card p-5 sm:p-8" aria-labelledby="payment-heading">
                <SectionTitle id="payment-heading" color={3} Icon={CreditCard}>
                  طريقة الدفع
                </SectionTitle>

                <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="طريقة الدفع">
                  {(
                    [
                      { value: 'cod', label: 'الدفع عند الاستلام', hint: 'ادفع للمندوب عند وصول طلبك', Icon: Package, h: 1 },
                      { value: 'bank', label: 'تحويل بنكي', hint: 'حوّل المبلغ وأرفق الإيصال', Icon: Landmark, h: 4 },
                    ] as const
                  ).map(({ value, label, hint, Icon, h }) => {
                    const active = payment === value
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPayment(value)}
                        style={hue(h)}
                        className={`flex items-start gap-3 rounded-3xl border p-4 text-start transition-colors ${FOCUS} ${
                          active
                            ? 'border-transparent bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5'
                            : 'bg-background hover:bg-foreground/5'
                        }`}
                      >
                        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5">
                          <Icon className="size-5" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold text-foreground">{label}</span>
                          <span className="mt-1 block text-xs leading-5 text-muted-foreground">{hint}</span>
                        </span>
                        <span
                          aria-hidden
                          className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors ${
                            active ? 'border-[var(--deep)] bg-[var(--deep)] text-[var(--soft)]' : 'border-foreground/25'
                          }`}
                        >
                          {active && <Check className="size-3" strokeWidth={3} />}
                        </span>
                      </button>
                    )
                  })}
                </div>

                {payment === 'bank' && (
                  <div className="mt-5 space-y-4 animate-in fade-in duration-300 motion-reduce:animate-none">
                    {bank ? (
                      <div className="rounded-3xl border bg-background p-4 text-sm">
                        <img
                          src={bank.image_url}
                          alt={`حساب ${bank.bank_name}`}
                          className="mx-auto max-h-64 w-full rounded-2xl object-contain"
                        />
                        <p className="mt-3 text-center font-semibold text-muted-foreground">
                          {bank.bank_name} - {bank.account_holder}
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">لا توجد حسابات بنكية متاحة حالياً.</p>
                    )}

                    <label
                      className={`flex cursor-pointer items-center gap-3 rounded-3xl border border-dashed p-4 text-sm font-semibold transition-colors hover:bg-foreground/5 focus-within:ring-2 focus-within:ring-ring`}
                    >
                      <span
                        style={hue(receiptFile ? 0 : 2)}
                        className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5"
                      >
                        {receiptFile ? <Check className="size-5" aria-hidden /> : <Upload className="size-5" aria-hidden />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block">{receiptFile ? 'تم إرفاق الإيصال' : 'إرفاق إيصال التحويل'}</span>
                        <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
                          {receiptFile ? receiptFile.name : 'JPG أو PNG أو WebP، حتى ٥ ميغابايت'}
                        </span>
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(event) => {
                          const f = event.target.files?.[0] ?? null
                          setReceiptError(null)
                          if (!f) { setReceiptFile(null); return }
                          if (!ALLOWED_RECEIPT_TYPES.includes(f.type)) { setReceiptFile(null); setReceiptError('صيغة الملف غير مدعومة، ارفع JPG أو PNG أو WebP'); return }
                          if (f.size > MAX_RECEIPT_BYTES) { setReceiptFile(null); setReceiptError('حجم الملف أكبر من 5 ميغابايت'); return }
                          setReceiptFile(f)
                        }}
                      />
                    </label>
                    {receiptError && (
                      <p role="alert" className="text-sm font-semibold text-destructive">
                        {receiptError}
                      </p>
                    )}
                  </div>
                )}
              </section>
            </div>

            {/* ============================== الملخص ============================== */}
            <aside aria-label="ملخص الطلب" className="rounded-[1.75rem] border bg-card p-6 lg:sticky lg:top-24">
              <h2 className={`${D} mb-5 text-2xl font-bold`}>ملخص الطلب</h2>

              <ul className="mb-5 flex max-h-56 flex-col gap-3 overflow-y-auto pe-1">
                {cart.map((item, i) => {
                  const img = validImageUrl(item.image)
                  return (
                    <li key={item.id} style={hue(i + 1)} className="flex items-center gap-3">
                      <span className="relative block aspect-[3/4] w-11 shrink-0 overflow-hidden rounded-t-full rounded-b-lg bg-[var(--soft)] ring-1 ring-black/5">
                        {img && <img src={img} alt="" loading="lazy" className="size-full object-cover" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-1 text-sm font-semibold">{item.name}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">الكمية: {item.quantity.toLocaleString('ar-SA')}</span>
                      </span>
                    </li>
                  )
                })}
              </ul>

              <div className="mb-6 border-t pt-5">
                <PromoCode />
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">المجموع</span>
                  <span className="font-semibold tabular-nums">{formatPrice(cartTotal)}</span>
                </div>
                <PromoSummary />
                <div className="flex justify-between">
                  <span className="text-muted-foreground">الشحن</span>
                  <span
                    style={freeShipping ? hue(0) : undefined}
                    className={`font-semibold tabular-nums ${freeShipping ? 'text-[var(--deep)]' : ''}`}
                  >
                    {freeShipping ? 'مجاني' : formatPrice(SHIPPING_FEE)}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-baseline justify-between border-t pt-5">
                <span className="font-bold">الإجمالي</span>
                <span className={`${D} text-3xl font-bold tabular-nums`}>{formatPrice(total)}</span>
              </div>

              {error && (
                <div
                  role="alert"
                  style={hue(5)}
                  className="mt-5 rounded-2xl bg-[var(--soft)] p-3.5 text-sm font-semibold leading-6 text-[var(--deep)]"
                >
                  {error}
                </div>
              )}

              <Button type="submit" size="lg" disabled={submitting} className="mt-6 h-12 w-full rounded-full shadow-md shadow-black/10 disabled:opacity-60">
                {submitting ? 'جاري تأكيد الطلب...' : 'تأكيد الطلب'}
              </Button>

              <section aria-label="ضمانات التسوق" style={hue(0)} className="mt-5 rounded-3xl bg-[var(--soft)] p-4 text-[var(--deep)]">
                <ul className="space-y-3 text-xs font-semibold leading-5">
                  <li className="flex items-start gap-3">
                    <LockKeyhole className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>موقع آمن بتشفير 256-bit</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CreditCard className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>الدفع عند الاستلام أو تحويل بنكي</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <RotateCcw className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>استرجاع الأموال أو المنتج خلال 14 يوماً</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <Headphones className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>دعم عملاء متاح 24/7</span>
                  </li>
                </ul>
              </section>
            </aside>
          </form>
        )}
      </div>

      {locationOpen && <LocationPicker onClose={() => setLocationOpen(false)} onConfirm={selectTemporaryAddress} />}
    </main>
  )
}

/* -------------------------------- المكونات -------------------------------- */

function SectionTitle({
  id,
  color,
  Icon,
  children,
}: {
  id: string
  color: number
  Icon: React.ComponentType<{ className?: string }>
  children: React.ReactNode
}) {
  return (
    <h2 id={id} style={hue(color)} className={`${D} mb-6 flex items-center gap-3 text-2xl font-bold`}>
      <span className="grid size-10 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5">
        <Icon className="size-5" />
      </span>
      {children}
    </h2>
  )
}

function StateBlock({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <section className="mt-8 rounded-[2rem] border border-dashed px-6 py-16 text-center sm:py-20">
      <div aria-hidden className="mx-auto flex h-20 items-end justify-center gap-2.5">
        {['h-12', 'h-20', 'h-14'].map((h, i) => (
          <span
            key={i}
            style={hue([1, 0, 2][i])}
            className={`${h} w-10 rounded-t-full border-2 border-b-0 border-[var(--deep)]/25 bg-[var(--soft)]`}
          />
        ))}
      </div>
      <h2 className={`${D} mt-8 text-2xl font-bold`}>{title}</h2>
      <p className="mx-auto mt-2 max-w-xs text-sm leading-7 text-muted-foreground">{text}</p>
      <div className="flex justify-center">{children}</div>
    </section>
  )
}