'use client'

import { APIProvider, Map, useMap } from '@vis.gl/react-google-maps'
import { useEffect, useRef, useState } from 'react'
import { El_Messiri } from 'next/font/google'
import { Briefcase, Home, LocateFixed, MapPin, Pencil, Search, X } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { hue } from '@/components/store-layout'

/* ------------------------------- الخطوط ------------------------------- */

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

/* ------------------------------- الألوان ------------------------------- */
/* نفس لوحة بقية الصفحات، معرّفة هنا لأن النافذة قد تُفتح من أي صفحة */
const PALETTE_CSS = `
.wafi-picker {
  --mint-soft: oklch(0.93 0.05 175);  --mint-deep: oklch(0.42 0.09 185);
  --coral-soft: oklch(0.92 0.06 45);  --coral-deep: oklch(0.5 0.15 35);
  --butter-soft: oklch(0.95 0.08 95); --butter-deep: oklch(0.48 0.1 80);
  --lilac-soft: oklch(0.93 0.05 300); --lilac-deep: oklch(0.44 0.13 300);
  --sky-soft: oklch(0.93 0.04 235);   --sky-deep: oklch(0.43 0.11 245);
  --rose-soft: oklch(0.93 0.05 10);   --rose-deep: oklch(0.48 0.15 10);
}
.dark .wafi-picker {
  --mint-soft: oklch(0.3 0.045 185);  --mint-deep: oklch(0.86 0.08 175);
  --coral-soft: oklch(0.3 0.05 40);   --coral-deep: oklch(0.86 0.09 45);
  --butter-soft: oklch(0.32 0.05 90); --butter-deep: oklch(0.88 0.09 95);
  --lilac-soft: oklch(0.3 0.05 300);  --lilac-deep: oklch(0.86 0.08 300);
  --sky-soft: oklch(0.3 0.045 240);   --sky-deep: oklch(0.86 0.07 235);
  --rose-soft: oklch(0.3 0.05 10);    --rose-deep: oklch(0.86 0.08 10);
}
`

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const FIELD =
  'h-12 min-w-0 rounded-2xl border border-input bg-background px-4 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring sm:text-sm'

const LABELS: { value: string; Icon: React.ComponentType<{ className?: string }>; h: number }[] = [
  { value: 'المنزل', Icon: Home, h: 0 },
  { value: 'العمل', Icon: Briefcase, h: 4 },
  { value: 'آخر', Icon: Pencil, h: 3 },
]

type Position = [number, number]
type AddressDetails = { province: string; street: string; lat: number; lng: number; label: string }
type SearchResult = { displayName: string; position?: Position; placeId?: string }

const defaultPosition: Position = [36.19314, 37.117818]
const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? ''

function MapSync({ position, zoom }: { position: Position; zoom: number }) {
  const map = useMap()
  const initialRender = useRef(true)

  useEffect(() => {
    if (!map) return
    if (initialRender.current) {
      initialRender.current = false
      return
    }
    map.panTo({ lat: position[0], lng: position[1] })
    map.setZoom(zoom)
  }, [map, position, zoom])

  return null
}

