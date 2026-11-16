'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';
import { User, LogIn, LogOut, Wallet, PlusCircle, Shield, ChevronDown } from 'lucide-react';

export function UserNav() {
  const { data: session, status } = useSession();
  const [isOpen, setIsOpen] = useState(false);
  const [isTma, setIsTma] = useState(false);
  const [sellerBalance, setSellerBalance] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Detect TMA environment
  useEffect(() => {
    if (typeof window !== 'undefined' && Boolean((window as any).Telegram?.WebApp?.initData)) {
      setIsTma(true);
    }
  }, []);

  // Fetch seller balance if role is SELLER
  const role = (session?.user as any)?.role || 'BUYER';
  useEffect(() => {
    if (role === 'SELLER') {
      fetch('/api/seller/billing-status')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && typeof data.balanceUzs === 'number') {
            setSellerBalance(data.balanceUzs);
          }
        })
        .catch(() => {});
    }
  }, [role]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (status === 'loading') {
    return (
      <div className="h-8 w-8 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
    );
  }

  if (!session?.user) {
    return (
      <Link
        href="/login"
        className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
      >
        <LogIn className="h-3.5 w-3.5" />
        <span>Kirish</span>
      </Link>
    );
  }

  const user = session.user as any;
  const displayName = user.name || user.email?.split('@')[0] || 'Foydalanuvchi';

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-750"
      >
        <div className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700 dark:bg-blue-900 dark:text-blue-300">
          {displayName[0]?.toUpperCase() || <User className="h-3 w-3" />}
        </div>
        <span className="max-w-[100px] truncate">{displayName}</span>
        <span className="rounded bg-slate-100 px-1 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
          {role}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl dark:border-slate-800 dark:bg-slate-900 z-50">
          <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
              {displayName}
            </p>
            {user.email && (
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {user.email}
              </p>
            )}
          </div>

          <div className="py-1 text-xs text-slate-700 dark:text-slate-300">
            <Link
              href="/seller/listings/new"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2 px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <PlusCircle className="h-3.5 w-3.5 text-blue-600" />
              <span>E'lon berish</span>
            </Link>

            <Link
              href="/seller/import"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2 px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <PlusCircle className="h-3.5 w-3.5 text-emerald-600" />
              <span>CSV/Excel Import</span>
            </Link>

            <Link
              href="/seller/wallet"
              onClick={() => setIsOpen(false)}
              className="flex items-center justify-between px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <div className="flex items-center gap-2">
                <Wallet className="h-3.5 w-3.5 text-amber-600" />
                <span>Hamyon & Balans</span>
              </div>
              {role === 'SELLER' && sellerBalance !== null && (
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {sellerBalance.toLocaleString('uz-UZ')} so‘m
                </span>
              )}
            </Link>

            {role === 'ADMIN' && (
              <Link
                href="/admin"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-2 px-3 py-1.5 font-medium text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-slate-800"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Admin Panel</span>
              </Link>
            )}
          </div>

          {!isTma && (
            <div className="border-t border-slate-100 pt-1 dark:border-slate-800">
              <button
                onClick={() => {
                  setIsOpen(false);
                  signOut({ callbackUrl: '/' });
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Chiqish</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
