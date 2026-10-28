import { El_Messiri } from 'next/font/google'
import { hue } from '@/components/store-layout'

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

export function StateBlock({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <section className="mt-8 rounded-[2rem] border border-dashed px-6 py-16 text-center sm:py-20">
      <div aria-hidden className="mx-auto flex h-20 items-end justify-center gap-2.5">
        {['h-12', 'h-20', 'h-14'].map((h, i) => (
          <span
            key={i}
            style={hue([2, 4, 0][i])}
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