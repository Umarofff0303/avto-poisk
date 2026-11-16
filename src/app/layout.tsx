import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import Link from 'next/link';
import { CurrencyProvider } from '@/context/CurrencyContext';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { CurrencyToggle } from '@/components/ui/CurrencyToggle';
import { UserNav } from '@/components/ui/UserNav';
import { Car, Search, PlusCircle, Wallet, Shield, Bell } from 'lucide-react';
import './globals.css';

export const metadata: Metadata = {
  title: 'AvtoPoisk — O‘zbekiston avto ehtiyot qismlari bozori',
  description: 'O‘zbekistondagi eng yirik avtomobil ehtiyot qismlari va aksessuarlari platformasi. Web, Telegram Mini App va Telegram Bot.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="uz">
      <head>
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />
      </head>
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased dark:bg-slate-950 dark:text-slate-100">
        <AuthProvider>
          <CurrencyProvider>
          {/* Top Navbar */}
          <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
            <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
              <Link href="/" className="flex items-center gap-2 font-bold text-lg text-blue-600">
                <Car className="h-6 w-6" />
                <span>AvtoPoisk</span>
              </Link>

              {/* Desktop Navigation */}
              <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
                <Link href="/" className="hover:text-blue-600 transition-colors">
                  Qismlar
                </Link>
                <Link href="/seller/listings/new" className="hover:text-blue-600 transition-colors">
                  + E'lon qo'shish
                </Link>
                <Link href="/seller/wallet" className="hover:text-blue-600 transition-colors">
                  Hamyon
                </Link>
                <Link href="/admin" className="hover:text-blue-600 transition-colors text-amber-600 dark:text-amber-400">
                  Admin
                </Link>
              </nav>

              {/* Global Currency Toggle & User Profile */}
              <div className="flex items-center gap-3">
                <CurrencyToggle />
                <UserNav />
              </div>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="flex-1 pb-16 md:pb-6">
            {children}
          </main>

          {/* Mobile Bottom Navigation for TMA & Smartphone View */}
          <nav className="fixed bottom-0 left-0 right-0 z-40 flex h-14 items-center justify-around border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-900/95 tma-safe-area">
            <Link href="/" className="flex flex-col items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-blue-600">
              <Search className="h-5 w-5" />
              <span>Qidiruv</span>
            </Link>
            <Link href="/seller/listings/new" className="flex flex-col items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-blue-600">
              <PlusCircle className="h-5 w-5" />
              <span>E'lon</span>
            </Link>
            <Link href="/seller/wallet" className="flex flex-col items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-blue-600">
              <Wallet className="h-5 w-5" />
              <span>Hamyon</span>
            </Link>
            <Link href="/admin" className="flex flex-col items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 hover:text-amber-700">
              <Shield className="h-5 w-5" />
              <span>Admin</span>
            </Link>
          </nav>
        </CurrencyProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

