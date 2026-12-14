'use client';

import { ExternalLink, Send, Unlink } from 'lucide-react';
import { useTelegramAccountLink } from './useTelegramAccountLink';

export function TelegramAccountLinkCard({
  connected,
  username,
}: {
  connected: boolean;
  username: string | null;
}) {
  const link = useTelegramAccountLink(connected, username);

  const handleDisconnect = () => {
    if (window.confirm('Telegram ulanishini uzasizmi? Botdagi rol orqali kirish o‘chadi.')) {
      void link.disconnect();
    }
  };

  return (
    <section aria-labelledby="telegram-link-title" className="rounded-md border border-[#E2E5EA] bg-white p-4">
      <h2 id="telegram-link-title" className="flex items-center gap-2 text-sm font-bold text-[#182230]">
        <Send className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
        Telegram bilan kirish
      </h2>
      <p className="mt-1 text-xs leading-5 text-[#667085]">
        Botga shu AvtoPoisk akkauntini ulang. Botda ham shu akkauntning roli ishlaydi.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2" aria-live="polite">
        {link.connected ? (
          <>
            <span className="text-xs font-semibold text-emerald-700">
              {link.username ? `@${link.username} ulangan` : 'Telegram ulangan'}
            </span>
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={link.busy}
              className="inline-flex min-h-10 items-center gap-1.5 rounded border border-[#CBD1DA] px-3 text-xs font-semibold text-[#52647A] hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-50"
            >
              <Unlink size={14} aria-hidden="true" />
              Telegramni uzish
            </button>
          </>
        ) : link.telegramLinkUrl ? (
          <a
            href={link.telegramLinkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded bg-[var(--accent)] px-3 text-xs font-bold text-white hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
          >
            <ExternalLink size={14} aria-hidden="true" />
            Telegram botni ochish
          </a>
        ) : (
          <button
            type="button"
            onClick={() => void link.createLink()}
            disabled={link.busy}
            className="inline-flex min-h-10 items-center gap-1.5 rounded bg-[var(--accent)] px-3 text-xs font-bold text-white hover:bg-[var(--accent-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 disabled:opacity-50"
          >
            <Send size={14} aria-hidden="true" />
            {link.busy ? 'Havola tayyorlanmoqda…' : 'Telegramni ulash'}
          </button>
        )}
        {link.telegramLinkUrl && !link.connected && (
          <span className="text-xs text-[#667085]">Havola 10 daqiqa amal qiladi va bir marta ishlaydi.</span>
        )}
      </div>
      {link.error && <p role="alert" className="mt-2 text-xs text-red-700">{link.error}</p>}
    </section>
  );
}