export function LocationPicker({ onClose, onConfirm }: { onClose: () => void; onConfirm?: (location: AddressDetails) => void }) {
  const [position, setPosition] = useState<Position>(defaultPosition)
  const [latitude, setLatitude] = useState('')
  const [longitude, setLongitude] = useState('')
  const [zoom, setZoom] = useState(13)
  const [province, setProvince] = useState('جاري تحديد المحافظة...')
  const [street, setStreet] = useState('جاري تحديد الشارع...')
  const [error, setError] = useState('')
  const [isLocating, setIsLocating] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [label, setLabel] = useState('المنزل')
  const [customLabel, setCustomLabel] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const locationTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const skipNextSearch = useRef(false)

  const reverseGeocode = async (next: Position) => {
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${next[0]}&lon=${next[1]}&accept-language=ar`)
      if (!response.ok) throw new Error('Reverse geocoding failed')
      const address = (await response.json()).address ?? {}
      setProvince(address.state || address.province || address.city || address.town || address.county || 'لم يتم تحديد المحافظة')
      setStreet(address.road || address.neighbourhood || address.suburb || 'لم يتم تحديد الشارع')
    } catch {
      setProvince('لم يتم تحديد المحافظة')
      setStreet('لم يتم تحديد الشارع')
    } finally {
      setIsLocating(false)
    }
  }

  const selectPosition = (next: Position, nextZoom?: number) => {
    if (!Number.isFinite(next[0]) || !Number.isFinite(next[1]) || next[0] < -90 || next[0] > 90 || next[1] < -180 || next[1] > 180) {
      setError('تأكد من أن الموقع داخل الخريطة')
      return
    }
    setPosition(next)
    setLatitude(next[0].toFixed(6))
    setLongitude(next[1].toFixed(6))
    if (nextZoom) setZoom(nextZoom)
    setError('')
    setIsLocating(true)
    void reverseGeocode(next)
  }

  useEffect(() => {
    if (skipNextSearch.current) {
      skipNextSearch.current = false
      return
    }
    const query = searchQuery.trim()
    if (query.length < 2) {
      setSearchResults([])
      setIsSearching(false)
      return
    }

    let cancelled = false
    const timer = window.setTimeout(() => {
      const search = async () => {
        setIsSearching(true)
        setError('')
        const googleMaps = (globalThis as typeof globalThis & { google?: any }).google

        try {
          const autocomplete = googleMaps?.maps?.places?.AutocompleteSuggestion
          const response = autocomplete
            ? await autocomplete.fetchAutocompleteSuggestions({ input: query, language: 'ar', region: 'SY' })
            : null
          const predictions: SearchResult[] = (response?.suggestions ?? []).flatMap((suggestion: any) => {
            const prediction = suggestion.placePrediction
            return prediction
              ? [{ displayName: prediction.text.toString(), placeId: prediction.placeId }]
              : []
          })

          if (cancelled) return
          if (predictions.length) {
            setSearchResults(predictions.slice(0, 6))
            return
          }

          const geocoder = googleMaps?.maps?.Geocoder ? new googleMaps.maps.Geocoder() : null
          if (!geocoder) {
            setSearchResults([])
            setError('تعذر البحث عن الموقع. حاول مرة أخرى.')
            return
          }

          const matches = await new Promise<any[]>((resolve, reject) => {
            try {
              geocoder.geocode({ address: query, language: 'ar' }, (results: any[], status: string) => {
                if (status === 'OK' && results?.length) resolve(results)
                else if (status === 'ZERO_RESULTS') resolve([])
                else reject(new Error('Geocoder request failed'))
              })
            } catch (geocoderError) {
              reject(geocoderError)
            }
          })

          if (cancelled) return
          setSearchResults(matches.slice(0, 6).map((match) => ({
            displayName: match.formatted_address || match.name || query,
            placeId: match.place_id,
            position: [match.geometry.location.lat(), match.geometry.location.lng()] as Position,
          })))
          if (!matches.length) setError('لم يتم العثور على نتائج مطابقة')
        } catch {
          if (!cancelled) {
            setSearchResults([])
            setError('تعذر البحث عن الموقع. حاول مرة أخرى.')
          }
        } finally {
          if (!cancelled) setIsSearching(false)
        }
      }

      void search()
    }, 300)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [searchQuery])

  const selectSearchResult = async (result: SearchResult) => {
    setSearchResults([])
    setError('')
    if (result.position) {
      if (result.displayName !== searchQuery) {
        skipNextSearch.current = true
        setSearchQuery(result.displayName)
      }
      selectPosition(result.position, 17)
      return
    }

    const googleMaps = (globalThis as typeof globalThis & { google?: any }).google
    const Place = googleMaps?.maps?.places?.Place
    if (!Place || !result.placeId) {
      setError('تعذر تحديد الموقع المختار. حاول مرة أخرى.')
      return
    }

    try {
      const place = new Place({ id: result.placeId, requestedLanguage: 'ar' })
      await place.fetchFields({ fields: ['location', 'displayName', 'formattedAddress'] })
      const location = place.location
      if (!location) throw new Error('Selected place has no location')
      const selectedName = place.displayName?.toString() || place.formattedAddress?.toString() || result.displayName
      if (selectedName !== searchQuery) {
        skipNextSearch.current = true
        setSearchQuery(selectedName)
      }
      selectPosition([location.lat(), location.lng()], 17)
    } catch {
      setError('تعذر تحديد الموقع المختار. حاول مرة أخرى.')
    }
  }

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('يرجى السماح بالوصول إلى الموقع في إعدادات المتصفح')
      return
    }
    if (locationTimer.current) clearTimeout(locationTimer.current)
    setIsLocating(true)
    setError('')
    locationTimer.current = setTimeout(() => {
      setIsLocating(false)
      setError('تعذر تحديد موقعك تلقائياً. فعّل إذن الموقع أو اختره من الخريطة.')
    }, 12000)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (locationTimer.current) clearTimeout(locationTimer.current)
        locationTimer.current = null
        selectPosition([coords.latitude, coords.longitude], 17)
      },
      () => {
        if (locationTimer.current) clearTimeout(locationTimer.current)
        locationTimer.current = null
        setIsLocating(false)
        setError('تعذر تحديد موقعك تلقائياً. فعّل إذن الموقع أو اختره من الخريطة.')
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 },
    )
  }

  const coordinateInput = `${latitude}, ${longitude}`
  const hasPicked = latitude.trim() !== '' && longitude.trim() !== ''
  const finalLabel = label === 'آخر' ? customLabel.trim() : label

  const updateFromCoordinates = () => {
    const [rawLatitude, rawLongitude] = coordinateInput.split(',').map((value) => value.trim())
    const nextLatitude = Number(rawLatitude)
    const nextLongitude = Number(rawLongitude)
    if (!rawLatitude || !rawLongitude || !Number.isFinite(nextLatitude) || !Number.isFinite(nextLongitude)) {
      setError('اكتب الإحداثيات بهذا الشكل: 36.193140, 37.117818')
      return
    }
    selectPosition([nextLatitude, nextLongitude], 16)
  }

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
      if (locationTimer.current) clearTimeout(locationTimer.current)
    }
  }, [onClose])

  if (!apiKey) {
    return (
      <div className="wafi-picker fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm" role="status" dir="rtl">
        <style>{PALETTE_CSS}</style>
        <div style={hue(5)} className="flex items-center gap-4 rounded-[1.75rem] border bg-background p-5 text-foreground shadow-xl">
          <p className="text-sm font-semibold">مفتاح خرائط Google غير مُعدّ</p>
          <button
            type="button"
            onClick={onClose}
            className={`grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-foreground/5 ${FOCUS}`}
            aria-label="إغلاق"
          >
            <X className="size-5" />
          </button>
        </div>
      </div>
    )
  }

  return (
    <APIProvider apiKey={apiKey} libraries={['places']}>
      <div
        className="wafi-picker fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 backdrop-blur-sm sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-title"
        dir="rtl"
      >
        <style>{PALETTE_CSS}</style>
        <div className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[2rem] border bg-background text-foreground shadow-2xl animate-in slide-in-from-bottom duration-300 motion-reduce:animate-none sm:max-h-[calc(100dvh-2rem)] sm:rounded-[2rem]">
          {/* ============================== الترويسة ============================== */}
          <div className="flex shrink-0 items-start justify-between gap-4 border-b p-4 sm:p-6">
            <div className="flex items-start gap-3">
              <span style={hue(0)} className="grid size-11 shrink-0 place-items-center rounded-t-full rounded-b-xl bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5">
                <MapPin className="size-5" aria-hidden />
              </span>
              <div>
                <h2 id="location-title" className={`${D} text-2xl font-bold leading-tight`}>حدد موقع التوصيل</h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">ابحث عن مكان أو حرّك الخريطة ليبقى الدبوس في المنتصف.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className={`grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-foreground/5 ${FOCUS}`}
              aria-label="إغلاق"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* ============================== المحتوى ============================== */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="flex flex-col gap-5 p-4 sm:p-6">
              {/* البحث */}
              <div className="relative">
                <label htmlFor="location-search" className="mb-2 block text-sm font-semibold">البحث عن منطقة أو محل</label>
                <div className="relative">
                  <Search className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <input
                    id="location-search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="اكتب اسم المنطقة أو الشارع أو المحل"
                    className={`${FIELD} w-full rounded-full ps-11 pe-28`}
                    autoComplete="off"
                  />
                  {isSearching && (
                    <span className="pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">جاري البحث...</span>
                  )}
                </div>
                {searchResults.length > 0 && (
                  <ul className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-3xl border bg-background p-1.5 shadow-xl">
                    {searchResults.map((result, index) => (
                      <li key={result.placeId || `${result.displayName}-${index}`}>
                        <button
                          type="button"
                          onClick={() => void selectSearchResult(result)}
                          className={`flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-start text-sm hover:bg-foreground/5 ${FOCUS}`}
                        >
                          <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                          <span className="min-w-0 flex-1 leading-6">{result.displayName}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* الخريطة */}
              <div className="relative h-[300px] overflow-hidden rounded-3xl border sm:h-[360px]">
                <Map
                  defaultCenter={{ lat: position[0], lng: position[1] }}
                  defaultZoom={zoom}
                  gestureHandling="greedy"
                  draggable={true}
                  disableDefaultUI={false}
                  zoomControl={true}
                  mapTypeControl={true}
                  streetViewControl={false}
                  fullscreenControl={true}
                  mapTypeId="roadmap"
                  onClick={(event) => {
                    const p = event.detail.latLng
                    if (p) {
                      setSearchResults([])
                      selectPosition([p.lat, p.lng])
                    }
                  }}
                  onDragend={(event) => {
                    const center = event.map.getCenter()
                    if (center) selectPosition([center.lat(), center.lng()])
                  }}
                  onZoomChanged={(event) => setZoom(event.detail.zoom)}
                  className="size-full"
                >
                  <MapSync position={position} zoom={zoom} />
                </Map>
                {/* الدبوس: يبقى في المنتصف. لا يعتمد على globals.css */}
                <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
                  <div
                    aria-hidden="true"
                    className="size-7 rounded-[50%_50%_50%_0] border-[3px] border-white bg-primary shadow-lg shadow-black/30"
                    style={{ transform: 'rotate(-45deg) translateY(-8px)' }}
                  >
                    <span className="m-[5px] block size-2 rounded-full bg-white" />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={useCurrentLocation}
                disabled={isLocating}
                aria-busy={isLocating}
                className={`inline-flex h-12 items-center justify-center gap-2 rounded-full border bg-card px-5 text-sm font-semibold hover:bg-foreground/5 disabled:cursor-wait disabled:opacity-70 ${FOCUS}`}
              >
                <LocateFixed className="size-4" aria-hidden />
                {isLocating ? 'جاري تحديد الموقع...' : 'استخدام موقعي الحالي'}
              </button>

              {/* تسمية العنوان */}
              <fieldset>
                <legend className="mb-3 text-sm font-semibold">تسمية العنوان</legend>
                <div className="flex flex-wrap gap-2">
                  {LABELS.map(({ value, Icon, h }) => {
                    const active = label === value
                    return (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setLabel(value)}
                        style={hue(h)}
                        className={`inline-flex h-11 items-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors ${FOCUS} ${
                          active
                            ? 'border-transparent bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5'
                            : 'bg-card hover:border-transparent hover:bg-[var(--soft)] hover:text-[var(--deep)]'
                        }`}
                      >
                        <Icon className="size-4" aria-hidden />
                        {value}
                      </button>
                    )
                  })}
                </div>
                {label === 'آخر' && (
                  <input
                    value={customLabel}
                    onChange={(event) => setCustomLabel(event.target.value)}
                    className={`${FIELD} mt-3 w-full`}
                    placeholder="اكتب اسم العنوان"
                    aria-label="اسم العنوان"
                  />
                )}
              </fieldset>

              {/* الإحداثيات */}
              <div>
                <label htmlFor="coordinates" className="text-sm font-semibold">الإحداثيات</label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    id="coordinates"
                    value={coordinateInput}
                    onChange={(event) => {
                      const [nextLatitude = '', nextLongitude = ''] = event.target.value.split(',').map((value) => value.trim())
                      setLatitude(nextLatitude)
                      setLongitude(nextLongitude)
                    }}
                    placeholder="36.193140, 37.117818"
                    className={`${FIELD} flex-1 tabular-nums`}
                    inputMode="decimal"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={updateFromCoordinates}
                    className={`inline-flex h-12 items-center justify-center rounded-full border bg-card px-6 text-sm font-semibold hover:bg-foreground/5 ${FOCUS}`}
                  >
                    بحث
                  </button>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">أدخل خط العرض ثم خط الطول مفصولين بفاصلة.</p>
              </div>

              {/* المحافظة والشارع (للعرض فقط) */}
              <dl className="grid gap-3 sm:grid-cols-2">
                <div style={hue(0)} className="rounded-3xl bg-[var(--soft)] px-4 py-3 text-[var(--deep)]">
                  <dt className="text-xs font-semibold opacity-70">المحافظة</dt>
                  <dd className="mt-0.5 font-bold" aria-live="polite">{province}</dd>
                </div>
                <div style={hue(4)} className="rounded-3xl bg-[var(--soft)] px-4 py-3 text-[var(--deep)]">
                  <dt className="text-xs font-semibold opacity-70">اسم الشارع</dt>
                  <dd className="mt-0.5 font-bold" aria-live="polite">{street}</dd>
                </div>
              </dl>
            </div>
          </div>

          {/* ============================== التذييل ============================== */}
          <div className="shrink-0 border-t bg-background p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-6">
            {error && (
              <p
                role="alert"
                style={hue(5)}
                className="mb-3 rounded-2xl bg-[var(--soft)] px-4 py-3 text-center text-sm font-semibold leading-6 text-[var(--deep)]"
              >
                {error}
              </p>
            )}
            <button
              type="button"
              disabled={!hasPicked}
              onClick={() => {
                onConfirm?.({ province, street, lat: position[0], lng: position[1], label: finalLabel || 'عنواني' })
                onClose()
              }}
              className={buttonVariants({ size: 'lg', className: 'h-12 w-full rounded-full shadow-md shadow-black/10 disabled:opacity-60' })}
            >
              تأكيد الموقع
            </button>
          </div>
        </div>
      </div>
    </APIProvider>
  )
}

export default LocationPicker