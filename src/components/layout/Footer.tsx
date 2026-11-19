'use client';

import Link from 'next/link';
import { ArrowUpRight, MapPin, Send } from 'lucide-react';
import { SuspensionIcon } from '@/components/ui/SuspensionIcon';
import { useCurrency } from '@/context/CurrencyContext';
import { telegramWebApp, useIsTelegram } from '@/context/TelegramContext';

const footerLink = 'inline-flex items-center gap-1 rounded py-1 text-sm transition-colors hover:text-white';
const supportHref = 'https://t.me/avtopoisk_support';

export function Footer({ telegramHref }: { telegramHref: string | null }) {
  const { currency } = useCurrency();
  const isTma = useIsTelegram();

  const openTelegram = (event: React.MouseEvent<HTMLAnchorElement>) => {
    const app = isTma ? telegramWebApp() : null;
    if (app && app.openTelegramLink) {
      event.preventDefault();
      app.openTelegramLink(event.currentTarget.href);
    }
  };

  return (
    <footer className={`mt-16 border-t border-slate-800 bg-[#1D1D1F] text-slate-300 ${isTma ? 'pb-[calc(10rem+env(safe-area-inset-bottom,0px))]' : 'pb-[calc(10rem+env(safe-area-inset-bottom,0px))] md:pb-20'}`}>
      <div className="mx-auto max-w-[1440px] px-4 pt-10 sm:pt-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.25fr_1fr_1fr_1.1fr] lg:gap-10">
          <div>
            <Link href="/" aria-label="AvtoPoisk bosh sahifa" className="inline-flex items-center gap-1.5 rounded font-display text-2xl font-bold tracking-[-0.05em] text-white">
              <SuspensionIcon aria-hidden="true" strokeWidth={2.2} className="size-7 text-[#007AFF]" />
              <span>Avto<span className="text-[#007AFF]">Poisk</span></span>
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-6">O‘zbekistondagi avtomobil ehtiyot qismlari va OEM qidiruv platformasi</p>
          </div>

          <nav aria-labelledby="footer-buyers-title">
            <h2 id="footer-buyers-title" className="mb-3 text-sm font-bold text-white">Xaridorlar uchun</h2>
            <ul className="space-y-1">
              <li><Link href="/#catalog-search" className={footerLink}>Qidiruv</Link></li>
              <li><Link href="/#vehicle-selector" onClick={event => {
                if (window.location.pathname === '/') {
                  event.preventDefault();
                  if (window.location.hash !== '#vehicle-selector') window.location.hash = 'vehicle-selector';
                  else {
                    window.dispatchEvent(new HashChangeEvent('hashchange'));
                    document.getElementById('vehicle-selector')?.focus();
                  }
                }
              }} className={footerLink}>VIN kod orqali tekshirish</Link></li>
              <li><Link href="/requests" className={footerLink}>Detal so‘rovi qoldirish</Link></li>
              {!isTma && (
                <li>
                  {telegramHref ? (
                    <a
                      href={telegramHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={openTelegram}
                      className={footerLink}
                    >
                      Telegram Bot<ArrowUpRight size={14} aria-hidden="true" />
                    </a>
                  ) : (
                    <span aria-disabled="true" className="inline-block py-1 text-sm text-slate-500">
                      Telegram Bot
                    </span>
                  )}
                </li>
              )}
            </ul>
          </nav>

          <nav aria-labelledby="footer-sellers-title">
            <h2 id="footer-sellers-title" className="mb-3 text-sm font-bold text-white">Sotuvchilar uchun</h2>
            <ul className="space-y-1">
              <li><Link href="/seller/register" className={footerLink}>Do‘kon ochish</Link></li>
              <li><Link href="/seller/listings/new" className={footerLink}>E’lon qo‘shish</Link></li>
              <li><Link href="/seller/import" className={footerLink}>CSV/Excel import</Link></li>
              <li><Link href="/seller/wallet" className={footerLink}>Hamyon</Link></li>
            </ul>
          </nav>

          <div>
            <h2 className="mb-3 text-sm font-bold text-white">Aloqa va hudud</h2>
            <p className="flex items-start gap-2 text-sm leading-6"><MapPin size={16} aria-hidden="true" className="mt-1 shrink-0 text-slate-400" /><span>O‘zbekiston<br /><span className="text-slate-400">Toshkent / Andijon</span></span></p>
            <a href={supportHref} target="_blank" rel="noopener noreferrer" onClick={openTelegram} className={`${footerLink} mt-2`}><Send size={15} aria-hidden="true" />Telegram qo‘llab-quvvatlash</a>
            <div className="mt-4 border-t border-slate-800 pt-3 text-xs leading-5 text-slate-400">
              <p>Narxlar <span className="font-mono tabular-nums text-slate-300">{currency}</span> da ko‘rsatilmoqda.</p>
              <a href="https://cbu.uz/oz/arkhiv-kursov-valyut/" target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 rounded underline underline-offset-4 transition-colors hover:text-white">Valyuta kursi ma’lumoti<ArrowUpRight size={13} aria-hidden="true" /></a>
            </div>
          </div>
        </div>
        <div className="mt-8 border-t border-slate-800 pt-5 text-xs leading-5 text-slate-400 sm:mt-10">
          © <span className="font-mono tabular-nums">2026</span> AvtoPoisk. Barcha huquqlar himoyalangan.
        </div>
      </div>
    </footer>
  );
}
