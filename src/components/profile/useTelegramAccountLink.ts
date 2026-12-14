'use client';

import { useCallback, useEffect, useState } from 'react';

interface TelegramLinkResponse {
  telegramLinkUrl?: string;
  error?: string;
}

export function useTelegramAccountLink(initiallyConnected: boolean, initialUsername: string | null) {
  const [connected, setConnected] = useState(initiallyConnected);
  const [username, setUsername] = useState(initialUsername);
  const [telegramLinkUrl, setTelegramLinkUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setConnected(initiallyConnected);
    setUsername(initialUsername);
  }, [initiallyConnected, initialUsername]);

  const refreshStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/user/security', { cache: 'no-store' });
      if (!response.ok) return;
      const data = await response.json() as {
        account?: { telegramLinked?: boolean; telegramUsername?: string | null };
      };
      setConnected(Boolean(data.account?.telegramLinked));
      setUsername(data.account?.telegramUsername || null);
      if (data.account?.telegramLinked) setTelegramLinkUrl(null);
    } catch {
      // Keep the latest known connection state when the status check fails.
    }
  }, []);

  useEffect(() => {
    window.addEventListener('focus', refreshStatus);
    return () => window.removeEventListener('focus', refreshStatus);
  }, [refreshStatus]);

  const createLink = useCallback(async () => {
    setBusy(true);
    setError(null);
    setTelegramLinkUrl(null);
    try {
      const response = await fetch('/api/user/telegram-link', { method: 'POST' });
      const data = await response.json() as TelegramLinkResponse;
      if (!response.ok || !data.telegramLinkUrl) {
        throw new Error(data.error || 'Telegram ulash havolasi yaratilmadi');
      }
      setTelegramLinkUrl(data.telegramLinkUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Telegram ulash havolasi yaratilmadi');
    } finally {
      setBusy(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/user/telegram-link', { method: 'DELETE' });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error || 'Telegram ulanishi uzilmadi');
      setConnected(false);
      setUsername(null);
      setTelegramLinkUrl(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Telegram ulanishi uzilmadi');
    } finally {
      setBusy(false);
    }
  }, []);

  return { connected, username, telegramLinkUrl, busy, error, createLink, disconnect };
}
