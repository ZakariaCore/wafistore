'use client'

import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { signUpStep1, signUpStep2, signInStep1, signInStep2 } from '@/lib/auth-service'
import { supabaseClient } from '@/lib/supabase-client'
import { fetchActiveOffers, type StoreOffer } from '@/lib/product-offers'
import { toast } from 'sonner'

export type StoreProduct = {
  id: string
  name: string
  category: string
  category_id?: any
  stock: number
  price: number
  oldPrice?: number
  rating?: number
  reviews?: number
  image?: string | null
  images?: string[]
  description?: string
  badge?: string
  /* عرض فعّال على المنتج (خصم مباشر أو توصيل مجاني) */
  offer?: StoreOffer | null
  [key: string]: any
}

export type CartItem = StoreProduct & { quantity: number }

export type StoredUser = {
  id: string
  firstName: string
  lastName: string
  phoneNumber: string
  whatsappNumber: string
  email: string
}

/* نوع الخصم كما هو مخزّن في promo_codes.discount_type */
export type PromoType = 'percent' | 'fixed' | 'free_shipping'

/* نحفظ تعريف الكود لا قيمته، ليُعاد حساب الخصم كلما تغيّرت السلة */
export type AppliedPromo = {
  code: string
  type: PromoType
  value: number
  minOrder: number | null
  productIds: string[] | null
  freeShipping: boolean
}

type SignUpUserData = {
  firstName: string
  lastName: string
  phoneNumber: string
  whatsappNumber: string
}

type StoreContextValue = {
  appliedPromo: AppliedPromo | null
  applyPromo: (code: string) => Promise<{ success: boolean; message: string }>
  removePromo: () => void
  /* مبلغ الخصم الناتج عن الكود الحالي، ويُعاد حسابه مع كل تغيير للسلة */
  promoDiscount: number
  /* هل يمنح الكود الحالي شحناً مجانياً؟ */
  promoFreeShipping: boolean
  /* مبلغ الخصم الناتج عن عروض المنتجات التلقائية */
  offerDiscount: number
  /* هل يوجد منتج في السلة عليه عرض توصيل مجاني؟ */
  offerFreeShipping: boolean
  isAuthenticated: boolean
  authReady: boolean
  currentUser: StoredUser | null
  wishlist: StoreProduct[]
  isWishlisted: (id: string) => boolean
  toggleWishlist: (product: StoreProduct) => void
  signUpStep: (email: string) => Promise<{ success: boolean; message: string }>
  verifySignUp: (email: string, otp: string, userData: SignUpUserData) => Promise<{ success: boolean; message: string }>
  signInStep: (email: string) => Promise<{ success: boolean; message: string }>
  verifySignIn: (email: string, otp: string) => Promise<{ success: boolean; message: string }>
  logout: () => Promise<void>
  sendOtpLoading: boolean
  otpError: string | null
  clearOtpError: () => void
  lastDevOtp: string | null
  clearLastDevOtp: () => void
  cart: CartItem[]
  addToCart: (product: StoreProduct, quantity?: number) => Promise<void>
  updateQuantity: (id: string, quantity: number) => void
  removeFromCart: (id: string) => void
  clearCart: () => Promise<void>
  cartCount: number
  cartTotal: number
  discountedTotal: number
  currentOrder: { id: string; total: number } | null
  createOrder: (result?: { id: string; total: number }) => void
  darkMode: boolean
  toggleDarkMode: () => void
  deliveryLocation: { province: string; street: string; lat?: number | null; lng?: number | null } | null
  setDeliveryLocation: (location: { province: string; street: string; lat?: number | null; lng?: number | null }) => void
}

