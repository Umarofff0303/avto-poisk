'use client';

export const dynamic = 'force-dynamic';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';

interface ImportSummary {
  totalRows: number;
  validCount: number;
  skippedCount: number;
  insertedCount: number;
  feeDeducted: number;
  remainingBalance: number;
}

interface SkippedRow {
  row: number;
  reason: string;
}

interface NeedsReviewRow {
  row: number;
  title: string;
  reason: string;
}

export default function CsvImportPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [skippedRows, setSkippedRows] = useState<SkippedRow[]>([]);
  const [needsReviewRows, setNeedsReviewRows] = useState<NeedsReviewRow[]>([]);

  const handleDownloadTemplate = () => {
    const csvContent =
      'Qism nomi,Narx,Valyuta,OEM,Kategoriya\n' +
      'Cobalt old fara original,450000,UZS,96473229,Optika\n' +
      'Lacetti radiator,50,USD,,Sovutish\n' +
      'Gentra orqa bamper,350000,UZS,,Kuzov\n' +
      'Nexia 3 oldi amortizator,280000,UZS,95123456,Xodovoy\n';

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'avtopoisk_namuna_shablon.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      const ext = selected.name.split('.').pop()?.toLowerCase();
      if (!['csv', 'xlsx', 'xls'].includes(ext || '')) {
        setErrorMsg('Faqat .csv, .xlsx yoki .xls formatidagi fayllar qabul qilinadi');
        setFile(null);
        return;
      }
      setFile(selected);
      setErrorMsg(null);
      setSummary(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setErrorMsg('Iltimos, avval faylni tanlang');
      return;
    }

    setIsUploading(true);
    setErrorMsg(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/import/csv', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Faylni yuklashda xatolik yuz berdi');
      }

      setSummary(data.summary);
      setSkippedRows(data.skippedRows || []);
      setNeedsReviewRows(data.needsReviewRows || []);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Xatolik yuz berdi');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="w-full">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-[26px] font-semibold tracking-tight text-[var(--foreground)]">
            <FileSpreadsheet className="h-6 w-6 text-[var(--accent)]" />
            <span>Ro‘yxatni fayldan yuklash</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            CSV yoki Excel faylidan ehtiyot qismlarni birgalikda qo‘shing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex h-10 items-center gap-1.5 rounded border border-[var(--border)] bg-white px-3.5 text-sm font-medium text-[var(--foreground)] hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Shablonni yuklab olish</span>
          </button>
          <Link
            href="/seller/listings/new"
            className="inline-flex h-10 items-center gap-1.5 rounded border border-[var(--border)] bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <span>Bitta e’lon yaratish</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Guide Card */}
      <div className="mb-8 rounded-md border border-blue-100 bg-[var(--accent-soft)] p-5">
        <div className="flex items-start gap-3">
          <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
          <div className="space-y-2 text-xs text-slate-700">
            <p className="text-sm font-semibold text-[var(--accent-hover)]">
              Qanday ustunlar kerak?
            </p>
            <p>
              Faylda quyidagi ustunlardan foydalaning. Ustun nomlarida katta-kichik harf farq qilmaydi:
            </p>
            <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[11px] sm:grid-cols-4">
              <div className="rounded border border-blue-100 bg-white/90 p-2 shadow-sm">
                <span className="font-bold text-[var(--accent)]">Qism nomi *</span>
                <p className="font-sans text-[10px] text-slate-500">Cobalt old fara original</p>
              </div>
              <div className="rounded border border-blue-100 bg-white/90 p-2 shadow-sm">
                <span className="font-bold text-[var(--accent)]">Narx *</span>
                <p className="font-sans text-[10px] text-slate-500">450000 yoki 35</p>
              </div>
              <div className="rounded border border-blue-100 bg-white/90 p-2 shadow-sm">
                <span className="font-bold text-slate-700">Valyuta</span>
                <p className="font-sans text-[10px] text-slate-500">UZS yoki USD (odatda UZS)</p>
              </div>
              <div className="rounded border border-blue-100 bg-white/90 p-2 shadow-sm">
                <span className="font-bold text-slate-700">OEM kodi</span>
                <p className="font-sans text-[10px] text-slate-500">96473229 (ixtiyoriy)</p>
              </div>
            </div>
            <p className="pt-1 text-[11px] text-slate-500">
              Narxi yoki nomi kiritilmagan qatorlar o‘tkazib yuboriladi.
            </p>
          </div>
        </div>
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div className="mb-6 flex items-center gap-2 rounded-md bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Success Summary */}
      {summary && (
        <div className="mb-8 rounded-md border border-emerald-200 bg-emerald-50/50 p-6">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
            <div>
              <h2 className="text-lg font-bold text-[var(--foreground)]">
                Import muvaffaqiyatli yakunlandi!
              </h2>
              <p className="text-xs text-slate-500">
                Ehtiyot qismlar qabul qilindi va qidiruv indeksiga kiritildi.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-md border border-emerald-100 bg-white p-3.5 shadow-sm">
              <span className="text-xs text-slate-500">Jami qatorlar</span>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--foreground)]">
                {summary.totalRows}
              </p>
            </div>
            <div className="rounded-md border border-emerald-100 bg-white p-3.5 shadow-sm">
              <span className="text-xs text-emerald-600">Muvaffaqiyatli</span>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-600">
                {summary.insertedCount}
              </p>
            </div>
            <div className="rounded-md border border-emerald-100 bg-white p-3.5 shadow-sm">
              <span className="text-xs text-[var(--accent)]">Tashlab ketilgan</span>
              <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[var(--accent)]">
                {summary.skippedCount}
              </p>
            </div>
            <div className="rounded-md border border-emerald-100 bg-white p-3.5 shadow-sm">
              <span className="text-xs text-slate-500">Yechilgan to‘lov</span>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[var(--accent)]">
                {summary.feeDeducted.toLocaleString()} so‘m
              </p>
            </div>
          </div>

          {/* Skipped Rows List */}
          {skippedRows.length > 0 && (
            <div className="mt-5 rounded-md border border-blue-100 bg-[var(--accent-soft)] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-hover)]">
                <AlertTriangle className="h-4 w-4" />
                <span>O‘tkazib yuborilgan qatorlar ({skippedRows.length} ta):</span>
              </div>
              <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-[11px] text-slate-600">
                {skippedRows.slice(0, 20).map((r, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="font-mono font-bold">{r.row}-qator:</span>
                    <span>{r.reason}</span>
                  </li>
                ))}
                {skippedRows.length > 20 && (
                  <li className="font-mono italic text-slate-400">
                    ...va yana {skippedRows.length - 20} ta qator
                  </li>
                )}
              </ul>
            </div>
          )}

          {/* Import tekshiruvida ajratilgan qatorlar */}
          {needsReviewRows.length > 0 && (
            <div className="mt-5 rounded-md border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                Tekshirish kerak bo‘lgan qatorlar: {needsReviewRows.length} ta.
                </span>
              </div>
              <ul className="mt-2 max-h-40 space-y-1.5 overflow-y-auto text-[11px] text-slate-700">
                {needsReviewRows.map((r, idx) => (
                  <li key={idx} className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-amber-800">
                      {r.row}-qator:
                    </span>
                    <span className="font-medium text-[var(--foreground)]">{r.title}</span>
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                      Sabab: {r.reason}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/seller/listings"
              className="rounded bg-[var(--accent)] px-4 py-2.5 text-xs font-bold text-white hover:bg-[var(--accent-hover)]"
            >
              E’lonlarimni ko‘rish
            </Link>
            <button
              onClick={() => {
                setFile(null);
                setSummary(null);
                setSkippedRows([]);
              }}
              className="rounded border border-[var(--border)] bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Yana yangi fayl yuklash
            </button>
          </div>
        </div>
      )}

      {/* Upload Form */}
      {!summary && (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="rounded-md border-2 border-dashed border-slate-300 bg-white p-8 text-center hover:border-[var(--accent)]">
            <input
              type="file"
              id="csvFileInput"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
            />
            <label
              htmlFor="csvFileInput"
              className="flex cursor-pointer flex-col items-center justify-center gap-3"
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-md bg-[var(--accent-soft)] text-[var(--accent)]">
                <Upload className="h-7 w-7" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  {file ? file.name : 'Excel yoki CSV faylni tanlang'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {file
                    ? `${(file.size / 1024).toFixed(1)} KB tayyor`
                    : 'Faylni shu yerga sudrab tashlang yoki bosing (.xlsx, .xls, .csv)'}
                </p>
              </div>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="submit"
              disabled={!file || isUploading}
              className="flex h-11 items-center gap-2 rounded bg-[var(--accent)] px-5 text-sm font-semibold text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
            >
              {isUploading ? (
                <>
                  <RefreshCw className="h-5 w-5 animate-spin" />
                  <span>Fayl tekshirilmoqda…</span>
                </>
              ) : (
                <>
                  <Upload className="h-5 w-5" />
                  <span>Yuklashni boshlash</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
