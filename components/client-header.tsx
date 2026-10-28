'use client'

import { useEffect, useState } from 'react'
import { Header } from '@/components/store-layout'

export function ClientHeader() {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // مكان محجوز بارتفاع شريط الإعلان + الهيدر العائم، حتى لا يقفز المحتوى عند الظهور
  if (!mounted) return <div aria-hidden className="h-28" />
  return <Header />
}