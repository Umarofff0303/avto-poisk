'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';

export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
}

export interface MainButton {
  show: () => void;
  hide: () => void;
  setText: (text: string) => void;
  enable: () => void;
  disable: () => void;
  onClick: (handler: () => void) => void;
  offClick: (handler: () => void) => void;
}

export interface BackButton {
  show: () => void;
  hide: () => void;
  onClick: (handler: () => void) => void;
  offClick: (handler: () => void) => void;
}

export interface UseTelegramWebAppResult {
  isTMA: boolean;
  telegramUser: TelegramUser | null;
  initData: string | null;
  colorScheme: 'light' | 'dark';
  viewportHeight: number;
  expand: () => void;
  close: () => void;
  showAlert: (message: string) => void;
  showConfirm: (message: string) => Promise<boolean>;
  hapticFeedback: (type: 'impact' | 'notification' | 'selection') => void;
  setHeaderColor: (color: string) => void;
  ready: () => void;
  mainButton: MainButton;
  backButton: BackButton;
  initDataValid: boolean;
}

function getWebApp() {
  if (typeof window === 'undefined') return null;
  return (window as Window & { Telegram?: { WebApp?: any } }).Telegram?.WebApp ?? null;
}

const noopMainButton: MainButton = {
  show: () => {},
  hide: () => {},
  setText: () => {},
  enable: () => {},
  disable: () => {},
  onClick: () => {},
  offClick: () => {},
};

const noopBackButton: BackButton = {
  show: () => {},
  hide: () => {},
  onClick: () => {},
  offClick: () => {},
};

export function useTelegramWebApp(): UseTelegramWebAppResult {
  const [isTMA, setIsTMA] = useState(false);
  const [telegramUser, setTelegramUser] = useState<TelegramUser | null>(null);
  const [initData, setInitData] = useState<string | null>(null);
  const [colorScheme, setColorScheme] = useState<'light' | 'dark'>('light');
  const [viewportHeight, setViewportHeight] = useState(
    typeof window !== 'undefined' ? window.innerHeight : 600
  );
  // initDataValid is false by default; server-side validation must set this explicitly
  const [initDataValid] = useState(false);

  useEffect(() => {
    const webApp = getWebApp();
    if (!webApp) return;

    const hasInitData = typeof webApp.initData === 'string' && webApp.initData.length > 0;
    setIsTMA(hasInitData);

    if (webApp.initDataUnsafe?.user) {
      setTelegramUser(webApp.initDataUnsafe.user as TelegramUser);
    }

    setInitData(webApp.initData ?? null);
    setColorScheme(webApp.colorScheme === 'dark' ? 'dark' : 'light');

    const height = webApp.viewportStableHeight ?? webApp.viewportHeight ?? window.innerHeight;
    setViewportHeight(height);

    const handleViewportChange = () => {
      const app = getWebApp();
      if (app) {
        setViewportHeight(app.viewportStableHeight ?? app.viewportHeight ?? window.innerHeight);
        setColorScheme(app.colorScheme === 'dark' ? 'dark' : 'light');
      }
    };

    webApp.onEvent?.('viewportChanged', handleViewportChange);
    webApp.onEvent?.('themeChanged', handleViewportChange);

    return () => {
      webApp.offEvent?.('viewportChanged', handleViewportChange);
      webApp.offEvent?.('themeChanged', handleViewportChange);
    };
  }, []);

  const expand = useCallback(() => getWebApp()?.expand?.(), []);
  const close = useCallback(() => getWebApp()?.close?.(), []);
  const ready = useCallback(() => getWebApp()?.ready?.(), []);

  const showAlert = useCallback((message: string) => {
    const webApp = getWebApp();
    if (webApp?.showAlert) {
      webApp.showAlert(message);
    } else {
      toast.info(message);
    }
  }, []);

  const showConfirm = useCallback((message: string): Promise<boolean> => {
    const webApp = getWebApp();
    if (webApp?.showConfirm) {
      return new Promise<boolean>((resolve) => {
        webApp.showConfirm(message, (confirmed: boolean) => resolve(confirmed));
      });
    }
    toast.info(message);
    return Promise.resolve(false);
  }, []);

  const hapticFeedback = useCallback(
    (type: 'impact' | 'notification' | 'selection') => {
      const webApp = getWebApp();
      if (!webApp?.HapticFeedback) return;
      if (type === 'impact') {
        webApp.HapticFeedback.impactOccurred('medium');
      } else if (type === 'notification') {
        webApp.HapticFeedback.notificationOccurred('success');
      } else if (type === 'selection') {
        webApp.HapticFeedback.selectionChanged();
      }
    },
    []
  );

  const setHeaderColor = useCallback((color: string) => {
    getWebApp()?.setHeaderColor?.(color);
  }, []);

  const mainButton: MainButton = {
    show: () => getWebApp()?.MainButton?.show?.(),
    hide: () => getWebApp()?.MainButton?.hide?.(),
    setText: (text: string) => getWebApp()?.MainButton?.setText?.(text),
    enable: () => getWebApp()?.MainButton?.enable?.(),
    disable: () => getWebApp()?.MainButton?.disable?.(),
    onClick: (handler: () => void) => getWebApp()?.MainButton?.onClick?.(handler),
    offClick: (handler: () => void) => getWebApp()?.MainButton?.offClick?.(handler),
  };

  const backButton: BackButton = {
    show: () => getWebApp()?.BackButton?.show?.(),
    hide: () => getWebApp()?.BackButton?.hide?.(),
    onClick: (handler: () => void) => getWebApp()?.BackButton?.onClick?.(handler),
    offClick: (handler: () => void) => getWebApp()?.BackButton?.offClick?.(handler),
  };

  if (typeof window === 'undefined') {
    // SSR-safe fallback
    return {
      isTMA: false,
      telegramUser: null,
      initData: null,
      colorScheme: 'light',
      viewportHeight: 600,
      expand: () => {},
      close: () => {},
      showAlert: () => {},
      showConfirm: () => Promise.resolve(false),
      hapticFeedback: () => {},
      setHeaderColor: () => {},
      ready: () => {},
      mainButton: noopMainButton,
      backButton: noopBackButton,
      initDataValid: false,
    };
  }

  return {
    isTMA,
    telegramUser,
    initData,
    colorScheme,
    viewportHeight,
    expand,
    close,
    showAlert,
    showConfirm,
    hapticFeedback,
    setHeaderColor,
    ready,
    mainButton,
    backButton,
    initDataValid,
  };
}
