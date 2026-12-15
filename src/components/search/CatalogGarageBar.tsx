'use client';

import { useEffect, useState } from 'react';
import { CarFront, ChevronDown, ScanBarcode, Trash2 } from 'lucide-react';
import { useCatalog } from '@/context/CatalogContext';
import { BuyerVehicleDialog } from '@/components/buyer/BuyerVehicleDialog';
import { Button } from '@/components/ui/Button';
import { VehiclePhoto } from './VehiclePhoto';

interface CatalogGarageBarProps {
  fitOnly: boolean;
  onFitOnlyChange: (value: boolean) => void;
}

/** Active-vehicle toolbar for switching, clearing, VIN lookup, and fitment filtering. */
export function CatalogGarageBar({ fitOnly, onFitOnlyChange }: CatalogGarageBarProps) {
  const { selectedCar, garageEntries, activateGarageCar, selectCar } = useCatalog();
  const [picker, setPicker] = useState<'model' | 'vin' | null>(null);

  useEffect(() => {
    const openVin = () => {
      if (window.location.hash !== '#vehicle-selector') return;
      setPicker('vin');
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    };
    openVin();
    window.addEventListener('hashchange', openVin);
    return () => window.removeEventListener('hashchange', openVin);
  }, []);

  const handleClearCar = () => {
    selectCar(null);
    if (fitOnly) onFitOnlyChange(false);
  };

  const selectedLabel = [selectedCar?.brandName, selectedCar?.modelName].filter(Boolean).join(' ');

  return (
    <>
      <section
        aria-label="Mening avtomobilim"
        className="marketplace-width mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-white p-3 sm:gap-4 sm:p-4"
      >
        {(selectedCar || garageEntries.length > 0) && (
          <div className="flex w-full min-w-0 items-center gap-3 xl:w-auto xl:flex-1">
            {selectedCar && <VehiclePhoto car={selectedCar} />}
            <div className="min-w-0 flex-1">
              <p className="mb-1 text-xs text-muted">{selectedCar ? 'Mening avtomobilim' : 'Garaj'}</p>
              {garageEntries.length > (selectedCar ? 1 : 0) ? (
                <select
                  aria-label="Garajdan avtomobil tanlash"
                  value={garageEntries.find(item => item.isActive)?.id || ''}
                  onChange={event => activateGarageCar(event.target.value)}
                  className="h-11 w-full max-w-xs rounded-lg border border-border bg-white px-2 text-sm font-semibold"
                >
                  {!selectedCar && (
                    <option value="" disabled>
                      Garajdan tanlash
                    </option>
                  )}
                  {garageEntries.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.brandName} {item.modelName}
                      {item.year ? ` · ${item.year}` : ''}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="break-words font-semibold">
                  {selectedLabel}
                  {selectedCar?.year ? ` · ${selectedCar.year}` : ''}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button
            size="sm"
            aria-haspopup="dialog"
            onClick={() => setPicker('model')}
            className="flex-1 whitespace-nowrap sm:flex-auto"
          >
            <CarFront size={18} aria-hidden="true" />
            <span>{selectedCar ? 'Almashtirish' : 'Avtomobil tanlash'}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </Button>
          {selectedCar && (
            <Button
              size="sm"
              variant="danger"
              aria-label="Tanlangan avtomobilni tozalash"
              title="Tanlangan avtomobilni tozalash"
              onClick={handleClearCar}
              className="whitespace-nowrap"
            >
              <Trash2 size={16} aria-hidden="true" />
              <span>Tozalash</span>
            </Button>
          )}
          <Button
            size="sm"
            variant="secondary"
            aria-haspopup="dialog"
            aria-label="VIN orqali izlash"
            onClick={() => setPicker('vin')}
          >
            <ScanBarcode size={18} aria-hidden="true" />
            <span>
              VIN<span className="hidden sm:inline"> orqali izlash</span>
            </span>
          </Button>
        </div>

        <Button
          variant="ghost"
          onClick={() => (selectedCar ? onFitOnlyChange(!fitOnly) : setPicker('model'))}
          role="switch"
          aria-checked={fitOnly}
          className="w-full px-2 sm:ml-auto sm:w-auto"
        >
          <span aria-hidden="true" className={`relative h-6 w-11 rounded-full ${fitOnly ? 'bg-primary' : 'bg-slate-300'}`}>
            <span className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white ${fitOnly ? 'translate-x-5' : ''}`} />
          </span>
          <span>Faqat mos detallar</span>
        </Button>
      </section>
      {picker && <BuyerVehicleDialog initialMode={picker} onClose={() => setPicker(null)} />}
    </>
  );
}
