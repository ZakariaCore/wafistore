'use client'
'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { El_Messiri } from 'next/font/google'
import { ArrowLeft, CircleCheck, Package } from 'lucide-react'
import { formatPrice, hue, useStore } from '@/components/store-layout'
import { Button } from '@/components/ui/button'

const display = El_Messiri({ subsets: ['arabic', 'latin'], weight: ['500', '600', '700'], display: 'swap' })
const D = display.className

export default function ConfirmationPage() {
	const router = useRouter()
	const { currentOrder } = useStore()

	useEffect(() => {
		if (!currentOrder) router.replace('/orders')
	}, [currentOrder, router])

	if (!currentOrder) {
		return (
			<main className="mx-auto max-w-5xl px-4 py-12 lg:px-8">
				<p role="status" className="text-center text-sm text-muted-foreground">
					جارٍ تحميل تأكيد الطلب...
				</p>
			</main>
		)
	}

	const normalizedId = currentOrder.id.replace(/^ORD-/i, '')
	const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(normalizedId)
	const trackingHref = isUuid ? `/orders/${normalizedId}/tracking` : '/orders'

	return (
		<main className="mx-auto max-w-5xl px-4 py-6 sm:py-10 lg:px-8">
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
				<div className="relative p-6 text-center sm:p-10 md:p-12">
					<span
						style={hue(0)}
						className="mx-auto grid size-20 place-items-center rounded-full bg-[var(--soft)] text-[var(--deep)] ring-1 ring-black/5"
					>
						<CircleCheck className="size-10" aria-hidden />
					</span>
					<h1 className={`${D} mt-7 text-4xl font-bold sm:text-5xl`}>تم تأكيد طلبك</h1>
					<p className="mt-3 leading-7 text-muted-foreground">
						شكراً لتسوقك من wafi. سنرسل لك تحديثات طلبك أولاً بأول.
					</p>

					<div className="mx-auto mt-8 max-w-md rounded-[1.75rem] border bg-card p-5 text-start">
						<dl className="space-y-4 text-sm">
							<div className="flex items-center justify-between gap-4">
								<dt className="flex items-center gap-2 text-muted-foreground">
									<Package className="size-4" aria-hidden />
									رقم الطلب
								</dt>
								<dd dir="ltr" className="font-bold tabular-nums">{currentOrder.id}</dd>
							</div>
							<div className="flex items-center justify-between gap-4 border-t pt-4">
								<dt className="text-muted-foreground">الإجمالي</dt>
								<dd style={hue(0)} className="font-bold tabular-nums text-[var(--deep)]">
									{formatPrice(currentOrder.total)}
								</dd>
							</div>
						</dl>
					</div>

					<div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
						<Button
							nativeButton={false}
							render={<Link href={trackingHref} />}
							size="lg"
							className="h-12 gap-2 rounded-full px-7 shadow-md shadow-black/10"
						>
							تتبع الطلب <ArrowLeft className="size-4" />
						</Button>
						<Button
							nativeButton={false}
							render={<Link href="/products" />}
							variant="outline"
							size="lg"
							className="h-12 rounded-full px-7"
						>
							متابعة التسوق
						</Button>
					</div>
				</div>
			</section>
		</main>
	)
}
