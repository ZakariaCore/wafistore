'use client'

import Link from 'next/link'
import dynamic from 'next/dynamic'
import { El_Messiri } from 'next/font/google'
import { MapPin, Phone, Mail, Package, ChevronLeft, Edit3, Check, X, Heart, LogOut, CircleCheck, Plus, Trash2, Star } from 'lucide-react'
import { formatPrice } from '@/lib/utils'
import { hue } from '@/components/store-layout'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useStore } from '@/context/store-context'
import { supabaseClient } from '@/lib/supabase-client'
import { Skeleton } from '@/components/ui/skeleton'

const LocationPicker = dynamic(() => import('@/components/location-picker'), { ssr: false })

/* ------------------------------- الخطوط ------------------------------- */

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const INPUT =
  'h-12 w-full rounded-2xl border border-input bg-background px-4 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring sm:text-sm'
const fmt = (n: number) => n.toLocaleString('ar-SA')

type PastOrder = {
  id: string
  orderNumber: string
  date: string
  total: number
  itemsCount: number
}

type CustomerAddress = {
  id: number
  label: string
  province: string | null
  street: string | null
  lat: number | null
  lng: number | null
  is_default: boolean
}

const DEFAULT_EMPTY_USER = { name: '', phone: '' }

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

function SectionHeader({
  title,
  count,
  color,
  children,
}: {
  title: string
  count?: number
  color: number
  children?: React.ReactNode
}) {
  return (
    <div style={hue(color)} className="mb-5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span aria-hidden className="size-2.5 rounded-full bg-[var(--deep)]" />
        <h2 className={`${D} text-2xl font-bold sm:text-3xl`}>{title}</h2>
        {typeof count === 'number' && count > 0 && (
          <span className="rounded-full bg-[var(--soft)] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[var(--deep)]">
            {fmt(count)}
          </span>
        )}
      </div>
      {children}
    </div>
  )
}

function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      style={hue(5)}
      className="rounded-2xl bg-[var(--soft)] px-4 py-3 text-sm font-semibold leading-6 text-[var(--deep)]"
    >
      {children}
    </p>
  )
}

