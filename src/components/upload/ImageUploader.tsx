'use client';

import React, { useRef, useState } from 'react';
import Image from 'next/image';
import imageCompression from 'browser-image-compression';
import {
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Upload,
  X,
} from 'lucide-react';

interface ImageUploaderProps {
  onUploadComplete: (urls: string[]) => void;
  initialImages?: string[];
  maxImages?: number;
  className?: string;
  uploadEndpoint?: string;
}

interface ImageUploadItem {
  id: string;
  previewUrl: string;
  originalSize: number;
  compressedSize?: number;
  progress: number;
  status: 'compressing' | 'uploading' | 'success' | 'error';
  uploadedUrl?: string;
  errorMessage?: string;
}

export function ImageUploader({
  onUploadComplete,
  initialImages = [],
  maxImages = 5,
  className = '',
  uploadEndpoint = '/api/upload',
}: ImageUploaderProps) {
  const [images, setImages] = useState<ImageUploadItem[]>(
    initialImages.map((url, index) => ({
      id: 'initial-' + index,
      previewUrl: url,
      originalSize: 0,
      compressedSize: 0,
      progress: 100,
      status: 'success',
      uploadedUrl: url,
    }))
  );
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const uploadedCount = images.filter((image) => image.status === 'success').length;

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const unit = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const index = Math.floor(Math.log(bytes) / Math.log(unit));
    return parseFloat((bytes / Math.pow(unit, index)).toFixed(1)) + ' ' + sizes[index];
  };

  const processFiles = async (files: File[]) => {
    const imageFiles = files.filter((file) => file.type.startsWith('image/'));
    const remainingSlots = Math.max(0, maxImages - images.length);
    const filesToProcess = imageFiles.slice(0, remainingSlots);

    for (const file of filesToProcess) {
      const uploadId = Date.now() + '-' + Math.random().toString(36).substring(2, 9);
      const previewUrl = URL.createObjectURL(file);

      const newItem: ImageUploadItem = {
        id: uploadId,
        previewUrl,
        originalSize: file.size,
        progress: 10,
        status: 'compressing',
      };

      setImages((previous) => [...previous, newItem]);

      try {
        const compressedFile = await imageCompression(file, {
          maxSizeMB: 0.15,
          maxWidthOrHeight: 1200,
          useWebWorker: true,
          fileType: 'image/webp',
          initialQuality: 0.8,
        });

        setImages((previous) =>
          previous.map((item) =>
            item.id === uploadId
              ? {
                  ...item,
                  compressedSize: compressedFile.size,
                  status: 'uploading',
                  progress: 50,
                }
              : item
          )
        );

        const formData = new FormData();
        const isReceipt = uploadEndpoint.includes('receipt');
        const filePrefix = isReceipt ? 'receipt-' : 'part-';
        formData.append('file', compressedFile, filePrefix + uploadId + '.webp');
        if (isReceipt) {
          formData.append('type', 'receipt');
        }

        const res = await fetch(uploadEndpoint, {
          method: 'POST',
          body: formData,
        });
        if (!res.ok) throw new Error('Rasm yuklashda server xatoligi yuz berdi');

        const data = await res.json();
        const uploadedUrl = data.url as string;

        setImages((previous) => {
          const updated = previous.map((item) =>
            item.id === uploadId
              ? { ...item, status: 'success' as const, progress: 100, uploadedUrl }
              : item
          );
          onUploadComplete(
            updated
              .filter((item) => item.status === 'success' && item.uploadedUrl)
              .map((item) => item.uploadedUrl as string)
          );
          return updated;
        });
      } catch (error: unknown) {
        console.error('Image compression or upload error:', error);
        setImages((previous) =>
          previous.map((item) =>
            item.id === uploadId
              ? {
                  ...item,
                  status: 'error',
                  errorMessage: error instanceof Error ? error.message : 'Yuklashda xatolik',
                }
              : item
          )
        );
      }
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files?.length) void processFiles(Array.from(files));
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    void processFiles(Array.from(event.dataTransfer.files));
  };

  const removeImage = (id: string) => {
    setImages((previous) => {
      const removed = previous.find((item) => item.id === id);
      if (removed?.previewUrl.startsWith('blob:')) URL.revokeObjectURL(removed.previewUrl);
      const filtered = previous.filter((item) => item.id !== id);
      onUploadComplete(
        filtered
          .filter((item) => item.status === 'success' && item.uploadedUrl)
          .map((item) => item.uploadedUrl as string)
      );
      return filtered;
    });
  };

  return (
    <section className={'space-y-3.5 ' + className}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-semibold tracking-display text-zinc-100">Rasmlarni yuklang</h3>
          <p className="mt-1 text-[11px] text-zinc-500">Surat qo‘shing yoki kameradan oling</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 border border-white/[0.08] bg-[#121215] px-2.5 py-1.5 font-mono text-[9px] text-zinc-400">
          <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
          Yuklandi <strong className="text-zinc-100">{uploadedCount}</strong>
          <span className="text-zinc-600">/ {maxImages}</span>
        </span>
      </div>

      {images.length < maxImages ? (
        <div
          onDragEnter={(event) => {
            event.preventDefault();
            setIsDragOver(true);
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragOver(false);
          }}
          onDrop={handleDrop}
          className={
            'relative overflow-hidden border border-dashed p-3 transition-colors sm:p-5 ' +
            (isDragOver
              ? 'border-teal-300 bg-teal-400/[0.06]'
              : 'border-white/[0.12] bg-[#0d0d10] hover:border-teal-400/45')
          }
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/heic,image/webp"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="group flex min-h-[178px] w-full flex-col items-center justify-center px-2 py-4 text-center outline-none sm:min-h-[198px]"
          >
            <div className="relative mb-3 flex h-14 w-14 items-center justify-center border border-white/[0.08] bg-[#121215] text-teal-300 transition-colors group-hover:border-teal-400/35 group-hover:bg-teal-400/[0.06]">
              <Upload className="h-5 w-5" />
              <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-teal-300" />
            </div>
            <span className="font-display text-sm font-semibold tracking-display text-zinc-100">
              {isDragOver ? 'Rasmlarni shu yerga qo‘yib yuboring' : 'Rasmlarni shu yerga tashlang'}
            </span>
            <span className="mt-1.5 text-xs text-zinc-500">
              yoki <span className="font-medium text-teal-300">fayl tanlash uchun bosing</span>
            </span>
            <span className="mt-3 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-zinc-600">
              <ImageIcon className="h-3 w-3" /> JPG · PNG · HEIC · WEBP
            </span>
          </button>

          <div className="flex flex-col items-center justify-between gap-2 border-t border-white/[0.06] px-2 pt-3 sm:flex-row">
            <p className="text-center text-[10px] leading-4 text-zinc-600 sm:text-left">
              Rasmlar WebP formatga, 150 KB gacha avtomatik siqiladi.
            </p>
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 border border-white/[0.08] px-2.5 py-1.5 text-[10px] font-medium text-zinc-400 transition-colors hover:border-teal-400/35 hover:text-teal-200"
            >
              Kamera bilan suratga olish
            </button>
          </div>

          <svg aria-hidden="true" viewBox="0 0 220 104" className="pointer-events-none absolute bottom-10 right-4 hidden h-20 w-44 opacity-60 sm:block">
            <rect x="74" y="4" width="72" height="45" rx="4" fill="#18181b" stroke="#52525b" strokeDasharray="4 4" />
            <path d="M110 33V16m0 0-7 7m7-7 7 7" fill="none" stroke="#5eead4" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
            <path d="M66 58h88m-79 0 8 35h54l8-35m-58 0 10 35m12-35v35m12-35-10 35m-19-35-2 35m37-35 2 35" fill="none" stroke="#71717a" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4" />
            <circle cx="45" cy="26" r="2.5" fill="#5eead4" />
            <circle cx="32" cy="53" r="1.8" fill="#a1a1aa" />
            <circle cx="171" cy="35" r="2" fill="#5eead4" />
          </svg>
        </div>
      ) : null}

      {images.length > 0 ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
          {images.map((item) => (
            <div key={item.id} className="group relative overflow-hidden border border-white/[0.08] bg-[#121215] p-1.5">
              <div className="relative aspect-square w-full overflow-hidden bg-[#09090b]">
                <Image src={item.previewUrl} alt="Yuklangan rasm" fill unoptimized sizes="(max-width: 640px) 50vw, 25vw" className="object-cover" />
                {item.status === 'compressing' || item.status === 'uploading' ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#09090b]/75 p-2 text-center text-white backdrop-blur-sm">
                    <Loader2 className="h-5 w-5 animate-spin text-teal-300" />
                    <span className="mt-1 text-[10px] font-medium">
                      {item.status === 'compressing' ? 'Siqilmoqda…' : 'Yuklanmoqda…'}
                    </span>
                  </div>
                ) : null}
                {item.status === 'success' ? (
                  <div className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center border border-emerald-300/30 bg-emerald-400/90 text-zinc-950">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </div>
                ) : null}
                {item.status === 'error' ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-rose-950/85 p-2 text-center text-white">
                    <AlertCircle className="h-5 w-5 text-rose-300" />
                    <span className="mt-1 line-clamp-3 text-[10px]">{item.errorMessage || 'Yuklashda xatolik'}</span>
                  </div>
                ) : null}
              </div>

              {item.compressedSize !== undefined && item.originalSize > 0 ? (
                <div className="px-1 pb-1 pt-2 text-center font-mono text-[9px] text-zinc-500">
                  <span>{formatBytes(item.originalSize)}</span>
                  <span className="mx-1 text-teal-400">→</span>
                  <strong className="text-teal-300">{formatBytes(item.compressedSize)}</strong>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => removeImage(item.id)}
                aria-label="Rasmni olib tashlash"
                className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center border border-white/10 bg-[#09090b]/85 text-zinc-200 opacity-100 transition-colors hover:border-rose-400/40 hover:bg-rose-500/20 hover:text-rose-200 sm:opacity-0 sm:group-hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
