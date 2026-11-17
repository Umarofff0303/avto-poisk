'use client';

import React, { useEffect } from 'react';
import { SessionProvider, useSession, signIn } from 'next-auth/react';

function TelegramAuthBridge() {
  const { status } = useSession();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const tg = (window as any).Telegram?.WebApp;
      if (tg) {
        try {
          tg.ready();
          tg.expand();
          // Match Telegram native UI with website's carbon stealth automotive palette
          tg.setHeaderColor?.('#09090b');
          tg.setBackgroundColor?.('#09090b');
          if (tg.enableClosingConfirmation) {
            tg.enableClosingConfirmation();
          }
        } catch {}

        if (status === 'unauthenticated' && tg.initData) {
          signIn('telegram-initdata', {
            initData: tg.initData,
            redirect: false,
          }).catch((err) => {
            console.warn('TMA auto sign-in skipped:', err);
          });
        }
      }
    }
  }, [status]);

  return null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <TelegramAuthBridge />
      {children}
    </SessionProvider>
  );
}
