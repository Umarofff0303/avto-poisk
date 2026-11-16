'use client';

import React, { useState, useRef } from 'react';
import imageCompression from 'browser-image-compression';
import { Upload, X, CheckCircle2, AlertCircle, Image as ImageIcon, Loader2 } from 'lucide-react';

interface ImageUploaderProps {
  onUploadComplete: (urls: string[]) => void;
  initialImages?: string[];
  maxImages?: number;
  className?: string;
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
}: ImageUploaderProps) {
  const [images, setImages] = useState<ImageUploadItem[]>(
    initialImages.map((url, idx) => ({
      id: `initial-${idx}`,
      previewUrl: url,
      originalSize: 0,
      compressedSize: 0,
      progress: 100,
      status: 'success',
      uploadedUrl: url,
    }))
  );

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Format bytes to human readable format (KB / MB)
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remainingSlots = maxImages - images.length;
    const filesToProcess = Array.from(files).slice(0, remainingSlots);

    for (const file of filesToProcess) {
      const uploadId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const previewUrl = URL.createObjectURL(file);

      const newItem: ImageUploadItem = {
        id: uploadId,
        previewUrl,
        originalSize: file.size,
        progress: 10,
        status: 'compressing',
      };

      setImages((prev) => [...prev, newItem]);

      try {
        // 1. Client-Side WebP Compression (<150KB, max 1200px)
        const compressionOptions = {
          maxSizeMB: 0.15, // 150KB
          maxWidthOrHeight: 1200,
          useWebWorker: true,
          fileType: 'image/webp',
          initialQuality: 0.8,
        };

        const compressedFile = await imageCompression(file, compressionOptions);

        setImages((prev) =>
          prev.map((item) =>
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

        // 2. Upload compressed WebP to server endpoint
        const formData = new FormData();
        formData.append('file', compressedFile, `part-${uploadId}.webp`);

        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) {
          throw new Error('Rasm yuklashda server xatoligi yuz berdi');
        }

        const data = await res.json();
        const uploadedUrl = data.url;

        setImages((prev) => {
          const updated = prev.map((item) =>
            item.id === uploadId
              ? { ...item, status: 'success' as const, progress: 100, uploadedUrl }
              : item
          );
          // Emit completed URLs to parent
          const allUrls = updated
            .filter((i) => i.status === 'success' && i.uploadedUrl)
            .map((i) => i.uploadedUrl as string);
          onUploadComplete(allUrls);
          return updated;
        });
      } catch (err: any) {
        console.error('Image compression or upload error:', err);
        setImages((prev) =>
          prev.map((item) =>
            item.id === uploadId
              ? {
                  ...item,
                  status: 'error',
                  errorMessage: err.message || 'Xatolik',
                }
              : item
          )
        );
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const filtered = prev.filter((item) => item.id !== id);
      const allUrls = filtered
        .filter((i) => i.status === 'success' && i.uploadedUrl)
        .map((i) => i.uploadedUrl as string);
      onUploadComplete(allUrls);
      return filtered;
    });
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Upload Zone */}
      {images.length < maxImages && (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition-all hover:border-blue-500 hover:bg-blue-50/50 dark:border-slate-700 dark:bg-slate-900/50 dark:hover:border-blue-500"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/heic,image/webp"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="rounded-full bg-blue-100 p-3 text-blue-600 transition-transform group-hover:scale-110 dark:bg-blue-950/80 dark:text-blue-400">
            <Upload className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
            Rasm yuklash uchun bosing yoki shu yerga tashlang
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            JPG, PNG, HEIC yuklashingiz mumkin. Avtomatik tarzda <b>WebP formatga (&lt;150KB)</b> siqiladi.
          </p>
          <span className="mt-2 text-[11px] font-medium text-slate-400">
            Maksimal: {maxImages} ta rasm ({images.length}/{maxImages})
          </span>
        </div>
      )}

      {/* Image Thumbnails & Progress Grid */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {images.map((item) => (
            <div
              key={item.id}
              className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              {/* Thumbnail image */}
              <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                <img
                  src={item.previewUrl}
                  alt="Upload preview"
                  className="h-full w-full object-cover"
                />

                {/* Status Overlay */}
                {item.status === 'compressing' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/60 p-2 text-center text-white backdrop-blur-xs">
                    <Loader2 className="h-5 w-5 animate-spin text-blue-400" />
                    <span className="mt-1 text-[11px] font-medium">WebP ga siqilmoqda...</span>
                  </div>
                )}

                {item.status === 'uploading' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/60 p-2 text-center text-white backdrop-blur-xs">
                    <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
                    <span className="mt-1 text-[11px] font-medium">Yuklanmoqda...</span>
                  </div>
                )}

                {item.status === 'success' && (
                  <div className="absolute right-1.5 top-1.5 rounded-full bg-emerald-500 p-1 text-white shadow-sm">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </div>
                )}

                {item.status === 'error' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-rose-900/70 p-2 text-center text-white">
                    <AlertCircle className="h-5 w-5 text-rose-300" />
                    <span className="mt-1 text-[11px]">{item.errorMessage || 'Xatolik'}</span>
                  </div>
                )}
              </div>

              {/* Compression Ratio Badge */}
              {item.compressedSize !== undefined && item.originalSize > 0 && (
                <div className="mt-2 text-center text-[10px] text-slate-500 dark:text-slate-400">
                  <span className="line-through">{formatBytes(item.originalSize)}</span>
                  <span className="mx-1 text-emerald-600 font-bold">➔</span>
                  <b className="text-emerald-600">{formatBytes(item.compressedSize)}</b>
                </div>
              )}

              {/* Remove Button */}
              <button
                type="button"
                onClick={() => removeImage(item.id)}
                className="absolute left-1.5 top-1.5 rounded-full bg-slate-900/70 p-1 text-white opacity-0 transition-opacity group-hover:opacity-100 hover:bg-rose-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

