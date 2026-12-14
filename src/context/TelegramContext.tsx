'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';

interface TelegramBackButton {
  isVisible?: boolean;
  show: () => void;
  hide: () => void;
  onClick: (callback: () => void) => void;
  offClick: (callback: () => void) => void;
}

interface TelegramWebApp {
  initData: string;
  ready: () => void;
  expand: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
  BackButton?: TelegramBackButton;
  safeAreaInset?: { top: number; bottom: number };
  contentSafeAreaInset?: { top: number; bottom: number };
  onEvent?: (event: string, callback: () => void) => void;
  offEvent?: (event: string, callback: () => void) => void;
}
export function telegramWebApp(): TelegramWebApp | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as Window & { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;
}
const TelegramContext = createContext(false);
export const useIsTelegram = () => useContext(TelegramContext);

export function TelegramProvider({ children }: { children: React.ReactNode }) {
  const [isTma, setIsTma] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    let attempts = 0;
    const initialize = () => {
      const tg = telegramWebApp();
      if (!tg?.initData) return false;
      setIsTma(true);
      document.documentElement.dataset.telegram = 'true';
      try {
        tg.ready(); tg.expand();
        tg.setHeaderColor?.('#ffffff');
        tg.setBackgroundColor?.('#f4f5f7');
        tg.setBottomBarColor?.('#ffffff');
      } catch { /* Older Telegram clients may not implement theme methods. */ }
      return true;
    };
    window.addEventListener('avtopoisk-telegram-ready', initialize);
    initialize();
    const timer = window.setInterval(() => {
      if (initialize() || ++attempts >= 40) window.clearInterval(timer);
    }, 250);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('avtopoisk-telegram-ready', initialize);
    };
  }, []);

  useEffect(() => {
    if (!isTma) return;
    const app = telegramWebApp();
    const sync = () => {
      for (const edge of ['top', 'bottom'] as const) {
        const inset = Math.max(0, app?.safeAreaInset?.[edge] || 0) + Math.max(0, app?.contentSafeAreaInset?.[edge] || 0);
        document.documentElement.style.setProperty(`--tg-inset-${edge}`, `${inset}px`);
      }
    };
    sync();
    app?.onEvent?.('safeAreaChanged', sync);
    app?.onEvent?.('contentSafeAreaChanged', sync);
    return () => {
      app?.offEvent?.('safeAreaChanged', sync);
      app?.offEvent?.('contentSafeAreaChanged', sync);
      document.documentElement.style.removeProperty('--tg-inset-top');
      document.documentElement.style.removeProperty('--tg-inset-bottom');
    };
  }, [isTma]);

  useEffect(() => {
    if (!isTma) return;
    const tg = telegramWebApp();
    const backButton = tg?.BackButton;
    if (!backButton) return;

    if (pathname === '/') {
      backButton.hide();
      return;
    }

    const handleBack = () => {
      if (window.history.length > 1) {
        router.back();
      } else {
        router.push('/');
      }
    };

    try {
      backButton.onClick(handleBack);
      backButton.show();
    } catch { /* Older Telegram clients may omit BackButton support. */ }

    return () => {
      try {
        backButton.offClick(handleBack);
      } catch {}
    };
  }, [isTma, pathname, router]);

  return <TelegramContext.Provider value={isTma}>{children}</TelegramContext.Provider>;
}
