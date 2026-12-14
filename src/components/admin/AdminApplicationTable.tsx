'use client';

import { Building2, CheckCircle2, ChevronLeft, ChevronRight, Clock3, MapPin, Phone, Send, Store, XCircle } from 'lucide-react';
import type { AdminApplication } from './types';

interface AdminApplicationTableProps {
  applications: AdminApplication[];
  visibleApplications: AdminApplication[];
  page: number;
  pageCount: number;
  newestFirst: boolean;
  onSort: () => void;
  onPageChange: (page: number) => void;
  onApprove: (application: AdminApplication) => void;
  onReject: (application: AdminApplication) => void;
}

export function AdminApplicationTable(props: AdminApplicationTableProps) {
  const { applications, visibleApplications, page, pageCount, newestFirst, onSort, onPageChange, onApprove, onReject } = props;
  return (
    <>
      <div className="overflow-x-auto border-b border-[var(--border)]">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs font-semibold text-[var(--muted)]">
            <tr><th className="px-3 py-3">Do‘kon va ariza beruvchi</th><th className="px-3 py-3">STIR / JSHSHIR</th><th className="px-3 py-3">Aloqa va manzil</th><th className="px-3 py-3">Telegram</th><th className="px-3 py-3">Brendlar</th><th className="px-3 py-3"><button type="button" onClick={onSort} className="hover:text-[var(--foreground)]">Sana {newestFirst ? '↓' : '↑'}</button></th><th className="px-3 py-3 text-right">Amallar</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {visibleApplications.map((application) => <AdminApplicationRow key={application.id} application={application} onApprove={onApprove} onReject={onReject} />)}
          </tbody>
        </table>
        {!visibleApplications.length && <p className="px-4 py-12 text-center text-sm text-[var(--muted)]">{applications.length ? 'Tanlangan filtr bo‘yicha ariza topilmadi.' : 'Hozircha sotuvchilik arizalari mavjud emas.'}</p>}
      </div>
      <div className="flex items-center justify-between py-3 text-sm text-[var(--muted)]">
        <span>{applications.length ? `${(page - 1) * 25 + 1}–${Math.min(page * 25, applications.length)} / ${applications.length}` : '0 ta ariza'}</span>
        <div className="flex gap-2">
          <button type="button" aria-label="Oldingi sahifa" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="inline-flex size-9 items-center justify-center rounded-md border border-[var(--border)] disabled:opacity-40"><ChevronLeft aria-hidden="true" className="size-4" /></button>
          <button type="button" aria-label="Keyingi sahifa" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)} className="inline-flex size-9 items-center justify-center rounded-md border border-[var(--border)] disabled:opacity-40"><ChevronRight aria-hidden="true" className="size-4" /></button>
        </div>
      </div>
    </>
  );
}

function AdminApplicationRow({ application, onApprove, onReject }: { application: AdminApplication; onApprove: (application: AdminApplication) => void; onReject: (application: AdminApplication) => void }) {
  const status = {
    PENDING: { label: 'Kutilmoqda', className: 'bg-amber-50 text-amber-800', Icon: Clock3 },
    APPROVED: { label: 'Tasdiqlangan', className: 'bg-emerald-50 text-emerald-800', Icon: CheckCircle2 },
    REJECTED: { label: 'Rad etilgan', className: 'bg-red-50 text-red-700', Icon: XCircle },
  }[application.status];
  const StatusIcon = status.Icon;
  return (
    <tr className="align-top hover:bg-slate-50">
      <td className="px-3 py-4"><p className="flex items-center gap-2 font-medium"><Store aria-hidden="true" className="size-4 text-[var(--muted)]" />{application.storeName}</p><p className="mt-1 text-xs text-[var(--muted)]">{application.user.name || 'Ism ko‘rsatilmagan'} · {application.user.email || 'Email ko‘rsatilmagan'}</p>{application.notes && <p className="mt-1 max-w-xs text-xs text-[var(--muted)]">{application.notes}</p>}</td>
      <td className="px-3 py-4 text-sm tabular-nums">{application.innOrTaxId || 'Kiritilmagan'}</td>
      <td className="px-3 py-4"><p className="flex items-center gap-2"><Phone aria-hidden="true" className="size-3.5 text-[var(--muted)]" />{application.phone}</p><p className="mt-1 flex items-center gap-2 text-xs text-[var(--muted)]"><MapPin aria-hidden="true" className="size-3.5" />{application.region}, {application.address}</p></td>
      <td className="px-3 py-4 text-sm">{application.user.telegramUsername ? <span className="inline-flex items-center gap-1"><Send aria-hidden="true" className="size-3.5" />@{application.user.telegramUsername}</span> : application.user.telegramId ? `ID: ${application.user.telegramId}` : 'Ulanmagan'}</td>
      <td className="px-3 py-4 text-xs">{application.specializationBrands.length ? application.specializationBrands.join(', ') : '—'}</td>
      <td className="px-3 py-4"><time className="block whitespace-nowrap text-xs text-[var(--muted)]" dateTime={application.createdAt}>{new Date(application.createdAt).toLocaleDateString('uz-UZ')}</time><span className={`mt-2 inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium ${status.className}`}><StatusIcon aria-hidden="true" className="size-3.5" />{status.label}</span>{application.rejectionReason && <p className="mt-1 max-w-40 text-xs text-red-700">{application.rejectionReason}</p>}</td>
      <td className="px-3 py-4 text-right">{application.status === 'PENDING' ? <div className="inline-flex gap-2"><button type="button" onClick={() => onApprove(application)} className="min-h-9 rounded-md bg-[var(--accent)] px-3 text-xs font-medium text-white hover:bg-[var(--accent-hover)]">Tasdiqlash</button><button type="button" onClick={() => onReject(application)} className="min-h-9 rounded-md border border-[var(--border)] px-3 text-xs font-medium hover:bg-slate-50">Rad etish</button></div> : <span className="text-xs text-[var(--muted)]">Ko‘rib chiqilgan</span>}</td>
    </tr>
  );
}

export function AdminApplicationsHeading({ count }: { count: number }) {
  return <div className="flex items-center gap-3"><div className="rounded-md bg-[var(--surface-muted)] p-2"><Building2 aria-hidden="true" className="size-4 text-[var(--muted)]" /></div><div><h2 className="text-base font-semibold">Sotuvchi arizalari</h2><p className="text-xs text-[var(--muted)]">Jami {count.toLocaleString('uz-UZ')} ta ariza</p></div></div>;
}
