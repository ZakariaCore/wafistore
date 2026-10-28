import Link from 'next/link'
import { El_Messiri } from 'next/font/google'
import { Plus } from 'lucide-react'

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className
const HUES = ['mint', 'coral', 'butter', 'lilac', 'sky', 'rose'] as const

function hue(index: number): React.CSSProperties {
  const name = HUES[((index % HUES.length) + HUES.length) % HUES.length]
  return { '--soft': `var(--${name}-soft)`, '--deep': `var(--${name}-deep)` } as React.CSSProperties
}

type Section = { title: string; paragraphs?: string[]; items?: string[] }

export function LegalPage({ title, intro, sections }: { title: string; intro: string; sections: Section[] }) {
  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-4 sm:pt-6 lg:px-8">
      <section
        className="relative overflow-hidden rounded-[2rem] border sm:rounded-[2.75rem]"
        style={{
          backgroundImage:
            'radial-gradient(55% 90% at 10% 0%, var(--mint-soft), transparent 70%), radial-gradient(45% 80% at 90% 10%, var(--coral-soft), transparent 70%), radial-gradient(50% 90% at 70% 100%, var(--lilac-soft), transparent 70%)',
        }}
      >
        <div aria-hidden className="pointer-events-none absolute bottom-0 end-10 hidden items-end gap-3 md:flex">
          {['h-24 w-14', 'h-36 w-14', 'h-28 w-14'].map((size, index) => (
            <span key={index} style={hue([1, 0, 2][index])} className={`${size} rounded-t-full bg-[var(--soft)] ring-1 ring-black/5`} />
          ))}
        </div>
        <div className="relative p-7 text-center sm:p-10">
          <p style={hue(0)} className="mb-3 text-sm font-bold text-[var(--deep)]">wafi</p>
          <h1 className={`${D} text-4xl font-bold sm:text-5xl`}>{title}</h1>
          <p className="mx-auto mt-4 max-w-2xl leading-8 text-foreground/70">{intro}</p>
        </div>
      </section>

      <div className="mt-8 space-y-4">
        {sections.map((section, index) => (
          <section key={section.title} style={hue(index)} className="rounded-[1.75rem] border bg-card p-6 sm:p-8">
            <h2 className={`${D} mb-4 flex items-center gap-3 text-2xl font-bold`}>
              <span aria-hidden className="size-2.5 rounded-full bg-[var(--deep)]" />
              {section.title}
            </h2>
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph} className="mb-3 text-sm leading-8 text-muted-foreground">
                {paragraph}
              </p>
            ))}
            {section.items && (
              <ul className="list-disc space-y-2 ps-6 leading-8 text-muted-foreground marker:text-[var(--deep)]">
                {section.items.map((item) => <li key={item}>{item}</li>)}
              </ul>
            )}
          </section>
        ))}
      </div>

      <div className="mt-8 text-center text-sm text-muted-foreground">
        للاستفسارات،{' '}
        <Link
          href="https://wa.me/"
          className="inline-flex rounded-full px-2 py-1 font-bold underline decoration-accent decoration-2 underline-offset-8 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
        >
          تواصل معنا عبر واتساب
        </Link>
        .
      </div>
    </main>
  )
}

