'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';
import { User, LogIn, LogOut, Wallet, PlusCircle, Shield, ChevronDown, Send, Store } from 'lucide-react';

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
      <div className="h-8 w-8 animate-pulse border border-white/10 bg-zinc-800" />
    );
  }

  if (!session?.user) {
    return (
      <Link
        href="/login"
        className="flex items-center gap-1.5 border border-teal-400/35 bg-teal-400/10 px-3 py-2 text-[11px] font-semibold tracking-wide text-teal-200 transition-colors hover:border-teal-400/60 hover:bg-teal-400/15"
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
        className="flex items-center gap-2 border border-white/[0.08] bg-[#121215] px-2 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-white/20 hover:bg-[#18181b] sm:px-2.5"
      >
        <div className="flex h-5 w-5 items-center justify-center border border-teal-400/35 bg-teal-400/10 text-[10px] font-bold text-teal-200">
          {displayName[0]?.toUpperCase() || <User className="h-3 w-3" />}
        </div>
        <span className="max-w-[100px] truncate">{displayName}</span>
        <span className="border border-white/[0.08] bg-zinc-900 px-1 py-0.5 font-mono text-[9px] font-semibold text-zinc-500">
          {role}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {isOpen && (
        <div className="absolute right-0 z-50 mt-2 w-56 border border-white/[0.08] bg-[#121215] py-1.5">
          <div className="border-b border-white/[0.08] px-3 py-2.5">
            <p className="truncate text-xs font-semibold text-zinc-100">
              {displayName}
            </p>
            {user.email && (
              <p className="truncate text-[11px] text-zinc-500">
                {user.email}
              </p>
            )}
          </div>

          <div className="py-1 text-xs text-zinc-300">
            {role === 'BUYER' && (
              <Link
                href="/seller/register"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-2 px-3 py-2 font-semibold text-amber-400 transition-colors hover:bg-white/[0.04]"
              >
                <Store className="h-3.5 w-3.5" />
                <span>Do‘kon ochish (Sotuvchi)</span>
              </Link>
            )}

            <Link
              href="/seller/listings/new"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2 px-3 py-2 transition-colors hover:bg-white/[0.04]"
            >
              <PlusCircle className="h-3.5 w-3.5 text-teal-300" />
              <span>E'lon berish</span>
            </Link>

            <Link
              href="/seller/import"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2 px-3 py-2 transition-colors hover:bg-white/[0.04]"
            >
              <PlusCircle className="h-3.5 w-3.5 text-emerald-400" />
              <span>CSV/Excel Import</span>
            </Link>

            <Link
              href="/seller/wallet"
              onClick={() => setIsOpen(false)}
              className="flex items-center justify-between px-3 py-2 transition-colors hover:bg-white/[0.04]"
            >
              <div className="flex items-center gap-2">
                <Wallet className="h-3.5 w-3.5 text-teal-300" />
                <span>Hamyon & Balans</span>
              </div>
              {role === 'SELLER' && sellerBalance !== null && (
                  <span className="font-mono text-[10px] font-semibold tabular-nums text-emerald-400">
                  {sellerBalance.toLocaleString('uz-UZ')} so‘m
                </span>
              )}
            </Link>

            {role === 'ADMIN' && (
              <Link
                href="/admin"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-2 px-3 py-2 font-medium text-teal-300 transition-colors hover:bg-white/[0.04]"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Admin Panel</span>
              </Link>
            )}

            {!isTma && user.id && (
              <a
                href={`https://t.me/AvtoPoiskapp?start=bind_${user.id}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-2 px-3 py-2 text-sky-400 transition-colors hover:bg-white/[0.04]"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Telegram Botga ulash</span>
              </a>
            )}
          </div>

          {!isTma && (
            <div className="border-t border-white/[0.08] pt-1">
              <button
                onClick={() => {
                  setIsOpen(false);
                  signOut({ callbackUrl: '/' });
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-xs text-rose-400 transition-colors hover:bg-rose-500/10"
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