export default function ProfilePage() {
  const [isEditing, setIsEditing] = useState(false)
  const router = useRouter()
  const { logout, currentUser, authReady, isAuthenticated, wishlist } = useStore()
  const [formData, setFormData] = useState(DEFAULT_EMPTY_USER)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileSaveError, setProfileSaveError] = useState('')
  const [addresses, setAddresses] = useState<CustomerAddress[]>([])
  const [addressesLoading, setAddressesLoading] = useState(true)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [addressesReload, setAddressesReload] = useState(0)
  const [addressError, setAddressError] = useState('')
  const [deleteDialogAddressId, setDeleteDialogAddressId] = useState<number | null>(null)
  const [pastOrders, setPastOrders] = useState<PastOrder[]>([])
  const [ordersLoading, setOrdersLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    if (authReady && !isAuthenticated) router.replace('/login?next=/profile')
  }, [authReady, isAuthenticated, router])

  useEffect(() => {
    if (!authReady) return
    const base = {
      name: currentUser ? `${currentUser.firstName} ${currentUser.lastName}`.trim() : '',
      phone: currentUser?.phoneNumber ?? '',
    }
    setFormData((prev) => ({ ...prev, ...base }))
  }, [authReady, currentUser])

  useEffect(() => {
    if (!authReady) return
    let cancelled = false

    async function loadAddresses() {
      setAddressesLoading(true)
      try {
        const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession()
        if (sessionError) throw sessionError
        const userId = sessionData.session?.user?.id
        if (!userId) {
          if (!cancelled) setAddresses([])
          return
        }

        const { data, error } = await supabaseClient
          .from('customer_addresses')
          .select('id, label, province, street, lat, lng, is_default')
          .eq('user_id', userId)
          .order('is_default', { ascending: false })
          .order('created_at', { ascending: false })
        if (error) throw error
        if (!cancelled) setAddresses((data ?? []) as CustomerAddress[])
      } catch (error) {
        console.error('[profile] addresses:', error)
        if (!cancelled) setAddresses([])
      } finally {
        if (!cancelled) setAddressesLoading(false)
      }
    }

    void loadAddresses()
    return () => {
      cancelled = true
    }
  }, [authReady, currentUser?.id, addressesReload])

  useEffect(() => {
    if (!authReady) return
    let cancelled = false
    async function loadOrders() {
      setOrdersLoading(true)
      setLoadError(null)
      try {
        const { data: sessionData } = await supabaseClient.auth.getSession()
        const userId = sessionData.session?.user?.id
        if (!userId) {
          if (!cancelled) setPastOrders([])
          return
        }
        const { data, error } = await supabaseClient
          .from('orders')
          .select('id, order_number, total, created_at, order_items(id)')
          .eq('user_id', userId)
          .eq('status', 'delivered')
          .order('created_at', { ascending: false })
        if (error) throw new Error(error.message)
        const rows: any[] = Array.isArray(data) ? data : []
        const mapped: PastOrder[] = rows.map((r) => ({
          id: String(r.id),
          orderNumber: String(r.order_number ?? r.id),
          date: formatDate(r.created_at),
          total: Number(r.total ?? 0),
          itemsCount: Array.isArray(r.order_items) ? r.order_items.length : 0,
        }))
        if (!cancelled) setPastOrders(mapped)
      } catch (e) {
        console.error('[profile] فشل تحميل الطلبات:', e)
        if (!cancelled) setLoadError(e instanceof Error ? e.message : 'فشل تحميل الطلبات')
      } finally {
        if (!cancelled) setOrdersLoading(false)
      }
    }
    void loadOrders()
    return () => {
      cancelled = true
    }
  }, [authReady, currentUser?.id])

  const handleChange = (field: string, value: string) =>
    setFormData((prev) => ({ ...prev, [field]: value }))

  async function saveProfile() {
    setProfileSaving(true)
    setProfileSaveError('')
    try {
      const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession()
      if (sessionError) throw sessionError
      const userId = sessionData.session?.user?.id
      if (!userId) throw new Error('يرجى تسجيل الدخول مجدداً.')

      const [firstName = '', ...lastNameParts] = formData.name.trim().split(/\s+/)
      const { error } = await supabaseClient
        .from('users')
        .update({
          first_name: firstName,
          last_name: lastNameParts.join(' '),
          phone_number: formData.phone,
        })
        .eq('auth_user_id', userId)
      if (error) throw error
      setIsEditing(false)
    } catch (error) {
      console.error('[profile] failed to save profile:', error)
      setProfileSaveError('تعذر حفظ البيانات. يرجى المحاولة مرة أخرى.')
    } finally {
      setProfileSaving(false)
    }
  }

  async function addAddress(location: { province: string; street: string; lat: number; lng: number; label: string }) {
    setAddressError('')
    try {
      const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession()
      if (sessionError) throw sessionError
      const userId = sessionData.session?.user?.id
      if (!userId) throw new Error('يرجى تسجيل الدخول مجدداً.')

      const { error } = await supabaseClient.from('customer_addresses').insert({
        user_id: userId,
        label: location.label,
        province: location.province,
        street: location.street,
        lat: location.lat,
        lng: location.lng,
        is_default: addresses.length === 0,
      })
      if (error) throw error
      setAddressesReload((value) => value + 1)
    } catch (error) {
      console.error('[profile] failed to add address:', error)
      setAddressError('تعذر إضافة العنوان. يرجى المحاولة مرة أخرى.')
    }
  }

  async function setDefaultAddress(addressId: number) {
    setAddressError('')
    try {
      const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession()
      if (sessionError) throw sessionError
      const userId = sessionData.session?.user?.id
      if (!userId) throw new Error('يرجى تسجيل الدخول مجدداً.')

      const { error: clearError } = await supabaseClient
        .from('customer_addresses')
        .update({ is_default: false })
        .eq('user_id', userId)
      if (clearError) throw clearError

      const { error } = await supabaseClient
        .from('customer_addresses')
        .update({ is_default: true })
        .eq('id', addressId)
        .eq('user_id', userId)
      if (error) throw error
      setAddressesReload((value) => value + 1)
    } catch (error) {
      console.error('[profile] failed to set default address:', error)
      setAddressError('تعذر تعيين العنوان الافتراضي. يرجى المحاولة مرة أخرى.')
    }
  }

  async function deleteAddress(addressId: number) {
    setAddressError('')
    try {
      const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession()
      if (sessionError) throw sessionError
      const userId = sessionData.session?.user?.id
      if (!userId) throw new Error('يرجى تسجيل الدخول مجدداً.')

      const { error } = await supabaseClient
        .from('customer_addresses')
        .delete()
        .eq('id', addressId)
        .eq('user_id', userId)
      if (error) throw error
      setAddressesReload((value) => value + 1)
    } catch (error) {
      console.error('[profile] failed to delete address:', error)
      setAddressError('تعذر حذف العنوان. يرجى المحاولة مرة أخرى.')
    }
  }

  if (!authReady || !isAuthenticated) {
    return (
      <main className="overflow-x-clip !px-0 !pt-0">
        <div className="mx-auto max-w-5xl space-y-6 px-4 pb-16 pt-4 sm:pt-6 lg:px-8">
          <Skeleton className="h-52 w-full rounded-[2rem] sm:rounded-[2.75rem]" />
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      </main>
    )
  }

  return (
    <main className="overflow-x-clip !px-0 !pt-0">
      <div className="mx-auto max-w-5xl space-y-12 px-4 pb-16 pt-4 sm:pt-6 lg:px-8">
        {/* ============================== بطاقة الهوية ============================== */}
        <section
          aria-label="الملف الشخصي"
          className="relative overflow-hidden rounded-[2rem] border sm:rounded-[2.75rem]"
          style={{
            backgroundImage:
              'radial-gradient(55% 90% at 10% 0%, var(--mint-soft), transparent 70%), radial-gradient(45% 80% at 90% 10%, var(--coral-soft), transparent 70%), radial-gradient(50% 90% at 70% 100%, var(--lilac-soft), transparent 70%)',
          }}
        >
          <div className="relative p-6 sm:p-10 md:p-12">
            <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-end sm:justify-between sm:text-start">
              <div className="flex w-full min-w-0 flex-col items-center gap-5 sm:w-auto sm:flex-row sm:items-end">
                <div
                  aria-hidden
                  style={hue(1)}
                  className={`${D} grid h-28 w-24 shrink-0 place-items-center rounded-t-full rounded-b-2xl bg-[var(--soft)] text-5xl font-bold text-[var(--deep)] ring-1 ring-black/5 sm:h-32 sm:w-28`}
                >
                  {(formData.name || 'س').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 max-w-full sm:pb-1">
                  {isEditing ? (
                    <>
                      <label htmlFor="profile-name" className="sr-only">
                        الاسم
                      </label>
                      <input
                        id="profile-name"
                        value={formData.name}
                        onChange={(e) => handleChange('name', e.target.value)}
                        placeholder="الاسم الكامل"
                        autoComplete="name"
                        className={`${INPUT} text-center font-bold sm:w-72 sm:text-start`}
                      />
                    </>
                  ) : (
                    <>
                      <h1 className={`${D} line-clamp-2 break-words text-4xl font-bold leading-tight sm:text-5xl`}>
                        {formData.name || 'مستخدم جديد'}
                      </h1>
                      <span className="mt-2 inline-flex items-center rounded-full bg-background/70 px-3 py-1 text-xs font-bold ring-1 ring-black/5 backdrop-blur">
                        عضو متجر wafi
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                {isEditing ? (
                  <>
                    <Button
                      type="button"
                      onClick={() => void saveProfile()}
                      disabled={profileSaving}
                      size="lg"
                      className="h-11 flex-1 rounded-full px-5 shadow-md shadow-black/10 disabled:opacity-60 sm:flex-none"
                    >
                      <Check className="size-4" aria-hidden />
                      {profileSaving ? 'جارٍ الحفظ...' : 'حفظ'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className={`inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border bg-background/80 px-5 text-sm font-semibold backdrop-blur hover:bg-background sm:flex-none ${FOCUS}`}
                    >
                      <X className="size-4" aria-hidden />
                      إلغاء
                    </button>
                  </>
                ) : (
                  <Button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    size="lg"
                    className="h-11 flex-1 rounded-full px-5 shadow-md shadow-black/10 sm:flex-none"
                  >
                    <Edit3 className="size-4" aria-hidden />
                    تعديل البيانات
                  </Button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    void logout()
                    router.push('/')
                  }}
                  className={`inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border bg-background/80 px-5 text-sm font-semibold text-muted-foreground backdrop-blur hover:bg-background hover:text-foreground sm:flex-none ${FOCUS}`}
                >
                  <LogOut className="size-4 rtl:-scale-x-100" aria-hidden />
                  تسجيل الخروج
                </button>
              </div>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              {isEditing ? (
                <label className="flex items-center gap-3 rounded-3xl bg-background/80 p-3.5 text-xs text-muted-foreground ring-1 ring-black/5 backdrop-blur" style={hue(0)}>
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)]">
                    <Phone className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1 font-semibold">
                    الهاتف
                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={formData.phone}
                      onChange={(e) => handleChange('phone', e.target.value)}
                      className="mt-1 h-10 w-full rounded-xl border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
                      dir="ltr"
                    />
                  </span>
                </label>
              ) : (
                <div className="flex items-center gap-3 rounded-3xl bg-background/80 p-3.5 ring-1 ring-black/5 backdrop-blur" style={hue(0)}>
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)]">
                    <Phone className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 text-start">
                    <div className="text-xs font-semibold text-muted-foreground">الهاتف</div>
                    <bdi className="block truncate text-sm font-bold">{formData.phone || '—'}</bdi>
                  </div>
                </div>
              )}
              <div className="flex min-w-0 items-center gap-3 rounded-3xl bg-background/80 p-3.5 ring-1 ring-black/5 backdrop-blur" style={hue(4)}>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)]">
                  <Mail className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 text-start">
                  <div className="text-xs font-semibold text-muted-foreground">البريد الإلكتروني</div>
                  <bdi dir="ltr" className="block truncate text-sm font-bold">
                    {currentUser?.email || '—'}
                  </bdi>
                </div>
              </div>
            </div>

            {profileSaveError && <div className="mt-4"><ErrorNote>{profileSaveError}</ErrorNote></div>}
          </div>
        </section>

        {/* ============================== الإحصاءات ============================== */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <div style={hue(0)} className="flex items-center gap-3 rounded-[1.75rem] bg-[var(--soft)] p-4 text-[var(--deep)] ring-1 ring-black/5 sm:gap-4 sm:p-5">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/60 dark:bg-white/10">
              <CircleCheck className="size-6" aria-hidden />
            </span>
            <div className="min-w-0">
              <div className={`${D} text-4xl font-bold leading-none tabular-nums`}>
                {ordersLoading ? '—' : fmt(pastOrders.length)}
              </div>
              <div className="mt-1.5 text-xs font-semibold">طلبات مكتملة</div>
            </div>
          </div>
          <Link
            href="/wishlist"
            style={hue(5)}
            className={`group flex items-center gap-3 rounded-[1.75rem] bg-[var(--soft)] p-4 text-[var(--deep)] ring-1 ring-black/5 transition-shadow hover:shadow-lg hover:shadow-black/5 sm:gap-4 sm:p-5 ${FOCUS}`}
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/60 dark:bg-white/10">
              <Heart className="size-6" aria-hidden />
            </span>
            <div className="min-w-0">
              <div className={`${D} text-4xl font-bold leading-none tabular-nums`}>{fmt(wishlist.length)}</div>
              <div className="mt-1.5 text-xs font-semibold">أفضلياتي</div>
            </div>
            <ChevronLeft className="ms-auto size-4 shrink-0 opacity-50 transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
          </Link>
        </div>

        {/* ============================== العناوين ============================== */}
        <section aria-labelledby="addresses-heading">
          <SectionHeader title="عناويني" count={addresses.length} color={0}>
            {addresses.length > 0 && (
              <Button type="button" size="lg" onClick={() => setPickerOpen(true)} className="h-11 rounded-full px-5 shadow-md shadow-black/10">
                <Plus className="size-4" aria-hidden />
                إضافة عنوان
              </Button>
            )}
          </SectionHeader>

          {addressError && <div className="mb-4"><ErrorNote>{addressError}</ErrorNote></div>}

          {addressesLoading ? (
            <div className="grid gap-3 sm:grid-cols-2" aria-busy="true" aria-label="جاري تحميل العناوين">
              <div className="h-36 animate-pulse rounded-[1.75rem] bg-muted" />
              <div className="h-36 animate-pulse rounded-[1.75rem] bg-muted" />
            </div>
          ) : addresses.length === 0 ? (
            <div className="flex flex-wrap items-center gap-4 rounded-[1.75rem] border border-dashed p-5 sm:p-6">
              <span style={hue(0)} className="grid size-12 shrink-0 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)]">
                <MapPin className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">لم تُضف عنواناً بعد</p>
                <p className="mt-0.5 text-sm text-muted-foreground">أضف عنوانك ليصلك طلبك بسرعة.</p>
              </div>
              <Button type="button" size="lg" onClick={() => setPickerOpen(true)} className="h-11 rounded-full px-5 shadow-md shadow-black/10">
                <Plus className="size-4" aria-hidden />
                إضافة عنوان
              </Button>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              {addresses.map((address, i) => (
                <li
                  key={address.id}
                  style={hue(i)}
                  className={`flex min-w-0 flex-col rounded-[1.75rem] p-4 sm:p-5 ${
                    address.is_default ? 'bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5' : 'border bg-card'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5">
                      <MapPin className="size-4" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-foreground">{address.label}</h3>
                        {address.is_default && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/60 px-2.5 py-0.5 text-xs font-bold dark:bg-white/10">
                            <Star className="size-3.5 fill-current" aria-hidden />
                            افتراضي
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 break-words text-sm leading-6 text-muted-foreground">
                        {[address.province, address.street].filter(Boolean).join('، ') || '—'}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-foreground/10 pt-3">
                    {address.is_default ? (
                      <span className="text-xs font-semibold opacity-80">يُستخدم تلقائياً عند الطلب</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void setDefaultAddress(address.id)}
                        className={`h-9 rounded-full px-3.5 text-xs font-bold text-[var(--deep)] hover:bg-[var(--soft)] ${FOCUS}`}
                      >
                        اجعله الافتراضي
                      </button>
                    )}
                    <AlertDialog
                      open={deleteDialogAddressId === address.id}
                      onOpenChange={(open) => setDeleteDialogAddressId(open ? address.id : null)}
                    >
                      <AlertDialogTrigger
                        type="button"
                        className={`grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive ${FOCUS}`}
                        aria-label={`حذف ${address.label}`}
                        title="حذف العنوان"
                      >
                        <Trash2 className="size-4" />
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>هل تريد حذف هذا العنوان؟</AlertDialogTitle>
                          <AlertDialogDescription>{address.label}</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>إلغاء</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => {
                              setDeleteDialogAddressId(null)
                              void deleteAddress(address.id)
                            }}
                          >
                            حذف
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ============================== الطلبات ============================== */}
        <section aria-label="طلباتي السابقة">
          <SectionHeader title="طلباتي السابقة" count={pastOrders.length} color={3}>
            {pastOrders.length > 0 && (
              <Link
                href="/products"
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-1 pb-1 text-sm font-bold underline decoration-accent decoration-2 underline-offset-8 hover:text-primary ${FOCUS}`}
              >
                اكتشف منتجات جديدة
                <ChevronLeft className="size-3.5" aria-hidden />
              </Link>
            )}
          </SectionHeader>

          {ordersLoading ? (
            <div className="flex flex-col gap-3" aria-busy="true" aria-label="جاري تحميل الطلبات">
              <div className="h-24 animate-pulse rounded-[1.75rem] bg-muted" />
              <div className="h-24 animate-pulse rounded-[1.75rem] bg-muted" />
            </div>
          ) : loadError ? (
            <ErrorNote>حدث خطأ أثناء تحميل الطلبات: {loadError}</ErrorNote>
          ) : pastOrders.length === 0 ? (
            <div className="flex flex-wrap items-center gap-4 rounded-[1.75rem] border border-dashed p-5 sm:p-6">
              <span style={hue(3)} className="grid size-12 shrink-0 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)]">
                <Package className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-bold">لا توجد طلبات مكتملة بعد</p>
                <p className="mt-0.5 text-sm text-muted-foreground">ستظهر هنا طلباتك بعد توصيلها.</p>
              </div>
              <Link href="/products" className={buttonVariants({ size: 'lg', className: 'h-11 rounded-full px-5 shadow-md shadow-black/10' })}>
                تصفح المنتجات
              </Link>
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {pastOrders.map((order, i) => (
                <li key={order.id}>
                  <Link
                    href={`/orders/${order.id}`}
                    style={hue(i + 3)}
                    className={`group flex items-center gap-4 rounded-[1.75rem] border bg-card p-4 transition-shadow hover:shadow-lg hover:shadow-black/5 sm:p-5 ${FOCUS}`}
                  >
                    <span className="grid size-12 shrink-0 place-items-center rounded-t-full rounded-b-xl bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5">
                      <Package className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <b className="font-bold tabular-nums">ORD-{order.orderNumber}</b>
                        <span style={hue(0)} className="inline-flex items-center gap-1 rounded-full bg-[var(--soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--deep)]">
                          <CircleCheck className="size-3.5" aria-hidden />
                          تم التوصيل
                        </span>
                      </div>
                      <p className="mt-1.5 flex flex-wrap gap-x-4 text-sm text-muted-foreground">
                        <span>{order.date}</span>
                        <span>{fmt(order.itemsCount)} منتجات</span>
                      </p>
                    </div>
                    <b className={`${D} shrink-0 text-xl font-bold tabular-nums`}>{formatPrice(order.total)}</b>
                    <ChevronLeft className="size-4 shrink-0 text-muted-foreground/50 transition-transform group-hover:-translate-x-1 motion-reduce:transition-none" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {pickerOpen && (
        <LocationPicker
          onClose={() => setPickerOpen(false)}
          onConfirm={(location) => void addAddress(location)}
        />
      )}
    </main>
  )
}