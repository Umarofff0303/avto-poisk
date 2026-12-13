'use client';

import { useIsTelegram } from '@/context/TelegramContext';
import { useMobileKeyboardOpen } from '@/hooks/useMobileKeyboardOpen';
import { AiChatWidget } from '@/components/ai/AiChatWidget';
import { BuyerFooter } from './BuyerFooter';
import { BuyerHeader } from './BuyerHeader';
import { BuyerMobileNav } from './BuyerMobileNav';
import styles from './BuyerMarketplaceShell.module.css';

export function BuyerMarketplaceShell({ children, telegramHref }: { children: React.ReactNode; telegramHref: string | null }) {
  const isTma = useIsTelegram();
  const keyboardOpen = useMobileKeyboardOpen(isTma);
  return <div className={styles.shell}>
    <BuyerHeader isTma={isTma} />
    <div className="min-h-[60vh]">{children}</div>
    <BuyerFooter telegramHref={telegramHref} />
    <BuyerMobileNav visible={!keyboardOpen} />
    <AiChatWidget keyboardOpen={keyboardOpen} />
  </div>;
}
