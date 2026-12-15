'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { Car } from 'lucide-react';
import { z } from 'zod';
import type { SelectedCar } from './CarSelector';

const photoSchema = z.object({
  imageUrl: z.string().regex(/^(https:\/\/|\/(?!\/))/),
  sourceUrl: z.string().url().optional(),
  author: z.string().optional(),
  license: z.string().optional(),
  licenseUrl: z.string().url().optional(),
});

type VehiclePhotoData = z.infer<typeof photoSchema>;

function buildVehiclePhotoQuery(car: SelectedCar | null) {
  const params = new URLSearchParams();
  if (car?.modelId) params.set('modelId', car.modelId);
  if (car?.year) params.set('year', String(car.year));
  return params.toString();
}

/** Displays a full-bleed rounded thumbnail and attribution for the active vehicle. */
export function VehiclePhoto({ car }: { car: SelectedCar | null }) {
  const query = buildVehiclePhotoQuery(car);
  const label = [car?.brandName, car?.modelName].filter(Boolean).join(' ') || 'Tanlangan avtomobil';
  return <Photo key={query} query={query} label={label} />;
}

function Photo({ query, label }: { query: string; label: string }) {
  const [photo, setPhoto] = useState<VehiclePhotoData | null>(null);

  useEffect(() => {
    if (!query) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2200);

    fetch(`/api/vehicles/images?${query}`, { signal: controller.signal })
      .then(async response => (response.ok ? response.json() : null))
      .then(data => {
        const parsed = photoSchema.safeParse(data?.image);
        if (!controller.signal.aborted && parsed.success) {
          setPhoto(parsed.data);
        }
      })
      .catch(() => {})
      .finally(() => clearTimeout(timer));

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <figure className="vehicle-photo shrink-0">
      <div className="vehicle-frame relative grid place-items-center overflow-hidden rounded-lg bg-slate-50 text-muted">
        {photo ? (
          <Image
            src={photo.imageUrl}
            alt={label}
            fill
            unoptimized
            referrerPolicy="no-referrer"
            onError={() => setPhoto(null)}
            className="object-cover"
          />
        ) : (
          <Car className="size-8 md:size-12" strokeWidth={1.5} aria-hidden="true" />
        )}
      </div>
      {photo?.sourceUrl && (
        <figcaption className="mt-1 flex min-w-0 items-center justify-center gap-1 text-[11px] leading-4 text-[#667085]">
          <a
            className="truncate no-underline transition-colors hover:text-[#164E63]"
            title={photo.author}
            href={photo.sourceUrl}
            target="_blank"
            rel="noreferrer"
          >
            {photo.author}
          </a>
          <a
            className="shrink-0 no-underline transition-colors hover:text-[#164E63]"
            href={photo.licenseUrl}
            target="_blank"
            rel="noreferrer"
          >
            {photo.license}
          </a>
        </figcaption>
      )}
    </figure>
  );
}
