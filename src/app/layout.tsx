import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import Link from 'next/link';
import { CurrencyProvider } from '@/context/CurrencyContext';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { CurrencyToggle } from '@/components/ui/CurrencyToggle';
import { UserNav } from '@/components/ui/UserNav';
import { AiChatWidget } from '@/components/ai/AiChatWidget';
import { Car, Search, PlusCircle, Wallet, Shield, Send } from 'lucide-react';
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
    <html lang="uz" className="dark" suppressHydrationWarning>
      <head>
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />
      </head>
      <body
        suppressHydrationWarning
        className="flex min-h-screen flex-col bg-background text-foreground antialiased"
      >
        <AuthProvider>
          <CurrencyProvider>
          {/* Top Navbar */}
          <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#09090b]/90 backdrop-blur-xl">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
              <Link href="/" className="group flex items-center gap-2.5 font-display text-lg font-bold tracking-display text-zinc-100">
                <span className="flex h-8 w-8 items-center justify-center border border-teal-400/40 bg-teal-400/10 text-teal-300 transition-colors group-hover:bg-teal-400/15">
                  <Car className="h-4 w-4" />
                </span>
                <span>AVTO<span className="text-zinc-500">POISK</span></span>
              </Link>

              {/* Desktop Navigation */}
              <nav className="hidden items-center gap-7 text-[12px] font-medium tracking-wide text-zinc-400 md:flex">
                <Link href="/" className="transition-colors hover:text-teal-300">
                  QIDIRUV
                </Link>
                <Link href="/seller/register" className="transition-colors text-amber-400 hover:text-amber-300 font-semibold">
                  DO‘KON OCHISH
                </Link>
                <Link href="/seller/listings/new" className="transition-colors hover:text-zinc-100">
                  E’LON BERISH
                </Link>
                <Link href="/seller/import" className="transition-colors hover:text-zinc-100">
                  OMMAVIY YUKLASH
                </Link>
                <Link href="/seller/wallet" className="transition-colors hover:text-zinc-100">
                  HAMYON
                </Link>
              </nav>

              {/* Global Currency Toggle, Telegram Bot & User Profile */}
              <div className="flex items-center gap-2.5 sm:gap-3">
                <a
                  href="https://t.me/AvtoPoiskapp"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden md:inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-[11px] font-bold text-sky-400 hover:bg-sky-500/20 hover:border-sky-500/50 transition-all active:scale-98"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>@AvtoPoiskapp</span>
                </a>
                <CurrencyToggle />
                <UserNav />
              </div>
            </div>
          </header>

          {/* Main Content Area */}
          <main className="flex-1 pb-20 md:pb-8">
            {children}
          </main>

          {/* Mobile Bottom Navigation for TMA & Smartphone View */}
          <nav className="fixed bottom-0 left-0 right-0 z-40 flex h-16 items-center justify-around border-t border-white/[0.08] bg-[#09090b]/95 backdrop-blur-xl md:hidden tma-safe-area">
            <Link href="/" className="flex flex-col items-center gap-1 text-[10px] font-medium tracking-wide text-zinc-400 transition-colors hover:text-teal-300">
              <Search className="h-5 w-5" />
              <span>Qidiruv</span>
            </Link>
            <Link href="/seller/listings/new" className="flex flex-col items-center gap-1 text-[10px] font-medium tracking-wide text-zinc-400 transition-colors hover:text-teal-300">
              <PlusCircle className="h-5 w-5" />
              <span>E'lon</span>
            </Link>
            <Link href="/seller/import" className="flex flex-col items-center gap-1 text-[10px] font-medium tracking-wide text-zinc-400 transition-colors hover:text-teal-300">
              <Car className="h-5 w-5" />
              <span>Import</span>
            </Link>
            <Link href="/seller/wallet" className="flex flex-col items-center gap-1 text-[10px] font-medium tracking-wide text-zinc-400 transition-colors hover:text-teal-300">
              <Wallet className="h-5 w-5" />
              <span>Hamyon</span>
            </Link>
            <Link href="/admin" className="flex flex-col items-center gap-1 text-[10px] font-medium tracking-wide text-zinc-400 transition-colors hover:text-teal-300">
              <Shield className="h-5 w-5" />
              <span>Admin</span>
            </Link>
          </nav>

          {/* Global Floating AI Auto Consultant Widget */}
          <AiChatWidget />
        </CurrencyProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

