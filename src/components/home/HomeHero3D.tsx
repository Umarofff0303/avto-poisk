'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Sparkles,
  Search,
  Cuboid,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Compass,
  ArrowRight
} from 'lucide-react';

const CarConceptViewer = dynamic(
  () => import('@/components/3d/CarConceptViewer').then((mod) => mod.CarConceptViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[420px] w-full flex-col items-center justify-center rounded-2xl border border-slate-800/60 bg-[#060b14] text-slate-300 sm:h-[500px]">
        <div className="h-10 w-10 animate-spin rounded-full border-3 border-blue-500/20 border-t-blue-500" />
        <p className="mt-3 text-xs font-semibold text-slate-300">3D Interaktiv muhit yuklanmoqda…</p>
      </div>
    ),
  }
);

interface HomeHero3DProps {
  onSearchClick?: () => void;
}

export function HomeHero3D({ onSearchClick }: HomeHero3DProps) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <section aria-label="3D Interaktiv avtomobil vitrinasi" className="mb-6 w-full">
      {/* Top Banner Bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600/20 text-blue-400 ring-1 ring-blue-500/30">
            <Sparkles size={15} />
          </span>
          <div>
            <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
              Interaktiv 3D Avtomobil va Qismlar Ko‘rinishi
            </h2>
            <p className="text-xs text-slate-500">
              Modelni 360° aylantiring, eshik va kapotni oching, ehtiyot qismlarni dinamik ko‘ring
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/garage"
            prefetch={false}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
          >
            <Cuboid size={14} />
            <span>To‘liq 3D Garaj</span>
          </Link>

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "3D modelni ko'rsatish" : "3D modelni yashirish"}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            {collapsed ? (
              <>
                <ChevronDown size={14} />
                <span>3D ko‘rsatish</span>
              </>
            ) : (
              <>
                <ChevronUp size={14} />
                <span>Yashirish</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 3D Canvas or Collapsed Placeholder */}
      {!collapsed ? (
        <div className="relative">
          <CarConceptViewer
            height="500px"
            showControls={true}
            className="w-full shadow-xl ring-1 ring-slate-900/10"
          />
        </div>
      ) : (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3">
          <p className="text-xs text-slate-600">
            3D vitrina yashirilgan. Qayta ochish uchun yuqoridagi <strong>“3D ko‘rsatish”</strong> tugmasini bosing.
          </p>
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            Ko‘rsatish
          </button>
        </div>
      )}
    </section>
  );
}
