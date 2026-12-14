'use client';

import React from 'react';
import { TrendingUp } from 'lucide-react';
import type { UnmatchedQueryItem } from './types';

interface AdminAnalyticsTabProps {
  unmatchedQueries: UnmatchedQueryItem[];
  totalUnmatchedCount: number;
  uniqueQueriesCount: number;
  available: boolean;
}

/** Market demand analytics showing top unmatched buyer searches. */
export function AdminAnalyticsTab({
  unmatchedQueries,
  totalUnmatchedCount,
  uniqueQueriesCount,
  available,
}: AdminAnalyticsTabProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-md border border-[var(--border)] bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[var(--foreground)]">
              <TrendingUp className="h-5 w-5 text-[var(--accent)]" />
              <span>Natijasiz qidiruvlar</span>
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Xaridorlar topa olmagan ehtiyot qismlar bo‘yicha talab.
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <div className="rounded bg-[var(--accent-soft)] px-3.5 py-1.5 font-mono text-xs font-bold tabular-nums text-[var(--accent-hover)]">
              Qidiruvlar: {totalUnmatchedCount}
            </div>
            <div className="rounded bg-slate-100 px-3.5 py-1.5 font-mono text-xs font-bold tabular-nums text-[var(--foreground)]">
              Noyob so‘rovlar: {uniqueQueriesCount}
            </div>
          </div>
        </div>

        {!available ? (
          <div className="mt-6 rounded-md bg-[var(--surface-muted)] p-5 text-sm text-[var(--muted)]">Qidiruv ma’lumotlari hozircha mavjud emas.</div>
        ) : unmatchedQueries.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[var(--muted)]">
                  <th className="pb-3 font-semibold">Qidirilgan ehtiyot qismi</th>
                  <th className="pb-3 text-center font-semibold">Talab soni</th>
                  <th className="pb-3 font-semibold">Oxirgi qidiruv</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {unmatchedQueries.map((item) => (
                  <tr key={item.query} className="hover:bg-slate-50/70">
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
                    <td className="py-3 text-sm text-[var(--muted)]">{new Intl.DateTimeFormat('uz-UZ', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.lastSearched))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-6 rounded border border-dashed border-[var(--border)] p-8 text-center text-xs text-[var(--muted)]">
            Hozircha natijasiz qidiruvlar qayd etilmagan.
          </div>
        )}
      </div>
    </div>
  );
}
