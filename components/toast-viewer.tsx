'use client'

import { useStore } from '@/context/store-context'

export function ToastViewer() {
  const { toast } = useStore()
  if (!toast) return null
  return (
    <div role="status" aria-live="polite" className="fixed inset-x-0 top-20 z-[60] flex justify-center px-4 pointer-events-none">
      <div className="rounded-2xl bg-foreground px-5 py-3 text-sm font-semibold text-background shadow-lg">{toast.message}</div>
    </div>
  )
}
