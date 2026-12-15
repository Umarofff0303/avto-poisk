'use client';

import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowUpRight,
  CarFront,
  ClipboardList,
  LayoutGrid,
  LifeBuoy,
  MapPin,
  PackagePlus,
  Send,
  ShieldCheck,
  ShoppingCart,
  Store,
} from 'lucide-react';
import { SuspensionIcon } from '@/components/ui/SuspensionIcon';
import { telegramWebApp, useIsTelegram } from '@/context/TelegramContext';

interface FooterNavItem {
  href: string;
  label: string;
  Icon: LucideIcon;
}

interface FooterNavSectionData {
  id: string;
  title: string;
  items: FooterNavItem[];
}

const SUPPORT_URL = 'https://t.me/avtopoisk_support';
const NAV_LINK_CLASS =
  'inline-flex min-h-9 items-center gap-2.5 rounded text-sm text-[#586573] transition-colors hover:text-[#164E63]';

const FOOTER_SECTIONS: FooterNavSectionData[] = [
  {
    id: 'buyer-footer-catalog',
    title: 'Xaridorlar uchun',
    items: [
      { href: '/catalog', label: 'Katalog', Icon: LayoutGrid },
      { href: '/garage', label: 'Avtomobil tanlash', Icon: CarFront },
      { href: '/requests', label: 'So‘rovlarim', Icon: ClipboardList },
      { href: '/parts-list', label: 'Savatcha', Icon: ShoppingCart },
    ],
  },
  {
    id: 'buyer-footer-sellers',
    title: 'Sotuvchilar uchun',
    items: [
      { href: '/seller/register', label: 'Do‘kon ochish', Icon: Store },
      { href: '/seller/listings/new', label: 'E’lon qo‘shish', Icon: PackagePlus },
      { href: '/seller/listings', label: 'Sotuvchi kabineti', Icon: ShieldCheck },
    ],
  },
];

function FooterNavSection({ section }: { section: FooterNavSectionData }) {
  return (
    <nav aria-labelledby={section.id}>
      <h2 id={section.id} className="mb-3 text-sm font-semibold text-[#17212B]">
        {section.title}
      </h2>
      <ul className="space-y-1.5">
        {section.items.map(({ href, label, Icon }) => (
          <li key={href}>
            <Link href={href} className={NAV_LINK_CLASS}>
              <Icon size={15} className="shrink-0 text-[#586573]" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Multi-column buyer marketplace footer with navigation icons and Telegram support links. */
export function BuyerFooter({ telegramHref }: { telegramHref: string | null }) {
  const isTma = useIsTelegram();

  const openTelegram = (event: React.MouseEvent<HTMLAnchorElement>) => {
    const app = isTma ? telegramWebApp() : null;
    if (!app?.openTelegramLink) return;
    event.preventDefault();
    app.openTelegramLink(event.currentTarget.href);
  };

  return (
    <footer className="mt-8 border-t border-[#E4E7EC] bg-white text-[#586573]">
      <div className="marketplace-width pb-6 pt-8 md:pb-10 md:pt-12">
        <div className="grid gap-6 sm:grid-cols-2 sm:gap-8 lg:grid-cols-[1.35fr_1fr_1fr_1.15fr] lg:gap-10">
          <div>
            <Link
              href="/catalog"
              aria-label="AvtoPoisk katalogi"
              className="inline-flex items-center gap-2 text-xl font-bold tracking-tight text-[#102A3A]"
            >
              <SuspensionIcon size={24} strokeWidth={2.1} aria-hidden="true" />
              <span>AvtoPoisk</span>
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-6 text-[#586573]">
              OEM kodi, detal nomi va avtomobil modeli bo‘yicha ehtiyot qismlarni topish hamda sotuvchilar bilan bog‘lanish platformasi.
            </p>
            <p className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-[#586573]">
              <MapPin size={15} className="shrink-0 text-[#164E63]" aria-hidden="true" />
              <span>O‘zbekiston · Toshkent, Andijon va barcha hududlar</span>
            </p>
          </div>

          {FOOTER_SECTIONS.map(section => (
            <FooterNavSection key={section.id} section={section} />
          ))}

          <div>
            <h2 className="mb-3 text-sm font-semibold text-[#17212B]">Telegram va yordam</h2>
            <div className="flex flex-col items-start gap-2.5">
              {telegramHref && (
                <a
                  href={telegramHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={openTelegram}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#164E63]/20 bg-[#E2EAF0]/70 px-3.5 text-sm font-semibold text-[#164E63] transition-colors hover:border-[#164E63] hover:bg-[#E2EAF0]"
                >
                  <Send size={15} className="shrink-0" aria-hidden="true" />
                  <span>Telegram bot</span>
                  <ArrowUpRight size={14} className="shrink-0" aria-hidden="true" />
                </a>
              )}
              <a
                href={SUPPORT_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={openTelegram}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#E4E7EC] bg-white px-3.5 text-sm font-medium text-[#17212B] transition-colors hover:border-[#C9D0D8] hover:bg-[#F7F8FA]"
              >
                <LifeBuoy size={15} className="shrink-0 text-[#164E63]" aria-hidden="true" />
                <span>Yordam markazi</span>
                <ArrowUpRight size={14} className="shrink-0 text-[#586573]" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E7EC] pt-5 text-xs text-[#586573]">
          <p>© <span className="font-mono tabular-nums">2026</span> AvtoPoisk. Barcha huquqlar himoyalangan.</p>
          <p>Ehtiyot qismlar katalogi · UZS / USD</p>
        </div>
      </div>
    </footer>
  );
}
