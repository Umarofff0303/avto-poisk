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
        </div>

        {!available ? (
          <div className="mt-4 border-t border-[var(--divider)] py-5 text-sm text-[var(--muted)]">Qidiruv tahlili hozircha mavjud emas.</div>
        ) : unmatchedQueries.length > 0 ? (
          <div className="mt-4">
            <div className="mb-3 flex flex-wrap gap-5 text-sm"><span className="text-[var(--muted)]">Jami qidiruv <strong className="ml-1 font-semibold tabular-nums text-[var(--foreground)]">{totalUnmatchedCount}</strong></span><span className="text-[var(--muted)]">Noyob so‘rov <strong className="ml-1 font-semibold tabular-nums text-[var(--foreground)]">{uniqueQueriesCount}</strong></span></div>
            <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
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
          </div>
        ) : (
          <div className="mt-4 border-t border-[var(--divider)] py-5 text-sm text-[var(--muted)]">
            Hozircha natijasiz qidiruvlar qayd etilmagan.
          </div>
        )}
      </div>
    </div>
  );
}
