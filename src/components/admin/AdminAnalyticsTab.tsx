'use client';

import React from 'react';
import { TrendingUp } from 'lucide-react';
import type { UnmatchedQueryItem } from './types';

interface AdminAnalyticsTabProps {
  unmatchedQueries: UnmatchedQueryItem[];
  totalUnmatchedCount: number;
}

/** Market demand analytics showing top unmatched buyer searches. */
export function AdminAnalyticsTab({
  unmatchedQueries,
  totalUnmatchedCount,
}: AdminAnalyticsTabProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-md border border-[var(--border)] bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--foreground)]">
              <TrendingUp className="h-5 w-5 text-[var(--accent)]" />
              <span>Bozor Talabi Tahlili (Top Topilmagan Qidiruvlar)</span>
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Xaridorlar platformada eng ko‘p qidirgan, lekin natija topolmagan ehtiyot qismlari ro‘yxati.
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <div className="rounded bg-[var(--accent-soft)] px-3.5 py-1.5 font-mono text-xs font-bold tabular-nums text-[var(--accent-hover)]">
              Jami qidiruvlar: {totalUnmatchedCount} ta
            </div>
            <div className="rounded bg-slate-100 px-3.5 py-1.5 font-mono text-xs font-bold tabular-nums text-[var(--foreground)]">
              Noyob detallar: {unmatchedQueries.length} ta
            </div>
          </div>
        </div>

        {unmatchedQueries.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[var(--muted)]">
                  <th className="pb-3 font-semibold">#</th>
                  <th className="pb-3 font-semibold">Qidirilgan ehtiyot qismi</th>
                  <th className="pb-3 text-center font-semibold">Talab soni</th>
                  <th className="pb-3 font-semibold">Oxirgi qidiruv</th>
                  <th className="pb-3 text-right font-semibold">Tavsiya etilgan harakat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {unmatchedQueries.map((item, idx) => (
                  <tr key={item.query} className="hover:bg-slate-50/70">
                    <td className="py-3 font-mono font-bold tabular-nums text-[var(--muted)]">{idx + 1}</td>
                    <td className="py-3">
                      <span className="font-bold capitalize text-[var(--foreground)]">
                        {item.query}
                      </span>
                    </td>
                    <td className="py-3 text-center">
                      <span className="inline-flex items-center rounded bg-amber-100 px-2.5 py-0.5 font-mono text-xs font-extrabold tabular-nums text-amber-800">
                        {item.count} marta
                      </span>
                    </td>
                    <td className="py-3 font-mono tabular-nums text-[var(--muted)]">
                      {new Date(item.lastSearched).toLocaleDateString('uz-UZ', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 text-right">
                      <span className="text-[11px] font-semibold text-[var(--accent-hover)]">
                        Bozor sotuvchilariga e&apos;lon berishni tavsiya qilish
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-6 rounded border border-dashed border-[var(--border)] p-8 text-center text-xs text-[var(--muted)]">
            Hozircha natijasiz qidiruvlar qayd etilmagan. Barcha qidiruvlar bo‘yicha e&apos;lonlar topilmoqda!
          </div>
        )}
      </div>
    </div>
  );
}
