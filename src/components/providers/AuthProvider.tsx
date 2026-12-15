'use client';
import { useEffect, useRef } from 'react';
import { SessionProvider, useSession, signIn } from 'next-auth/react';
import { telegramWebApp, useIsTelegram } from '@/context/TelegramContext';
function TelegramAuthBridge() {
  const { status } = useSession();
  const isTma = useIsTelegram();
  const attempted = useRef(false);
  useEffect(() => {
    const tg = telegramWebApp();
    if (window.location.pathname === '/bot-connect') return;
    if (!isTma || status !== 'unauthenticated' || !tg?.initData || attempted.current) return;
    attempted.current = true;
    void signIn('telegram-initdata', { initData: tg.initData, redirect: false }).catch(() => { attempted.current = false; });
  }, [status, isTma]);
  return null;
}
export function AuthProvider({ children }: { children: React.ReactNode }) {
  return <SessionProvider><TelegramAuthBridge />{children}</SessionProvider>;
}
