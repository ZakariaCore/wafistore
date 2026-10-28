'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { El_Messiri } from 'next/font/google'
import { Check, Info, Mail, Pencil } from 'lucide-react'
import { useStore } from '@/context/store-context'
import { hue } from '@/components/store-layout'
import { Button } from '@/components/ui/button'

/* ------------------------------- الخطوط ------------------------------- */

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const INPUT =
  'h-12 w-full rounded-2xl border border-input bg-background px-4 text-base outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring sm:text-sm'

type LoginStep = 'email' | 'otp'

export default function LoginPage() {
  const router = useRouter()
  const { signInStep, verifySignIn, sendOtpLoading, otpError, clearOtpError, lastDevOtp, clearLastDevOtp } = useStore()

  const [step, setStep] = useState<LoginStep>('email')
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sentEmail, setSentEmail] = useState('')
  const [loginSuccess, setLoginSuccess] = useState(false)

  async function handleEmailSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearOtpError()
    setError('')
    setLoading(true)

    try {
      const result = await signInStep(email)
      if (!result.success) {
        setError(result.message)
        return
      }
      setSentEmail(email)
      setStep('otp')
    } finally {
      setLoading(false)
    }
  }

  async function handleOtpSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    clearOtpError()
    setError('')
    setLoading(true)

    try {
      const result = await verifySignIn(sentEmail, otp)
      if (!result.success) {
        setError(result.message)
        return
      }
      setLoginSuccess(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!loginSuccess) return
    const timer = window.setTimeout(() => {
      router.push('/')
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [loginSuccess, router])

  function goBackToEmail() {
    clearOtpError()
    clearLastDevOtp()
    setError('')
    setOtp('')
    setStep('email')
  }

  const shownError = error || otpError
  const busy = loading || sendOtpLoading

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
                'radial-gradient(60% 70% at 15% 10%, var(--mint-soft), transparent 70%), radial-gradient(50% 60% at 90% 15%, var(--coral-soft), transparent 70%), radial-gradient(60% 70% at 70% 100%, var(--lilac-soft), transparent 70%)',
            }}
          >
            {[
              { h: 'h-24 md:h-56', hue: 1 },
              { h: 'h-32 md:h-80', hue: 0 },
              { h: 'h-28 md:h-64', hue: 2 },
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
            {loginSuccess ? (
              <div className="flex min-h-[20rem] flex-col items-center justify-center text-center animate-in fade-in duration-300 motion-reduce:animate-none" role="status">
                <span
                  style={hue(0)}
                  className="grid size-16 place-items-center rounded-t-full rounded-b-2xl bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5"
                >
                  <Check className="size-7" aria-hidden />
                </span>
                <h1 className={`${D} mt-6 text-3xl font-bold`}>تم تسجيل الدخول</h1>
                <p className="mt-2 text-sm text-muted-foreground">جاري تحويلك إلى الرئيسية...</p>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-1.5" aria-hidden>
                  <span className="h-1.5 w-8 rounded-full bg-foreground" />
                  <span className={`h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none ${step === 'otp' ? 'w-8 bg-foreground' : 'w-3 bg-foreground/25'}`} />
                </div>

                <h1 className={`${D} mt-6 text-balance text-4xl font-bold leading-tight`}>
                  {step === 'email' ? 'أهلاً بك مجدداً' : 'أدخل كود التحقق'}
                </h1>
                <p className="mt-3 text-sm leading-7 text-muted-foreground">
                  {step === 'email'
                    ? 'سجل دخولك لتتابع طلباتك وتحصل على تجربة تسوق أسهل.'
                    : 'أرسلنا لك كوداً إلى بريدك، أدخله لإكمال الدخول.'}
                </p>

                {step === 'email' && (
                  <form onSubmit={handleEmailSubmit} className="mt-8">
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
                          value={email}
                          onChange={(event) => setEmail(event.target.value)}
                          placeholder="name@example.com"
                          className={`${INPUT} ps-11 text-start`}
                        />
                      </div>
                    </label>

                    {shownError && <ErrorNote>{shownError}</ErrorNote>}

                    <Button type="submit" size="lg" disabled={busy} className="mt-5 h-12 w-full rounded-full shadow-md shadow-black/10">
                      {busy ? 'جاري الإرسال...' : 'إرسال كود التحقق'}
                    </Button>
                  </form>
                )}

                {step === 'otp' && (
                  <form onSubmit={handleOtpSubmit} className="mt-8">
                    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                      <span className="text-muted-foreground">أُرسل إلى</span>
                      <strong dir="ltr" className="break-all font-bold">
                        {sentEmail}
                      </strong>
                      <button
                        type="button"
                        onClick={goBackToEmail}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-bold text-primary underline-offset-4 hover:underline ${FOCUS}`}
                      >
                        <Pencil className="size-3" aria-hidden />
                        تعديل البريد
                      </button>
                    </div>

                    <label htmlFor="login-otp" className="sr-only">
                      كود التحقق
                    </label>
                    <input
                      id="login-otp"
                      required
                      autoFocus
                      maxLength={10}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      dir="ltr"
                      value={otp}
                      onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="••••••"
                      className="h-16 w-full rounded-2xl border border-input bg-background px-4 text-center text-3xl font-bold tabular-nums tracking-[.4em] outline-none transition-colors placeholder:font-normal placeholder:text-muted-foreground/50 focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring"
                    />

                    {process.env.NODE_ENV !== 'production' && lastDevOtp && (
                      <div style={hue(2)} className="mt-4 rounded-3xl bg-[var(--soft)] p-4 text-[var(--deep)] ring-1 ring-black/5">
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
                        <p className="mt-2 text-[11px] leading-6 opacity-80">
                          اضغط على الأرقام لملء الحقل تلقائياً. لتفعيل إرسال الرسائل عبر البريد الفعلي، أضف إعدادات Gmail أو
                          افحص إعدادات الإرسال في لوحة Supabase.
                        </p>
                      </div>
                    )}

                    {shownError && <ErrorNote>{shownError}</ErrorNote>}

                    <Button type="submit" size="lg" disabled={busy || otp.length < 6} className="mt-5 h-12 w-full rounded-full shadow-md shadow-black/10">
                      {busy ? 'جاري التحقق...' : 'تأكيد الدخول'}
                    </Button>
                  </form>
                )}

                <p className="mt-8 text-xs leading-6 text-muted-foreground">
                  بالمتابعة، أنت توافق على شروط الاستخدام وسياسة الخصوصية.
                </p>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-6 text-sm">
                  <p className="text-muted-foreground">
                    ليس عندك حساب؟{' '}
                    <Link href="/signup" className={`rounded font-bold text-primary underline-offset-4 hover:underline ${FOCUS}`}>
                      أنشئ واحداً الآن
                    </Link>
                  </p>
                  <Link href="/" className={`rounded font-bold underline decoration-accent decoration-2 underline-offset-8 hover:text-primary ${FOCUS}`}>
                    العودة للرئيسية
                  </Link>
                </div>
              </>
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
      className="mt-4 rounded-2xl bg-[var(--soft)] px-4 py-3 text-sm font-semibold leading-6 text-[var(--deep)]"
    >
      {children}
    </p>
  )
}