export const legalSections = {
 privacy: [{ title: 'حماية بياناتك', paragraphs: ['نحرص في wafi على حماية بياناتك الشخصية والتعامل معها بمسؤولية وشفافية. توضح هذه السياسة نوع البيانات التي نجمعها وكيف نستخدمها ونحميها.'] }, { title: 'البيانات التي نجمعها', items: ['الاسم والكنية.', 'رقم الهاتف ورقم الواتساب.', 'البريد الإلكتروني.', 'عنوان التوصيل ومعلومات الطلب.'] }, { title: 'كيف نستخدم بياناتك', paragraphs: ['نستخدم البيانات لمعالجة الطلبات، والتواصل معك بشأن التوصيل، وتحسين تجربة التسوق، والرد على استفساراتك. لا نبيع بياناتك الشخصية لأطراف أخرى.'] }, { title: 'حماية البيانات والتشفير', paragraphs: ['نطبق إجراءات تقنية وتنظيمية مناسبة لحماية بياناتك من الوصول غير المصرح به، ونستخدم قنوات آمنة عند نقل المعلومات الحساسة.'] }, { title: 'حقوقك والكوكيز', paragraphs: ['يمكنك طلب الاطلاع على بياناتك أو تصحيحها أو حذفها. نستخدم ملفات تعريف الارتباط الضرورية لتشغيل الموقع وتحسينه، ويمكنك التحكم بها من إعدادات متصفحك.'] }, { title: 'الأسئلة والتواصل', paragraphs: ['لأي سؤال متعلق بالخصوصية أو لحذف بياناتك، تواصل معنا عبر قنوات الدعم المتاحة في الموقع.'] }],
 terms: [{ title: 'نطاق الخدمة', paragraphs: ['يوفر wafi منصة تسوق إلكترونية لعرض المنتجات وإتمام الطلبات وتنسيق التوصيل داخل سوريا.'] }, { title: 'حقوق والتزامات المستخدم', items: ['تقديم معلومات صحيحة ومحدثة عند إنشاء الحساب أو الطلب.', 'الحفاظ على سرية بيانات الدخول.', 'استخدام الموقع لأغراض قانونية ومشروعة فقط.'] }, { title: 'الأنشطة غير القانونية', paragraphs: ['يُحظر استخدام الموقع للتحايل أو الإساءة أو انتهاك حقوق الآخرين أو تنفيذ أي نشاط يخالف القوانين النافذة.'] }, { title: 'المسؤولية والتعويضات', paragraphs: ['نبذل جهدنا لتقديم معلومات دقيقة، لكن قد تتغير الأسعار أو التوفر. يلتزم المستخدم بتعويض wafi عن الأضرار الناتجة عن إساءة استخدام الخدمة.'] }, { title: 'تعديل الشروط وحل النزاعات', paragraphs: ['قد نحدّث هذه الشروط عند الحاجة. نسعى أولاً إلى حل أي نزاع ودياً عبر التواصل مع الدعم، ثم بالطرق النظامية المتاحة.'] }],
 shipping: [{ title: 'مناطق التوصيل', paragraphs: ['نوصل لجميع مناطق سوريا، وقد يختلف وقت الوصول حسب المحافظة والعنوان وظروف النقل.'] }, { title: 'رسوم ووقت الشحن', items: ['توصيل مجاني للطلبات فوق 200 ر.س.', 'وقت التوصيل المتوقع: 1-3 أيام عمل.', 'تظهر تفاصيل التوصيل عند تأكيد الطلب.'] }, { title: 'تتبع الشحنة', paragraphs: ['يمكنك متابعة حالة طلبك باستخدام رقم الطلب من صفحة طلباتي أو عبر التواصل مع الدعم.'] }, { title: 'الشحن المتعطل', paragraphs: ['إذا تأخرت الشحنة أو تعذر الوصول، تواصل معنا مع رقم الطلب لنساعدك في تحديث العنوان أو إعادة جدولة التوصيل.'] }],
 returns: [{ title: 'مدة الإرجاع', paragraphs: ['يمكنك طلب الإرجاع خلال 14 يوم من تاريخ الاستلام.'] }, { title: 'شروط الإرجاع', items: ['أن يكون المنتج في حالته الأصلية وغير مستخدم.', 'إرفاق تفاصيل الطلب وسبب الإرجاع.', 'قد تطبق شروط خاصة على بعض المنتجات.'] }, { title: 'عملية الإرجاع', paragraphs: ['تواصل مع الدعم برقم الطلب، انتظر اعتماد الطلب، ثم اتبع تعليمات تسليم المنتج. نفحص المنتج قبل اعتماد الاسترجاع.'] }, { title: 'استرجاع الأموال', paragraphs: ['تتم معالجة المبلغ المستحق خلال 7-10 أيام عمل بعد اعتماد الإرجاع، بحسب طريقة الدفع والجهة المالية.'] }, { title: 'منتجات غير قابلة للإرجاع', paragraphs: ['المنتجات المستخدمة أو المتضررة بعد الاستلام، والمنتجات الشخصية أو المفتوحة التي لا يمكن إعادة بيعها، قد لا تكون قابلة للإرجاع.'] }]
} as const

export function FaqPage() {
  const faqs = [
    { q: 'كيفية الدفع؟', a: 'نوفر خيارات الدفع المتاحة عند تأكيد الطلب.' },
    { q: 'هل التوصيل مجاني؟', a: 'التوصيل مجاني للطلبات فوق 200 ليرة سورية.' },
    { q: 'كيفية الإرجاع؟', a: 'يمكنك طلب الإرجاع خلال 14 يوم من الاستلام وفق الشروط.' },
    { q: 'كم وقت التوصيل؟', a: 'يستغرق التوصيل عادةً 1-3 أيام عمل.' },
    { q: 'هل يوجد دعم عملاء؟', a: 'نعم، تواصل معنا عبر واتساب للحصول على الدعم.' },
    { q: 'كيفية تتبع الطلب؟', a: 'استخدم رقم الطلب من صفحة طلباتي لمتابعة الشحنة.' },
    { q: 'هل أقدر أغير طلبي؟', a: 'تواصل مع الدعم سريعاً قبل تجهيز الطلب لتعديل بياناته.' },
  ]

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-4 sm:pt-6 lg:px-8">
      <section
        className="relative mb-8 overflow-hidden rounded-[2rem] border sm:rounded-[2.75rem]"
        style={{
          backgroundImage:
            'radial-gradient(55% 90% at 10% 0%, var(--mint-soft), transparent 70%), radial-gradient(45% 80% at 90% 10%, var(--coral-soft), transparent 70%), radial-gradient(50% 90% at 70% 100%, var(--lilac-soft), transparent 70%)',
        }}
      >
        <div aria-hidden className="pointer-events-none absolute bottom-0 end-10 hidden items-end gap-3 md:flex">
          {['h-24 w-14', 'h-36 w-14', 'h-28 w-14'].map((size, index) => (
            <span key={index} style={hue([1, 0, 2][index])} className={`${size} rounded-t-full bg-[var(--soft)] ring-1 ring-black/5`} />
          ))}
        </div>
        <div className="relative p-7 text-center sm:p-10">
          <p className="mb-3 text-sm font-semibold text-primary">مساعدتك تهمنا</p>
          <h1 className={`${D} text-4xl font-bold sm:text-5xl`}>الأسئلة الشائعة</h1>
          <p className="mt-4 leading-8 text-foreground/70">إجابات سريعة عن أكثر الأسئلة شيوعاً.</p>
        </div>
      </section>

      <div className="space-y-3">
        {faqs.map(({ q, a }, index) => (
          <details key={q} style={hue(index)} className="group rounded-[1.75rem] border bg-card p-5 sm:p-6">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {q}
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)] transition-transform group-open:rotate-45">
                <Plus className="size-4" />
              </span>
            </summary>
            <p className="mt-4 text-sm leading-8 text-muted-foreground">{a}</p>
          </details>
        ))}
      </div>
    </main>
  )
}

export default LegalPage
