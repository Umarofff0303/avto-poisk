'use client';

import type { NewListingForm } from './useNewListing';
import { ImageUploader } from '@/components/upload/ImageUploader';

export function ListingPublishFields({ form }: { form: NewListingForm }) {
  const { setUploading, setImages, images } = form;
  return <div className="space-y-4">
        {/* Images with Client-Side WebP Compression */}
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            Qism rasmlari
          </label>
          <ImageUploader
            onUploadComplete={(urls) => setImages(urls)}
            maxImages={5}
            initialImages={images}
            onBusyChange={setUploading}
          />
        </div>

  </div>;
}
