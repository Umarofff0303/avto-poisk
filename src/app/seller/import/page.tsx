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
  HelpCircle,
  RefreshCw,
  ArrowRight,
  Sparkles,
  FileText,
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

export default function CsvImportPage() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [skippedRows, setSkippedRows] = useState<SkippedRow[]>([]);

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
    } catch (err: any) {
      setErrorMsg(err.message || 'Xatolik yuz berdi');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-black text-slate-900 dark:text-white">
            <FileSpreadsheet className="h-7 w-7 text-emerald-600" />
            <span>Excel / CSV Ommaviy Import</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Minglab ehtiyot qismlarni Excel orqali bir zumda yuklang. Google Gemini AI qismlar modelini avtomatik ajratadi.
          </p>
        </div>

        <Link
          href="/seller/listings/new"
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200"
        >
          <span>Qo‘lda 1 ta e'lon qo‘shish</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Guide Card */}
      <div className="mb-8 rounded-2xl border border-blue-100 bg-blue-50/70 p-5 dark:border-blue-900/40 dark:bg-blue-950/20">
        <div className="flex items-start gap-3">
          <Sparkles className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
          <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
            <p className="font-semibold text-sm text-blue-900 dark:text-blue-300">
              Qanday ustunlar kerak?
            </p>
            <p>
              Jadvalingizda quyidagi ustunlar bo‘lishi tavsiya etiladi (katta-kichik harf farqsiz):
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 pt-1 font-mono text-[11px]">
              <div className="rounded-lg bg-white/80 p-2 shadow-xs border border-blue-200 dark:bg-slate-800 dark:border-slate-700">
                <span className="font-bold text-blue-600">Part Name *</span>
                <p className="text-[10px] text-slate-500 font-sans">Cobalt old fara original</p>
              </div>
              <div className="rounded-lg bg-white/80 p-2 shadow-xs border border-blue-200 dark:bg-slate-800 dark:border-slate-700">
                <span className="font-bold text-blue-600">Price *</span>
                <p className="text-[10px] text-slate-500 font-sans">450000 yoki 35</p>
              </div>
              <div className="rounded-lg bg-white/80 p-2 shadow-xs border border-blue-200 dark:bg-slate-800 dark:border-slate-700">
                <span className="font-bold text-slate-700 dark:text-slate-300">Currency</span>
                <p className="text-[10px] text-slate-500 font-sans">UZS yoki USD (default UZS)</p>
              </div>
              <div className="rounded-lg bg-white/80 p-2 shadow-xs border border-blue-200 dark:bg-slate-800 dark:border-slate-700">
                <span className="font-bold text-slate-700 dark:text-slate-300">OEM / Code</span>
                <p className="text-[10px] text-slate-500 font-sans">96473229 (ixtiyoriy)</p>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 pt-1">
              ⚡ <b>Smart Gatekeeper:</b> Narxi bo‘lmagan yoki 0 bo‘lgan qatorlar avtomatik filtrlanadi va hisobingizdan mablag‘ olinmaydi.
            </p>
          </div>
        </div>
      </div>

      {/* Error Message */}
      {errorMsg && (
        <div className="mb-6 flex items-center gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-400">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Success Summary */}
      {summary && (
        <div className="mb-8 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-6 dark:border-emerald-900/50 dark:bg-emerald-950/20">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Import muvaffaqiyatli yakunlandi!
              </h2>
              <p className="text-xs text-slate-500">
                Ehtiyot qismlar qabul qilindi va qidiruv indeksiga kiritildi.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-emerald-100 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <span className="text-xs text-slate-500">Jami qatorlar</span>
              <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                {summary.totalRows}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-100 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <span className="text-xs text-emerald-600 dark:text-emerald-400">Muvaffaqiyatli</span>
              <p className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
                {summary.insertedCount}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-100 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <span className="text-xs text-amber-600 dark:text-amber-400">Tashlab ketilgan</span>
              <p className="mt-1 text-xl font-bold text-amber-600 dark:text-amber-400">
                {summary.skippedCount}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-100 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <span className="text-xs text-slate-500">Yechilgan to‘lov</span>
              <p className="mt-1 text-lg font-bold text-blue-600">
                {summary.feeDeducted.toLocaleString()} so‘m
              </p>
            </div>
          </div>

          {/* Skipped Rows List */}
          {skippedRows.length > 0 && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/50 p-4 dark:border-amber-900/30 dark:bg-amber-950/20">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-400">
                <AlertTriangle className="h-4 w-4" />
                <span>O‘tkazib yuborilgan qatorlar ({skippedRows.length} ta):</span>
              </div>
              <ul className="mt-2 max-h-40 overflow-y-auto space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                {skippedRows.slice(0, 20).map((r, idx) => (
                  <li key={idx} className="flex gap-2">
                    <span className="font-mono font-bold">{r.row}-qator:</span>
                    <span>{r.reason}</span>
                  </li>
                ))}
                {skippedRows.length > 20 && (
                  <li className="italic text-slate-400 font-mono">
                    ...va yana {skippedRows.length - 20} ta qator
                  </li>
                )}
              </ul>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/"
              className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-700"
            >
              E'lonlarni bozorda ko‘rish
            </Link>
            <button
              onClick={() => {
                setFile(null);
                setSummary(null);
                setSkippedRows([]);
              }}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300"
            >
              Yana yangi fayl yuklash
            </button>
          </div>
        </div>
      )}

      {/* Upload Form */}
      {!summary && (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white p-8 text-center transition-colors hover:border-blue-500 dark:border-slate-700 dark:bg-slate-900">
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
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                <Upload className="h-7 w-7" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {file ? file.name : 'Excel yoki CSV faylni tanlang'}
                </p>
                <p className="mt-1 text-xs text-slate-400">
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
              className="flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-500/20 transition-all hover:bg-emerald-700 disabled:opacity-50"
            >
              {isUploading ? (
                <>
                  <RefreshCw className="h-5 w-5 animate-spin" />
                  <span>AI bilan tahlil qilinmoqda (50 tadan partiya)...</span>
                </>
              ) : (
                <>
                  <Upload className="h-5 w-5" />
                  <span>Importni boshlash</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
