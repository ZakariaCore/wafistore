'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { El_Messiri } from 'next/font/google'
import { Check, Info, Mail, MessageCircle, Pencil, Phone } from 'lucide-react'
import { useStore } from '@/context/store-context'
import { hue } from '@/components/store-layout'
import { Button } from '@/components/ui/button'

/* ------------------------------- الخطوط ------------------------------- */

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const INPUT =
  'h-12 w-full rounded-2xl border border-input bg-background px-4 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring sm:text-sm'

type SignupStep = 'details' | 'otp' | 'confirm'

type FormData = {
  firstName: string
  lastName: string
  phone: string
  whatsapp: string
  email: string
}

const STEPS: SignupStep[] = ['details', 'otp', 'confirm']

const COPY: Record<SignupStep, { title: string; text: string }> = {
  details: {
    title: 'إنشاء حساب',
    text: 'أدخل بياناتك، ثم تحقق من بريدك الإلكتروني لإكمال إنشاء الحساب.',
  },
  otp: {
    title: 'أدخل رمز التحقق',
    text: 'أرسلنا لك رمزاً إلى بريدك، أدخله لإنشاء حسابك.',
  },
  confirm: { title: '', text: '' },
}

export default function SignupPage() {
  const router = useRouter()
  const { signUpStep, verifySignUp, sendOtpLoading, otpError, clearOtpError, lastDevOtp, clearLastDevOtp } = useStore()

  const [step, setStep] = useState<SignupStep>('details')
  const [form, setForm] = useState<FormData>({
    firstName: '',
    lastName: '',
    phone: '',
    whatsapp: '',
    email: '',
  })
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [userData, setUserData] = useState<FormData | null>(null)

  const updateField = (field: keyof FormData, value: string) =>
    setForm((current) => ({ ...current, [field]: value }))

  const displayEmail = useMemo(() => userData?.email ?? form.email, [userData, form.email])

  async function handleDetailsSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearOtpError()
    setError('')
    setLoading(true)

    try {
      const result = await signUpStep(form.email)
      if (!result.success) {
        setError(result.message)
        return
      }
      setUserData({ ...form })
      setStep('otp')
    } finally {
      setLoading(false)
    }
  }

  async function handleOtpSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!userData) return
    clearOtpError()
    setError('')
    setLoading(true)

    try {
      const result = await verifySignUp(userData.email, otp, {
        firstName: userData.firstName,
        lastName: userData.lastName,
        phoneNumber: userData.phone,
        whatsappNumber: userData.whatsapp,
      })

      if (!result.success) {
        setError(result.message)
        return
      }

      setSuccessMessage(result.message || 'تم إنشاء حسابك بنجاح')
      setStep('confirm')
    } finally {
      setLoading(false)
    }
  }

  function goBackToDetails() {
    clearOtpError()
    clearLastDevOtp()
    setError('')
    setOtp('')
    setStep('details')
  }

  useEffect(() => {
    if (step !== 'confirm') return
    const timer = window.setTimeout(() => {
      router.push('/products')
    }, 2000)
    return () => window.clearTimeout(timer)
  }, [step, router])

  const shownError = error || otpError
  const busy = loading || sendOtpLoading
  const stepIndex = STEPS.indexOf(step)

  return (
    <main className="overflow-x-clip !px-0 !pt-0">
      <div className="mx-auto flex min-h-[70vh] max-w-5xl items-center px-4 py-6 sm:py-10 lg:px-8">
        <div className="grid w-full overflow-hidden rounded-[2rem] border bg-card sm:rounded-[2.75rem] md:grid-cols-[1fr_1fr]">
          {/* ============================== اللوحة البصرية ============================== */}
          <aside
            aria-hidden
            className="relative flex min-h-40 items-end justify-center gap-3 overflow-hidden px-8 pt-8 md:min-h-[34rem] md:justify-start md:px-12"
            style={{
              backgroundImage:
                'radial-gradient(60% 70% at 85% 10%, var(--lilac-soft), transparent 70%), radial-gradient(50% 60% at 10% 15%, var(--sky-soft), transparent 70%), radial-gradient(60% 70% at 40% 100%, var(--rose-soft), transparent 70%)',
            }}
          >
            {[
              { h: 'h-28 md:h-64', hue: 3 },
              { h: 'h-24 md:h-56', hue: 4 },
              { h: 'h-32 md:h-80', hue: 5 },
            ].map((a, i) => (
              <span
                key={i}
                style={hue(a.hue)}
                className={`${a.h} w-16 rounded-t-full bg-[var(--soft)] ring-1 ring-black/5 md:w-24`}
              />
            ))}
          </aside>

          {/* ============================== النموذج ============================== */}
          <section className="p-6 sm:p-10 md:p-12">
            <div className="flex items-center gap-1.5" aria-hidden>
              {STEPS.map((s, i) => (
                <span
                  key={s}
                  className={`h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                    i <= stepIndex ? 'w-8 bg-foreground' : 'w-3 bg-foreground/25'
                  }`}
                />
              ))}
            </div>

            {step !== 'confirm' && (
              <>
                <h1 className={`${D} mt-6 text-balance text-4xl font-bold leading-tight`}>{COPY[step].title}</h1>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">{COPY[step].text}</p>
              </>
            )}

            {step === 'details' && (
              <form onSubmit={handleDetailsSubmit} className="mt-8 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="flex flex-col gap-2 text-sm font-semibold">
                    الاسم
                    <input
                      required
                      autoComplete="given-name"
                      value={form.firstName}
                      onChange={(event) => updateField('firstName', event.target.value)}
                      placeholder="الاسم الأول"
                      className={INPUT}
                    />
                  </label>
                  <label className="flex flex-col gap-2 text-sm font-semibold">
                    الكنية
                    <input
                      required
                      autoComplete="family-name"
                      value={form.lastName}
                      onChange={(event) => updateField('lastName', event.target.value)}
                      placeholder="الكنية"
                      className={INPUT}
                    />
                  </label>
                </div>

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
                      pattern="[0-9+\s]{9,15}"
                      title="أدخل رقماً صحيحاً (9 إلى 15 رقماً)"
                      value={form.phone}
                      onChange={(event) => updateField('phone', event.target.value)}
                      placeholder="٠٥٠ ١٢٣ ٤٥٦٧"
                      className={`${INPUT} ps-11`}
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-2 text-sm font-semibold">
                  رقم الواتساب
                  <div className="relative">
                    <MessageCircle
                      className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
                    <input
                      required
                      type="tel"
                      inputMode="tel"
                      pattern="[0-9+\s]{9,15}"
                      title="أدخل رقماً صحيحاً (9 إلى 15 رقماً)"
                      value={form.whatsapp}
                      onChange={(event) => updateField('whatsapp', event.target.value)}
                      placeholder="٠٥٠ ١٢٣ ٤٥٦٧"
                      className={`${INPUT} ps-11`}
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-2 text-sm font-semibold">
                  البريد الإلكتروني
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
                    <input
                      required
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      dir="ltr"
                      value={form.email}
                      onChange={(event) => updateField('email', event.target.value)}
                      placeholder="name@example.com"
                      className={`${INPUT} ps-11 text-start`}
                    />
                  </div>
                </label>

                {shownError && <ErrorNote>{shownError}</ErrorNote>}

                <Button type="submit" size="lg" disabled={busy} className="mt-2 h-12 w-full rounded-full shadow-md shadow-black/10">
                  {busy ? 'جاري الإرسال...' : 'إرسال رمز التحقق'}
                </Button>
              </form>
            )}

            {step === 'otp' && (
              <form onSubmit={handleOtpSubmit} className="mt-8 space-y-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="text-muted-foreground">أُرسل إلى</span>
                  <strong dir="ltr" className="break-all font-bold">
                    {displayEmail}
                  </strong>
                  <button
                    type="button"
                    onClick={goBackToDetails}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-primary underline-offset-4 hover:underline ${FOCUS}`}
                  >
                    <Pencil className="size-3" aria-hidden />
                    تعديل البيانات
                  </button>
                </div>

                <label htmlFor="signup-otp" className="sr-only">
                  رمز التحقق
                </label>
                <input
                  id="signup-otp"
                  required
                  autoFocus
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 10))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  dir="ltr"
                  maxLength={10}
                  placeholder="••••••"
                  className="h-16 w-full rounded-2xl border border-input bg-background px-4 text-center text-3xl font-bold tabular-nums tracking-[.4em] outline-none transition-colors placeholder:font-normal placeholder:text-muted-foreground/50 focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring"
                />

                {process.env.NODE_ENV !== 'production' && lastDevOtp && (
                  <div style={hue(2)} className="rounded-3xl bg-[var(--soft)] p-4 text-[var(--deep)] ring-1 ring-black/5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="flex items-center gap-2 text-sm font-bold">
                        <Info className="size-4 shrink-0" aria-hidden />
                        كود التجربة (للتطوير فقط)
                      </p>
                      <button
                        type="button"
                        title="اضغط للنسخ والملء التلقائي"
                        onClick={() => {
                          if (typeof navigator !== 'undefined' && 'clipboard' in navigator) {
                            void navigator.clipboard.writeText(lastDevOtp)
                          }
                          setOtp(lastDevOtp)
                        }}
                        className={`rounded-full bg-white/60 px-4 py-1.5 font-mono text-lg font-bold tracking-[0.3em] hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/15 ${FOCUS}`}
                      >
                        {lastDevOtp}
                      </button>
                    </div>
                  </div>
                )}

                {shownError && <ErrorNote>{shownError}</ErrorNote>}

                <Button type="submit" size="lg" disabled={busy || otp.length < 6} className="mt-2 h-12 w-full rounded-full shadow-md shadow-black/10">
                  {busy ? 'جاري التحقق...' : 'تأكيد الرمز وإنشاء الحساب'}
                </Button>
              </form>
            )}

            {step === 'confirm' && (
              <div
                role="status"
                className="flex min-h-[22rem] flex-col items-center justify-center text-center animate-in fade-in duration-300 motion-reduce:animate-none"
              >
                <span
                  style={hue(0)}
                  className="grid size-16 place-items-center rounded-t-full rounded-b-2xl bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5"
                >
                  <Check className="size-7" aria-hidden />
                </span>
                <h1 className={`${D} mt-6 text-balance text-3xl font-bold leading-tight`}>
                  {successMessage || 'تم إنشاء حسابك بنجاح'}
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">ستنتقل تلقائياً إلى صفحة المنتجات خلال ثانيتين.</p>
                <Button size="lg" onClick={() => router.push('/products')} className="mt-7 h-12 rounded-full px-8 shadow-md shadow-black/10">
                  الانتقال الآن إلى المنتجات
                </Button>
              </div>
            )}

            {step !== 'confirm' && (
              <div className="mt-8 border-t pt-6 text-sm">
                <p className="text-muted-foreground">
                  لديك حساب؟{' '}
                  <Link href="/login" className={`rounded font-bold text-primary underline-offset-4 hover:underline ${FOCUS}`}>
                    تسجيل الدخول
                  </Link>
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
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