const StoreContext = createContext<StoreContextValue | null>(null)

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authReady, setAuthReady] = useState(false)
  const [currentUser, setCurrentUser] = useState<StoredUser | null>(null)

  const [sendOtpLoading, setSendOtpLoading] = useState(false)
  const [otpError, setOtpError] = useState<string | null>(null)
  const [lastDevOtp, setLastDevOtp] = useState<string | null>(null)
  const clearOtpError = () => setOtpError(null)
  const clearLastDevOtp = () => setLastDevOtp(null)

  useEffect(() => {
    const savedAuth = window.localStorage.getItem('wafi-auth')
    if (savedAuth) {
      try {
        const parsed = JSON.parse(savedAuth) as { user: StoredUser }
        setCurrentUser(parsed.user)
        setIsAuthenticated(true)
      } catch {
        window.localStorage.removeItem('wafi-auth')
      }
    }
    setAuthReady(true)
  }, [])

  useEffect(() => {
    const { data: listener } = supabaseClient.auth.onAuthStateChange(async (event, session) => {
      try {
        if (event === 'SIGNED_OUT') {
          setCurrentUser(null)
          setIsAuthenticated(false)
          try { window.localStorage.removeItem('wafi-auth') } catch {}
          setCart([])
          return
        }

        if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') && session?.user?.id) {
          loadCart(session.user.id)
        }

        if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') && session?.user?.email) {
          if (currentUser && currentUser.email?.toLowerCase() === session.user.email.toLowerCase()) {
            return
          }
          try {
            const email = session.user.email
            const { url, anonKey } = (await import('@/lib/api-config')).apiConfig.supabase
            const res = await fetch(
              `${url}/rest/v1/users?email=eq.${encodeURIComponent(email)}&select=*&limit=1`,
              {
                method: 'GET',
                headers: { 'apikey': anonKey, 'Accept': 'application/json' },
              }
            )
            if (!res.ok) return
            const rows = await res.json()
            if (!Array.isArray(rows) || rows.length === 0) return
            const u = rows[0]
            const profile: StoredUser = {
              id: u.id,
              firstName: u.first_name,
              lastName: u.last_name,
              phoneNumber: u.phone_number,
              whatsappNumber: u.whatsapp_number,
              email: u.email,
            }
            persistAuth(profile)
          } catch (syncErr) {
            console.warn('[store-context] ⚠️ فشل مزامنة بيانات المستخدم من session:', syncErr)
          }
        }
      } catch (outer) {
        console.error('[store-context] 🔴 onAuthStateChange error:', outer)
      }
    })

    return () => {
      listener.subscription.unsubscribe()
    }
  }, [currentUser])

  const persistAuth = (user: StoredUser) => {
    setCurrentUser(user)
    setIsAuthenticated(true)
    try {
      window.localStorage.setItem('wafi-auth', JSON.stringify({ user }))
    } catch {}
  }

  // تحويل صف منتج من Supabase إلى نوع StoreProduct
  const mapProductRow = (p: any): StoreProduct => ({
    id: p.id,
    name: p.name,
    category: String(p.category_id),
    category_id: p.category_id,
    stock: p.stock,
    price: Number(p.sale_price ?? p.price),
    oldPrice: p.sale_price ? Number(p.price) : undefined,
    description: p.description,
    image: null,
  })

  // جلب السلة من Supabase مع الصور
  const loadCart = async (userId: string) => {
    try {
      const { data: rows, error } = await supabaseClient
        .from('cart_items')
        .select('quantity, product_id, products(*)')
        .eq('user_id', userId)

      if (error) throw error
      if (!rows || rows.length === 0) {
        setCart([])
        return
      }

      const productIds = rows.map((r: any) => r.product_id)
      const { data: imagesData, error: imgError } = await supabaseClient
        .from('product_images')
        .select('product_id, image_url, is_primary')
        .in('product_id', productIds)

      if (imgError) throw imgError

      const imageMap = new Map<string, string>()
      if (imagesData) {
        const grouped = new Map<string, any[]>()
        for (const img of imagesData) {
          if (!grouped.has(img.product_id)) grouped.set(img.product_id, [])
          grouped.get(img.product_id)!.push(img)
        }
        for (const [pid, imgs] of grouped) {
          const primary = imgs.find((i: any) => i.is_primary === true)
          imageMap.set(pid, (primary ?? imgs[0]).image_url)
        }
      }

      const cartItems: CartItem[] = rows.map((row: any) => {
        const product = mapProductRow(row.products)
        product.image = imageMap.get(row.product_id) ?? null
        return { ...product, quantity: row.quantity }
      })

      setCart(cartItems)
    } catch (error) {
      console.error('[store-context] فشل جلب السلة:', error)
    }
  }

  const signUpStep = async (email: string): Promise<{ success: boolean; message: string }> => {
    setSendOtpLoading(true)
    setOtpError(null)
    try {
      const result = await signUpStep1(email)
      if (!result.success) {
        setOtpError(result.message)
        return { success: false, message: result.message }
      }
      return { success: true, message: result.message }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطأ غير متوقع'
      setOtpError(msg)
      return { success: false, message: msg }
    } finally {
      setSendOtpLoading(false)
    }
  }

  const verifySignUp = async (
    email: string,
    otp: string,
    userData: SignUpUserData,
  ): Promise<{ success: boolean; message: string }> => {
    setSendOtpLoading(true)
    setOtpError(null)
    try {
      const result = await signUpStep2(email, otp, {
        email,
        firstName: userData.firstName,
        lastName: userData.lastName,
        phoneNumber: userData.phoneNumber,
        whatsappNumber: userData.whatsappNumber,
      })

      if (!result.success) {
        setOtpError(result.message)
        return { success: false, message: result.message }
      }

      if (result.user) {
        const user: StoredUser = {
          id: result.user.id,
          firstName: result.user.firstName,
          lastName: result.user.lastName,
          phoneNumber: result.user.phoneNumber,
          whatsappNumber: result.user.whatsappNumber,
          email: result.user.email,
        }
        persistAuth(user)
      }

      return { success: true, message: result.message }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطأ غير متوقع'
      setOtpError(msg)
      return { success: false, message: msg }
    } finally {
      setSendOtpLoading(false)
    }
  }

  const signInStep = async (email: string): Promise<{ success: boolean; message: string }> => {
    setSendOtpLoading(true)
    setOtpError(null)
    try {
      const result = await signInStep1(email)
      if (!result.success) {
        setOtpError(result.message)
        return { success: false, message: result.message }
      }
      return { success: true, message: result.message }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطأ غير متوقع'
      setOtpError(msg)
      return { success: false, message: msg }
    } finally {
      setSendOtpLoading(false)
    }
  }

  const verifySignIn = async (email: string, otp: string): Promise<{ success: boolean; message: string }> => {
    setSendOtpLoading(true)
    setOtpError(null)
    try {
      const result = await signInStep2(email, otp)

      if (!result.success) {
        setOtpError(result.message)
        return { success: false, message: result.message }
      }

      if (result.user) {
        const user: StoredUser = {
          id: result.user.id,
          firstName: result.user.firstName,
          lastName: result.user.lastName,
          phoneNumber: result.user.phoneNumber,
          whatsappNumber: result.user.whatsappNumber,
          email: result.user.email,
        }
        persistAuth(user)
      }

      return { success: true, message: result.message }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطأ غير متوقع'
      setOtpError(msg)
      return { success: false, message: msg }
    } finally {
      setSendOtpLoading(false)
    }
  }

  const logout = async () => {
    try {
      await supabaseClient.auth.signOut()
    } catch (signOutErr) {
      console.error('[store-context] ⚠️ فشل signOut من Supabase:', signOutErr)
    }
    setCurrentUser(null)
    setIsAuthenticated(false)
    try {
      window.localStorage.removeItem('wafi-auth')
    } catch {}
    setCart([])
  }

  const [cart, setCart] = useState<CartItem[]>([])
  const [appliedPromo, setAppliedPromo] = useState<AppliedPromo | null>(null)

  // العروض الفعّالة على المنتجات: تُقرأ مرة واحدة وتُطبّق تلقائياً على السلة
  const [offers, setOffers] = useState<Record<string, StoreOffer>>({})

  useEffect(() => {
    let active = true
    void fetchActiveOffers().then((map) => {
      if (active) setOffers(map)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('appliedPromo')
      if (saved) setAppliedPromo(JSON.parse(saved) as AppliedPromo)
    } catch {}
  }, [])

  const applyPromo = async (code: string): Promise<{ success: boolean; message: string }> => {
    if (appliedPromo) return { success: false, message: 'تم تطبيق هذا الكود مسبقاً' }

    const normalized = code.trim().toUpperCase()
    if (!normalized) return { success: false, message: 'أدخل الكود الترويجي' }

    try {
      // نقرأ تعريف الكود من قاعدة البيانات بمفتاح anon (يعتمد على RLS للقراءة العامة)
      const { data, error } = await supabaseClient
        .from('promo_codes')
        .select('code, discount_type, discount_value, min_order, scope, is_active, expires_at, usage_limit, usage_count')
        .eq('code', normalized)
        .eq('is_active', true)
        .maybeSingle()

      if (error) throw error
      if (!data) return { success: false, message: 'الكود غير صحيح أو منتهي الصلاحية' }

      if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) {
        return { success: false, message: 'انتهت صلاحية هذا الكود' }
      }

      if (data.usage_limit != null && Number(data.usage_count) >= Number(data.usage_limit)) {
        return { success: false, message: 'انتهى استخدام هذا الكود' }
      }

      const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
      const minOrder = data.min_order != null ? Number(data.min_order) : null
      if (minOrder != null && subtotal < minOrder) {
        return { success: false, message: `الحد الأدنى للطلب ${minOrder.toLocaleString('ar-SA')} ر.س` }
      }

      // النطاق: منتجات محددة فقط (نطاق كامل عند all)
      let productIds: string[] | null = null
      if (data.scope === 'specific') {
        const { data: links, error: linkError } = await supabaseClient
          .from('promo_code_products')
          .select('product_id')
          .eq('promo_code', normalized)

        if (linkError) throw linkError
        productIds = (links ?? []).map((row: any) => row.product_id)
        if (productIds.length === 0) {
          return { success: false, message: 'هذا الكود غير مرتبط بمنتجات متاحة' }
        }
      }

      const type: PromoType =
        data.discount_type === 'fixed' || data.discount_type === 'free_shipping' ? data.discount_type : 'percent'

      const promo: AppliedPromo = {
        code: data.code,
        type,
        value: Number(data.discount_value) || 0,
        minOrder,
        productIds,
        freeShipping: type === 'free_shipping',
      }

      setAppliedPromo(promo)
      try { window.localStorage.setItem('appliedPromo', JSON.stringify(promo)) } catch {}

      const successMessage =
        type === 'free_shipping'
          ? 'تم تطبيق الكود: شحن مجاني ✓'
          : type === 'percent'
            ? `تم تطبيق الكود: خصم ${promo.value}% ✓`
            : `تم تطبيق الكود: خصم ${promo.value.toLocaleString('ar-SA')} ر.س ✓`
      return { success: true, message: successMessage }
    } catch (err) {
      const e = err as { message?: string; code?: string; details?: string; hint?: string }
      console.error('[store-context] فشل التحقق من الكود الترويجي:', {
        message: e?.message, code: e?.code, details: e?.details, hint: e?.hint, raw: String(err),
      })
      return { success: false, message: 'تعذر التحقق من الكود، حاول مرة أخرى' }
    }
  }

  const removePromo = () => {
    setAppliedPromo(null)
    try { window.localStorage.removeItem('appliedPromo') } catch {}
  }

  const [wishlist, setWishlist] = useState<StoreProduct[]>([])

  useEffect(() => {
    try {
      const savedIds = JSON.parse(window.localStorage.getItem('wishlist') || '[]') as string[]
      setWishlist(savedIds.map((id) => ({ id, name: '', category: '', stock: 0, price: 0 })))
    } catch {
      setWishlist([])
    }
  }, [])

  const toggleWishlist = (product: StoreProduct) =>
    setWishlist((current) => {
      const exists = current.some((item) => item.id === product.id)
      const next = exists ? current.filter((item) => item.id !== product.id) : [...current, product]
      try { window.localStorage.setItem('wishlist', JSON.stringify(next.map((item) => item.id))) } catch {}
      return next
    })

  const isWishlisted = (id: string) => wishlist.some((item) => item.id === id)

  const [currentOrder, setCurrentOrder] = useState<{ id: string; total: number } | null>(null)
  const [darkMode, setDarkMode] = useState(false)
  const [deliveryLocation, setDeliveryLocation] = useState<{ province: string; street: string; lat?: number | null; lng?: number | null } | null>(null)

  useEffect(() => {
    try { setDarkMode(window.localStorage.getItem('wafi-الوضع') === 'داكن') } catch {}
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    document.documentElement.style.colorScheme = darkMode ? 'dark' : 'light'
    try { window.localStorage.setItem('wafi-الوضع', darkMode ? 'داكن' : 'فاتح') } catch {}
  }, [darkMode])

  const addToCart = async (product: StoreProduct, quantity = 1) => {
    if (!isAuthenticated) return
    const { data } = await supabaseClient.auth.getSession()
    const userId = data.session?.user?.id
    if (!userId) return

    const existing = cart.find((i) => i.id === product.id)
    const newQty = (existing?.quantity ?? 0) + quantity

    setCart((items) => {
      const found = items.find((item) => item.id === product.id)
      return found
        ? items.map((item) => (item.id === product.id ? { ...item, quantity: item.quantity + quantity } : item))
        : [...items, { ...product, quantity }]
    })
    toast.success('تمت إضافة المنتج إلى السلة')

    try {
      const { error } = await supabaseClient.from('cart_items').upsert(
        { user_id: userId, product_id: product.id, quantity: newQty, updated_at: new Date().toISOString() },
        { onConflict: 'user_id,product_id' as any }
      )
      if (error) throw error
    } catch (err) {
      console.error('[store-context] فشل حفظ السلة في Supabase:', err)
      loadCart(userId)
    }
  }

  const updateQuantity = async (id: string, quantity: number) => {
    if (quantity < 1) {
      removeFromCart(id)
      return
    }
    const { data } = await supabaseClient.auth.getSession()
    const userId = data.session?.user?.id
    if (!userId) return

    setCart((items) => items.map((item) => (item.id === id ? { ...item, quantity } : item)))

    try {
      await supabaseClient
        .from('cart_items')
        .update({ quantity, updated_at: new Date().toISOString() })
        .eq('user_id', userId)
        .eq('product_id', id)
    } catch (err) {
      console.error('[store-context] فشل تحديث الكمية في Supabase:', err)
    }
  }

  const removeFromCart = async (id: string) => {
    const { data } = await supabaseClient.auth.getSession()
    const userId = data.session?.user?.id
    if (!userId) return

    setCart((items) => items.filter((item) => item.id !== id))

    try {
      await supabaseClient
        .from('cart_items')
        .delete()
        .eq('user_id', userId)
        .eq('product_id', id)
    } catch (err) {
      console.error('[store-context] فشل حذف العنصر من Supabase:', err)
    }
  }

  const clearCart = async () => {
    setCart([])
    try {
      const { data } = await supabaseClient.auth.getSession()
      const userId = data.session?.user?.id
      if (userId) await supabaseClient.from('cart_items').delete().eq('user_id', userId)
    } catch (err) {
      console.error('[store-context] فشل تفريغ السلة:', err)
    }
  }

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0)
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0)

  // الكود يبقى سارياً فقط ما دام شرط الحد الأدنى محققاً مع السلة الحالية
  const promoActive = !!appliedPromo && (appliedPromo.minOrder == null || cartTotal >= appliedPromo.minOrder)

  // مبلغ الخصم: يحترم النوع (نسبة/مبلغ ثابت) والنطاق (منتجات محددة)
  const promoDiscount = useMemo(() => {
    if (!appliedPromo || !promoActive || appliedPromo.type === 'free_shipping') return 0
    const ids = appliedPromo.productIds
    const eligible = ids ? cart.filter((item) => ids.includes(item.id)) : cart
    const eligibleSubtotal = eligible.reduce((sum, item) => sum + item.price * item.quantity, 0)
    const raw = appliedPromo.type === 'percent' ? eligibleSubtotal * (appliedPromo.value / 100) : appliedPromo.value
    // لا يتجاوز الخصم قيمة المنتجات المؤهلة
    return Math.min(Number(raw.toFixed(2)), eligibleSubtotal)
  }, [appliedPromo, promoActive, cart])

  const promoFreeShipping = !!appliedPromo && promoActive && appliedPromo.type === 'free_shipping'

  // خصم العروض: يُحسب من خريطة العروض الفعّالة على عناصر السلة، بنفس منطق place_order
  const offerTotals = useMemo(() => {
    let discount = 0
    let freeShipping = false
    for (const item of cart) {
      const offer = offers[item.id]
      if (!offer) continue
      if (offer.type === 'free_shipping') {
        freeShipping = true
        continue
      }
      const percent = Math.min(100, Math.max(0, Number(offer.value) || 0))
      discount += item.price * item.quantity * (percent / 100)
    }
    // لا يتجاوز خصم العروض قيمة السلة
    return { discount: Math.min(Number(discount.toFixed(2)), cartTotal), freeShipping }
  }, [cart, offers, cartTotal])

  const offerDiscount = offerTotals.discount
  const offerFreeShipping = offerTotals.freeShipping
  const discountedTotal = Math.max(0, cartTotal - promoDiscount - offerDiscount)

  const createOrder = (result?: { id: string; total: number }) => {
    setCurrentOrder({
      id: result?.id ?? `ORD-${Math.floor(10000 + Math.random() * 89999)}`,
      total: result?.total ?? discountedTotal,
    })
    setAppliedPromo(null)
    try { window.localStorage.removeItem('appliedPromo') } catch {}
    setCart([])
  }

  const value = useMemo<StoreContextValue>(
    () => ({
      appliedPromo,
      applyPromo,
      removePromo,
      promoDiscount,
      promoFreeShipping,
      offerDiscount,
      offerFreeShipping,
      isAuthenticated,
      authReady,
      currentUser,
      wishlist,
      isWishlisted,
      toggleWishlist,
      signUpStep,
      verifySignUp,
      signInStep,
      verifySignIn,
      logout,
      sendOtpLoading,
      otpError,
      clearOtpError,
      lastDevOtp,
      clearLastDevOtp,
      cart,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      cartCount,
      cartTotal,
      discountedTotal,
      currentOrder,
      createOrder,
      darkMode,
      toggleDarkMode: () => setDarkMode((m) => !m),
      deliveryLocation,
      setDeliveryLocation,
    }),
    [
      appliedPromo, promoDiscount, promoFreeShipping, offerDiscount, offerFreeShipping, isAuthenticated, authReady, currentUser, wishlist,
      cart, cartCount, cartTotal, discountedTotal, currentOrder, darkMode, deliveryLocation,
      sendOtpLoading, otpError, lastDevOtp,
    ]
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const context = useContext(StoreContext)
  if (!context) throw new Error('يجب استخدام الحالة داخل مزود المتجر')
  return context
}
