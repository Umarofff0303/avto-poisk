'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  ChevronRight,
  ClipboardList,
  FileSpreadsheet,
  Home,
  MapPin,
  Menu,
  Package,
  Plus,
  Store,
  Wallet,
  X,
} from 'lucide-react';
import { SuspensionIcon } from '@/components/ui/SuspensionIcon';
import { UserNav } from '@/components/ui/UserNav';
import { Button } from '@/components/ui/Button';
import styles from './seller-cabinet.module.css';

const sections = [
  {
    label: 'Boshqaruv',
    links: [
      { href: '/seller', label: 'Bosh sahifa', Icon: Home },
      { href: '/seller/listings', label: 'E’lonlar', Icon: Package },
      { href: '/seller/requests', label: 'Mijoz so‘rovlari', Icon: ClipboardList },
    ],
  },
  {
    label: 'E’lon joylash',
    links: [
      { href: '/seller/listings/new', label: 'Yangi e’lon', Icon: Plus },
      { href: '/seller/import', label: 'Excel / CSV yuklash', Icon: FileSpreadsheet },
    ],
  },
  {
    label: 'Do‘kon va mablag‘',
    links: [
      { href: '/seller/wallet', label: 'Hamyon va to‘lovlar', Icon: Wallet },
      { href: '/seller/profile', label: 'Do‘kon profili', Icon: Store },
      { href: '/seller/location', label: 'Manzil va xarita', Icon: MapPin },
    ],
  },
];

function isActive(pathname: string, href: string) {
  const activePath = pathname.startsWith('/requests/') ? '/seller/requests' : pathname;
  if (href === '/seller') return activePath === href;
  if (href === '/seller/listings') return activePath === href;
  return activePath === href || activePath.startsWith(`${href}/`);
}

export function SellerCabinetShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const role = (session?.user as { role?: string } | undefined)?.role;

  useEffect(() => setMobileOpen(false), [pathname]);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <div className={styles.workspace}>
      <header className={styles.header}>
        <div className={styles.headerBrand}>
          <Button
            variant="secondary"
            size="md"
            className={styles.menuButton}
            aria-label={mobileOpen ? 'Menyuni yopish' : 'Menyuni ochish'}
            aria-expanded={mobileOpen}
            aria-controls="seller-navigation"
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </Button>
          <Link href="/seller" className={styles.brand} aria-label="AvtoPoisk sotuvchi kabineti">
            <SuspensionIcon className={styles.brandIcon} strokeWidth={2.1} aria-hidden="true" />
            <span>AvtoPoisk</span>
            <span className={styles.brandDivider} />
            <span className={styles.brandCaption}>Sotuvchi kabineti</span>
          </Link>
        </div>
        <div className={styles.headerActions}>
          <Link href="/catalog" className={styles.marketLink}>
            Xaridor katalogi <ChevronRight size={15} aria-hidden="true" />
          </Link>
          <UserNav user={session?.user} role={role} sellerWorkspace loading={status === 'loading'} />
        </div>
      </header>

      <nav aria-label="Sotuvchi tezkor navigatsiyasi" className={styles.quickNav}>
        {sections[0].links.map(({ href, label, Icon }) => <Link key={href} href={href} aria-current={isActive(pathname, href) ? 'page' : undefined}><Icon size={18} aria-hidden="true" />{label}</Link>)}
      </nav>
      {mobileOpen && <button type="button" aria-label="Menyuni yopish" className={styles.scrim} onClick={() => setMobileOpen(false)} />}
      <aside id="seller-navigation" className={`${styles.sidebar} ${mobileOpen ? styles.sidebarOpen : ''}`} aria-label="Sotuvchi bo‘limlari">
        <div className={styles.shopLabel}>SOTUVCHI MARKAZI</div>
        {sections.map((section) => (
          <section className={styles.navSection} key={section.label}>
            <h2 className={styles.sectionLabel}>{section.label}</h2>
            <nav aria-label={section.label}>
              {section.links.map(({ href, label, Icon }) => {
                const active = isActive(pathname, href);
                return (
                  <Link key={href} href={href} aria-current={active ? 'page' : undefined} className={`${styles.navLink} ${active ? styles.navLinkActive : ''}`}>
                    <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
          </section>
        ))}
      </aside>

      <main className={styles.main}>
        <div className={styles.content}>{children}</div>
      </main>
    </div>
  );
}
