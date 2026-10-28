import { apiConfig } from '@/lib/api-config'
import { fetchActiveOffers } from '@/lib/product-offers'

type ApiResult<T> = { success: boolean; data?: T; error?: string }

const buildHeaders = (anonKey: string): Record<string, string> => ({
  'Content-Type': 'application/json',
  'apikey': anonKey,
  'Authorization': `Bearer ${anonKey}`,
  'Accept': 'application/json',
  'Accept-Profile': 'public',
})

// ==================== تشخيص ====================
const debug = async () => {
  const { url, anonKey } = apiConfig.supabase
  const headers = buildHeaders(anonKey)
  console.group('🚀 Supabase Diagnostic — Wafi Store')
  for (const t of ['category', 'products', 'product_images']) {
    try {
      const res = await fetch(`${url}/rest/v1/${t}?select=*&limit=3`, { headers })
      const rows = res.ok ? await res.json() : null
      console.log(
        `[${t}] status=${res.status}`,
        Array.isArray(rows) && rows[0] ? `columns=${Object.keys(rows[0]).join(', ')}` : '',
        rows
      )
    } catch (e) {
      console.log(`[${t}] error`, e)
    }
  }
  console.groupEnd()
}
if (typeof window !== 'undefined') (window as any).__debugSupabase = debug

// ==================== الفئات (مرن: جدول category أو categories + select=* + اكتشاف الأعمدة) ====================
const CATEGORY_TABLE_CANDIDATES = ['category', 'categories', 'Category', 'Categories']

export const fetchStorCategories = async (): Promise<ApiResult<any[]>> => {
  try {
    const { url, anonKey } = apiConfig.supabase
    const headers = buildHeaders(anonKey)

    let raw: any[] = []
    let errorsTried: string[] = []
    let chosenTable: string | null = null

    for (const table of CATEGORY_TABLE_CANDIDATES) {
      try {
        const res = await fetch(`${url}/rest/v1/${table}?select=*&limit=500`, { headers })
        if (!res.ok) {
          errorsTried.push(`${table}:HTTP${res.status}`)
          continue
        }
        const parsed = await res.json()
        if (Array.isArray(parsed)) {
          raw = parsed
          chosenTable = table
          break
        }
      } catch (e) {
        errorsTried.push(`${table}:${e instanceof Error ? e.message : String(e)}`)
      }
    }

    if (!Array.isArray(raw) || raw.length === 0) {
      const diagMsg = chosenTable
        ? `تم الوصول للجدول "${chosenTable}" لكنه يعيد 0 صفوف. التأكد من: (1) وجود بيانات فعلية فيه (2) تفعيل سياسة RLS للـ SELECT بدور anon/authenticated على الجدول (3) عدم وجود filter يخفي كل الصفوف.`
        : errorsTried.length > 0
          ? `فشل الوصول لأي جدول من الفئات. المحاولات: ${errorsTried.join(', ')}. التأكد من اسم الجدول في Supabase (category أم categories) ومن صلاحيات RLS.`
          : 'لا توجد بيانات فئات.'
      console.warn('[fetchStorCategories] 🔴 فارغ أو غير صالح:', { chosenTable, errorsTried, rawSample: raw, rawType: typeof raw, rawLen: Array.isArray(raw) ? raw.length : 'N/A' })
      if (errorsTried.length > 0) {
        return { success: false, error: diagMsg, data: [] }
      }
      return { success: false, error: diagMsg, data: [] }
    }

    const cols = Object.keys(raw[0] || {})
    const pickCol = (patterns: RegExp[], fallback = '') =>
      cols.find((c) => patterns.some((p) => p.test(c))) || fallback

    const idCol = pickCol([/^id$/i, /^category_id$/i, /^uuid$/i], 'id')
    const nameCol = pickCol([/^name$/i, /^title$/i, /^category_name$/i, /^label$/i], 'name')
    const imgCol = pickCol([/^(image|img|image_url|img_url|photo|photo_url|cover|thumbnail|picture|icon)$/i])
    const tagsCol = pickCol([/^tags?$/i, /^keywords?$/i, /^attributes?$/i, /^meta$/i])
    const countCol = pickCol([/^count$/i, /^products_count$/i, /^items_count$/i, /^total$/i])
    const descCol = pickCol([/^description$/i, /^desc$/i, /^summary$/i])

    const data = raw.map((c) => {
      const rawId = idCol ? c[idCol] : c.id
      const rawImg = imgCol ? c[imgCol] : null
      const rawName = nameCol ? c[nameCol] : null
      return {
        id: rawId != null ? String(rawId) : `cat-${Math.random().toString(36).slice(2, 8)}`,
        name: (rawName && String(rawName).trim()) || 'فئة',
        img: rawImg && typeof rawImg === 'string' ? rawImg.trim() : (c.image || c.img || c.image_url || c.img_url || null),
        tags: tagsCol && Array.isArray(c[tagsCol]) ? c[tagsCol] : (Array.isArray(c.tags) ? c.tags : []),
        count: countCol ? (c[countCol] != null ? String(c[countCol]) : '') : '',
        description: descCol ? c[descCol] || '' : '',
        _sourceTable: chosenTable,
      }
    })

    console.log(`[fetchStorCategories] ✅ table=${chosenTable}, rows=${data.length}, cols=${cols.join(',')}, sample=`, data.slice(0, 2))
    return { success: true, data }
  } catch (err) {
    console.error('[fetchStorCategories] 🟥 catch error:', err)
    return {
      success: false,
      error: err instanceof Error ? err.message : 'خطأ غير معروف',
      data: [],
    }
  }
}

