import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { CurrencyProvider } from '@/context/CurrencyContext';
import { TelegramProvider } from '@/context/TelegramContext';
import { CatalogProvider } from '@/context/CatalogContext';
import { AuthProvider } from '@/components/providers/AuthProvider';
import { MarketplaceShell } from '@/components/ui/MarketplaceShell';
import './globals.css';

export const metadata: Metadata = {
  title: 'AvtoPoisk — O‘zbekiston avto ehtiyot qismlari bozori',
  description: 'OEM, detal nomi va avtomobil modeli bo‘yicha ehtiyot qismlarni toping. Sotuvchilar bilan bog‘laning yoki narx so‘rang.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#ffffff', colorScheme: 'light' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const botUsername = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, '') || '';
  const telegramHref = /^[a-z][a-z0-9_]{4,31}$/i.test(botUsername) ? `https://t.me/${botUsername}` : null;
  return <html lang="uz" suppressHydrationWarning>
    <head><Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" /></head>
    <body className="flex min-h-screen flex-col bg-background text-foreground antialiased">
      <TelegramProvider><AuthProvider><CurrencyProvider><CatalogProvider>
        <MarketplaceShell telegramHref={telegramHref}>{children}</MarketplaceShell>
      </CatalogProvider></CurrencyProvider></AuthProvider></TelegramProvider>
    </body>
  </html>;
}
