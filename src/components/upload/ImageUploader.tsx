'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import imageCompression from 'browser-image-compression';
import { Camera, Upload, X, Loader2, AlertCircle } from 'lucide-react';

interface ImageUploaderProps {
  onUploadComplete: (urls: string[]) => void;
  initialImages?: string[];
  maxImages?: number;
  className?: string;
  uploadEndpoint?: string;
  compact?: boolean;
  onBusyChange?: (busy: boolean) => void;
}
interface UploadItem { id: string; preview: string; url?: string; status: 'loading' | 'done' | 'error'; error?: string }

export function ImageUploader({ onUploadComplete, initialImages = [], maxImages = 5, className = '', uploadEndpoint = '/api/upload', compact = false, onBusyChange }: ImageUploaderProps) {
  const [items, setItems] = useState<UploadItem[]>(() => initialImages.map((url, i) => ({ id: `initial-${i}`, preview: url, url, status: 'done' })));
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const uploading = useRef(false);
  const objectUrls = useRef<string[]>([]);
  const callbacks = useRef({ onUploadComplete, onBusyChange });
  const mounted = useRef(true);
  callbacks.current = { onUploadComplete, onBusyChange };
  const busy = items.some(item => item.status === 'loading');
  useEffect(() => {
    callbacks.current.onUploadComplete(items.flatMap(item => item.status === 'done' && item.url ? [item.url] : []));
    callbacks.current.onBusyChange?.(busy);
  }, [items, busy]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; objectUrls.current.forEach(url => URL.revokeObjectURL(url)); };
  }, []);
  async function upload(files: File[]) {
    if (uploading.current) return;
    setError('');
    const allowed = files.filter(file => file.type.startsWith('image/') && file.size <= 20 * 1024 * 1024);
    if (allowed.length !== files.length) setError('Faqat 20 MB gacha bo‘lgan rasm fayllarini tanlang.');
    const selected = allowed.slice(0, Math.max(0, maxImages - items.length));
    if (!selected.length) return;
    uploading.current = true;
    const batch = selected.map(file => {
      const preview = URL.createObjectURL(file); objectUrls.current.push(preview);
      return { file, item: { id: crypto.randomUUID(), preview, status: 'loading' as const } };
    });
    setItems(previous => [...previous, ...batch.map(item => item.item)]);
    for (const { file, item } of batch) {
      try {
        const compressed = await imageCompression(file, { maxSizeMB: 0.15, maxWidthOrHeight: 1200, useWebWorker: false, fileType: 'image/webp', initialQuality: 0.8 });
        if (!mounted.current) break;
        const body = new FormData();
        body.append('file', compressed, `part-${item.id}.webp`);
        if (uploadEndpoint.includes('receipt')) body.append('type', 'receipt');
        const response = await fetch(uploadEndpoint, { method: 'POST', body });
        const data = await response.json();
        if (!response.ok || typeof data.url !== 'string') throw new Error(data.message || data.error || 'Rasm yuklanmadi.');
        if (mounted.current) setItems(previous => previous.map(value => value.id === item.id ? { ...value, status: 'done', url: data.url } : value));
      } catch (failure) {
        if (mounted.current) setItems(previous => previous.map(value => value.id === item.id ? { ...value, status: 'error', error: failure instanceof Error ? failure.message : 'Yuklashda xatolik' } : value));
      }
    }
    uploading.current = false;
    if (input.current) input.current.value = '';
    if (camera.current) camera.current.value = '';
  }
  const remove = (id: string) => {
    const item = items.find(value => value.id === id);
    if (item?.preview.startsWith('blob:')) URL.revokeObjectURL(item.preview);
    setItems(previous => previous.filter(value => value.id !== id));
  };
  return <div className={className}>
    <input ref={input} type="file" accept="image/*" multiple={maxImages > 1} className="hidden" onChange={e => void upload(Array.from(e.target.files || []))} />
    <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={e => void upload(Array.from(e.target.files || []))} />
    {items.length < maxImages && <div onDragOver={e => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={e => { e.preventDefault(); setDragging(false); void upload(Array.from(e.dataTransfer.files)); }} className={`rounded border border-dashed ${dragging ? 'border-orange-500 bg-orange-50' : 'border-gray-300 bg-white'} ${compact ? 'flex h-10' : 'p-4'}`}>
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className={`flex flex-1 items-center justify-center gap-2 text-sm font-medium text-gray-700 disabled:opacity-50 ${compact ? 'px-3' : 'min-h-24 w-full flex-col'}`}>
        {busy ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
        {busy ? 'Yuklanmoqda…' : compact ? 'Rasm yuklash' : 'Rasmni tashlang yoki fayl tanlang'}
        {!compact && <span className="text-xs font-normal text-gray-500">Ustaning namunasi yoki detal surati</span>}
      </button>
      <button type="button" disabled={busy} onClick={() => camera.current?.click()} aria-label="Kameradan surat olish" className={`flex items-center justify-center gap-2 text-xs text-gray-600 ${compact ? 'border-l border-gray-200 px-3' : 'mt-2 w-full border-t border-gray-200 pt-3'}`}><Camera size={16} />{!compact && 'Kameradan olish'}</button>
    </div>}
    {items.length > 0 && <div className="mt-2 flex flex-wrap gap-2">
      {items.map(item => <div key={item.id} className="relative h-16 w-16 rounded border border-gray-300 bg-gray-50">
        <Image src={item.preview} alt="Detal namunasi" fill unoptimized sizes="64px" className="rounded object-cover" />
        {item.status === 'loading' && <span className="absolute inset-0 grid place-items-center bg-white/80 text-gray-700"><Loader2 size={18} className="animate-spin" /></span>}
        {item.status === 'error' && <span title={item.error} className="absolute inset-0 grid place-items-center bg-red-50/90 text-red-700"><AlertCircle size={20} /></span>}
        <button type="button" disabled={item.status === 'loading'} aria-label="Rasmni olib tashlash" onClick={() => remove(item.id)} className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded border border-gray-300 bg-white text-gray-600 disabled:hidden"><X size={13} /></button>
      </div>)}
    </div>}
    {(error || items.some(item => item.status === 'error')) && <p role="alert" className="mt-2 text-xs text-red-600">{error || 'Rasm yuklanmadi. Uni olib tashlab qayta tanlang.'}</p>}
  </div>;
}
