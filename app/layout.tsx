import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'
import { StoreProvider } from '@/context/store-context'
import { Footer, PaletteStyles } from '@/components/store-layout'
import { Toaster } from '@/components/ui/sonner'
import { ClientHeader } from '@/components/client-header'
import { BottomNavigation } from '@/components/bottom-navigation'

export const metadata: Metadata = { title: 'wafi | كل ما تحب في مكان واحد', description: 'متجر إلكتروني عام بتجربة تسوق هادئة وبسيطة', generator: 'wafi' }
export const viewport: Viewport = { colorScheme: 'light dark', themeColor: '#F97316' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ar" dir="rtl" className="bg-background"><body className="antialiased"><PaletteStyles /><Toaster position="bottom-right" mobileOffset={{ bottom: '96px' }} expand={false} visibleToasts={3} dir="rtl" closeButton toastOptions={{ classNames: { toast: 'rounded-2xl border bg-card text-card-foreground shadow-lg shadow-black/10 backdrop-blur-xl', title: 'font-semibold text-sm', description: 'text-xs text-muted-foreground', success: 'text-foreground', error: 'text-destructive', closeButton: 'bg-background border' } }} /><StoreProvider><ClientHeader />{children}<Footer /><BottomNavigation /></StoreProvider>{process.env.NODE_ENV === 'production' && <Analytics />}</body></html> }
