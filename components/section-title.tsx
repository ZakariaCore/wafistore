import { El_Messiri } from 'next/font/google'
import { hue } from '@/components/store-layout'

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

export function SectionTitle({
  color,
  Icon,
  children,
  id,
}: {
  color: number
  Icon: React.ComponentType<{ className?: string }>
  children: React.ReactNode
  id?: string
}) {
  return (
    <h2 id={id} style={hue(color)} className={`${D} mb-5 flex items-center gap-3 text-2xl font-bold`}>
      <span className="grid size-10 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5">
        <Icon className="size-5" />
      </span>
      {children}
    </h2>
  )
}