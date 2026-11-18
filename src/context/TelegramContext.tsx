'use client';

import { createContext, useContext, useEffect, useState } from 'react';

interface TelegramWebApp {
  initData: string;
  ready: () => void;
  expand: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
  openTelegramLink?: (url: string) => void;
}
export function telegramWebApp(): TelegramWebApp | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as Window & { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;
}
const TelegramContext = createContext(false);
export const useIsTelegram = () => useContext(TelegramContext);

export function TelegramProvider({ children }: { children: React.ReactNode }) {
  const [isTma, setIsTma] = useState(false);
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
    if (initialize()) return;
    const timer = window.setInterval(() => {
      if (initialize() || ++attempts >= 40) window.clearInterval(timer);
    }, 250);
    return () => window.clearInterval(timer);
  }, []);
  return <TelegramContext.Provider value={isTma}>{children}</TelegramContext.Provider>;
}
