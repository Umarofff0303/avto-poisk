'use client';

import type { NewListingForm } from './useNewListing';
import { CarModelPicker } from '@/components/search/CarModelPicker';

export function ListingFitmentFields({ form }: { form: NewListingForm }) {
  const { selectedModels, setSelectedModels } = form;
  return <div className="space-y-4">
        <CarModelPicker
          selectedModels={selectedModels}
          onChange={setSelectedModels}
          label="Mos keluvchi avtomobil modellari *"
          hint="Bir nechta modelni qidiring. Katalogda topilmasa, brendini tanlab yangi modelni qo‘shing."
        />
  </div>;
}
