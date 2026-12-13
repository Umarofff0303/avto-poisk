import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { SuspensionIcon } from '@/components/ui/SuspensionIcon';

const supportUrl = 'https://t.me/avtopoisk_support';

export function BuyerFooter({ telegramHref }: { telegramHref: string | null }) {
  return <footer className="mt-14 border-t border-[#E2E5EA] bg-white pb-24 text-[#667085] md:pb-8">
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:grid-cols-[1fr_auto] sm:px-6 lg:px-8">
      <div>
        <Link href="/" aria-label="AvtoPoisk bosh sahifa" className="inline-flex items-center gap-2 font-semibold tracking-tight text-[#182230]">
          <SuspensionIcon size={24} strokeWidth={2} className="text-[#0A1F44]" />AvtoPoisk
        </Link>
        <p className="mt-2 max-w-sm text-sm">O‘zbekistonda avtomobil ehtiyot qismlarini qidiring.</p>
      </div>
      <nav aria-label="Foydali havolalar" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <Link href="/catalog" className="hover:text-[#182230]">Katalog</Link>
        <Link href="/garage" className="hover:text-[#182230]">Avtomobil tanlash</Link>
        <Link href="/requests" className="hover:text-[#182230]">So‘rovlarim</Link>
        <a href={supportUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-[#182230]">Yordam<ArrowUpRight size={13} /></a>
        {telegramHref && <a href={telegramHref} target="_blank" rel="noopener noreferrer" className="hover:text-[#182230]">Telegram bot</a>}
      </nav>
      <p className="border-t border-[#E2E5EA] pt-4 text-xs sm:col-span-2">© 2026 AvtoPoisk. Barcha huquqlar himoyalangan.</p>
    </div>
  </footer>;
}
