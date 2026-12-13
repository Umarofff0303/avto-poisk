import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { CurrencyProvider } from '@/context/CurrencyContext';
import { TelegramProvider } from '@/context/TelegramContext';
import { CatalogProvider } from '@/context/CatalogContext';
import { PartListProvider } from '@/context/PartListContext';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { MarketplaceShell } from '@/components/ui/MarketplaceShell';
import { AppToaster } from '@/components/ui/AppToaster';
import './globals.css';

/* eslint-disable @next/next/no-page-custom-font -- The App Router root layout is the intended shared font location; next/font/google requires a build-time network fetch in this environment. */

export const metadata: Metadata = {
  title: 'AvtoPoisk — O‘zbekiston avto ehtiyot qismlari bozori',
  description: 'OEM, detal nomi va avtomobil modeli bo‘yicha ehtiyot qismlarni toping. Sotuvchilar bilan bog‘laning yoki narx so‘rang.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#ffffff', colorScheme: 'light' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const botUsername = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, '') || '';
  const telegramHref = /^[a-z][a-z0-9_]{4,31}$/i.test(botUsername) ? `https://t.me/${botUsername}` : null;
  return <html lang="uz" suppressHydrationWarning>
    <head>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap" rel="stylesheet" />
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
    </head>
    <body className="flex min-h-screen flex-col bg-background text-foreground antialiased" suppressHydrationWarning>
      <TelegramProvider><AuthProvider><CurrencyProvider><CatalogProvider><PartListProvider>
        <MarketplaceShell telegramHref={telegramHref}>{children}</MarketplaceShell>
        <AppToaster />
      </PartListProvider></CatalogProvider></CurrencyProvider></AuthProvider></TelegramProvider>
    </body>
  </html>;
}