// ==================== المنتجات + الصور من product_images ====================
export const fetchStoreProducts = async (categoryId?: string): Promise<ApiResult<any[]>> => {
  try {
    const { url, anonKey } = apiConfig.supabase
    const headers = buildHeaders(anonKey)

    // 1. الفئات
    const catRes = await fetchStorCategories()
    const catById: Record<string, any> = {}
    const catByName: Record<string, any> = {}
    if (catRes.success && catRes.data) {
      catRes.data.forEach((c) => {
        if (c.id != null) catById[String(c.id)] = c
        if (c.name) catByName[c.name] = c
      })
    }

    // 2. حل category_id
    let resolvedCategoryId: any = undefined
    if (categoryId && categoryId !== 'الكل') {
      const match = catById[String(categoryId)] || catByName[String(categoryId)]
      resolvedCategoryId = match ? match.id : categoryId
    }

    // 3. المنتجات من جدول products فقط
    let productsQuery = `${url}/rest/v1/products?select=*`
    if (resolvedCategoryId !== undefined) {
      productsQuery += `&category_id=eq.${encodeURIComponent(String(resolvedCategoryId))}`
    }
    const productsRes = await fetch(productsQuery, { headers })
    if (!productsRes.ok) {
      return { success: false, error: `فشل جلب المنتجات: HTTP ${productsRes.status}`, data: [] }
    }
    const rawProducts = await productsRes.json()
    if (!Array.isArray(rawProducts) || rawProducts.length === 0) {
      return { success: true, data: [] }
    }

    // 4. الصور من جدول product_images فقط
    let images: any[] = []
    const imagesRes = await fetch(`${url}/rest/v1/product_images?select=*`, { headers })
    if (imagesRes.ok) {
      const rows = await imagesRes.json()
      if (Array.isArray(rows)) images = rows
    }

    // 5. العروض الفعّالة: تظهر مباشرة على المنتج مع العدّاد المتبقي
    const offers = await fetchActiveOffers()

    const imgCols = images[0] ? Object.keys(images[0]) : []
    const imgPid = imgCols.find((c) => /^(product_id|products_id|product_fk)$/i.test(c)) || 'product_id'
    const imgUrl = imgCols.find((c) => /^(image_url|img_url|url|image|img|src|photo|photo_url)$/i.test(c)) || 'image_url'
    const imgPrimary = imgCols.find((c) => /^(is_primary|primary|is_main|main|default|is_default)$/i.test(c)) || 'is_primary'

    const pCols = Object.keys(rawProducts[0])
    const pick = (patterns: RegExp[], fallback: string) =>
      pCols.find((c) => patterns.some((p) => p.test(c))) || fallback

    const idCol = pick([/^id$/i], 'id')
    const nameCol = pick([/^name$/i, /^title$/i], 'name')
    const descCol = pick([/^description$/i, /^desc$/i], 'description')
    const priceCol = pick([/^price$/i], 'price')
    const oldPriceCol = pick([/^old_price$/i, /^original_price$/i, /^compare_at_price$/i], '')
    const stockCol = pick([/^stock$/i, /^quantity$/i, /^qty$/i], 'stock')
    const statusCol = pick([/^status$/i, /^active$/i, /^is_active$/i], '')
    const ratingCol = pick([/^rating$/i, /^rate$/i, /^stars$/i], '')
    const reviewsCol = pick([/^reviews_count$/i, /^review_count$/i, /^reviews$/i, /^comments_count$/i], '')
    const badgeCol = pick([/^badge$/i, /^tag$/i, /^label$/i], '')
    const categoryIdCol = pick([/^category_id$/i, /^category$/i], 'category_id')
    const inlineImgCol = pCols.find((c) =>
      /^(image|img|image_url|photo|photo_url|cover|thumbnail)$/i.test(c)
    )

    const result = rawProducts.map((p) => {
      const pid = p[idCol]
      const related = images.filter((i) => String(i[imgPid]) === String(pid))
      const primary = related.find((i) =>
        i[imgPrimary] === true ||
        i[imgPrimary] === 'true' ||
        i[imgPrimary] === 1 ||
        i[imgPrimary] === 'primary'
      )
      const image =
        (primary && primary[imgUrl]) ||
        (related[0] && related[0][imgUrl]) ||
        (inlineImgCol ? p[inlineImgCol] : null) ||
        null

      const category = catById[String(p[categoryIdCol])] || null
      const status = statusCol ? p[statusCol] : undefined
      const active =
        status === undefined || status === null || status === true || status === 1 ||
        String(status).toLowerCase() === 'active' || String(status) === 'نشط'

      return {
        id: String(pid),
        name: p[nameCol] || 'منتج',
        category: category?.name || String(p[categoryIdCol] || ''),
        category_id: p[categoryIdCol],
        stock: Number(p[stockCol] ?? 0),
        price: Number(p[priceCol] ?? 0),
        oldPrice: oldPriceCol && p[oldPriceCol] != null ? Number(p[oldPriceCol]) : undefined,
        rating: ratingCol && p[ratingCol] != null ? Number(p[ratingCol]) : 0,
        reviews: reviewsCol && p[reviewsCol] != null ? Number(p[reviewsCol]) : 0,
        image,
        images: related.map((i) => i[imgUrl]).filter(Boolean),
        description: p[descCol] || '',
        badge: badgeCol ? p[badgeCol] || undefined : undefined,
        offer: offers[String(pid)] ?? null,
        active,
      }
    }).filter((p) => p.active)

    return { success: true, data: result }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'خطأ غير معروف',
      data: [],
    }
  }
}

// ==================== تفاصيل منتج واحد ====================
export const fetchStoreProductById = async (id: string): Promise<ApiResult<any>> => {
  try {
    const list = await fetchStoreProducts()
    if (!list.success) return { success: false, error: list.error }
    const found = (list.data || []).find((p) => String(p.id) === String(id))
    return found ? { success: true, data: found } : { success: false, error: 'المنتج غير موجود' }
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'خطأ غير معروف',
    }
  }
}
