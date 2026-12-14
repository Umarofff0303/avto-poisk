'use client';

import type { NewListingForm } from './useNewListing';
import { Sparkles } from 'lucide-react';

export function ListingDetailFields({ form }: { form: NewListingForm }) {
  const { title, setTitle, oemNumber, setOemNumber, category, setCategory, description, setDescription, isAutofilling, handleAiAutofill } = form;
  return <div className="space-y-4">
        {/* Title */}
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Qism nomi (Sarlavha) *
          </label>
          <input
            type="text"
            aria-label="Qism nomi"
              value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Masalan: Old tormoz kolodkasi (Brake pads)"
            className="w-full rounded border border-[var(--border)] bg-[#F0F2F5] px-4 py-3 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
            required
          />
        </div>

        {/* OEM & Category */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700">
                OEM artikul raqami (bo‘lsa)
              </label>
              <button
                type="button"
                disabled={isAutofilling || (!oemNumber.trim() && !title.trim())}
                onClick={handleAiAutofill}
                className="inline-flex items-center gap-1 rounded bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent)] hover:bg-primary-soft disabled:opacity-40"
              >
                <Sparkles className="h-3 w-3" />
                <span>{isAutofilling ? 'Ma’lumot olinmoqda…' : 'Avtomatik to‘ldirish'}</span>
              </button>
            </div>
            <input
              type="text"
              aria-label="OEM artikul raqami"
              value={oemNumber}
              onChange={(e) => setOemNumber(e.target.value)}
              placeholder="Masalan: 96473229"
              autoCapitalize="characters"
              spellCheck={false}
              className="w-full rounded border border-[var(--border)] bg-[#F0F2F5] px-4 py-3 font-mono text-sm uppercase tabular-nums text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
            />
            <p className="mt-1 text-[10px] text-slate-500">OEM raqami bo‘lsa kiriting; bilmasangiz bo‘sh qoldiring.</p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">
              Kategoriya
            </label>
            <input
              type="text"
              aria-label="Kategoriya"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Masalan: Tormoz tizimi, Xodovoy, Motor"
              className="w-full rounded border border-[var(--border)] bg-[#F0F2F5] px-4 py-3 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Batafsil tavsif (Ixtiyoriy)
          </label>
          <textarea
            rows={3}
            aria-label="Batafsil tavsif"
              value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Qismning holati, ishlab chiqaruvchi mamlakat, kafolat muddati haqida ma'lumot..."
            className="w-full rounded border border-[var(--border)] bg-[#F0F2F5] px-4 py-3 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:bg-white focus:outline-none"
          />
        </div>

  </div>;
}
