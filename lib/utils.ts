import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPrice(value: number | string | null | undefined): string {
  const num = typeof value === 'number' ? value : Number(value ?? 0)
  if (!Number.isFinite(num)) return '0 ر.س'
  try {
    return `${num.toLocaleString('ar-SA', { maximumFractionDigits: 2, minimumFractionDigits: 0 })} ر.س`
  } catch {
    return `${Math.round(num).toLocaleString()} ر.س`
  }
}
