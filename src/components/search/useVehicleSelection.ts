import { useEffect, useRef, useState } from 'react';
import type { SelectedCar } from './CarSelector';
import type { CarModelOption } from './CarModelPicker';
import { lookupVin, modelSearchSchema } from './vehicleLookup';

export function useVehicleSelection(initialCar: SelectedCar | null, initialMode: 'model' | 'vin') {
  const [mode, setMode] = useState(initialMode);
  const [car, setCar] = useState(initialCar);
  const [years, setYears] = useState<number[]>([]);
  const [vin, setVin] = useState('');
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (!car?.modelId || car.vin || years.length) return;
    const controller = new AbortController();
    fetch('/api/cars/search?id=' + encodeURIComponent(car.modelId), { signal: controller.signal })
      .then(async response => response.ok ? response.json() : null)
      .then(data => {
        if (controller.signal.aborted || !data?.item) return;
        const [model] = modelSearchSchema.parse({ items: [data.item] }).items;
        setYears(model.years);
      }).catch(() => {});
    return () => controller.abort();
  }, [car?.modelId, car?.vin, years.length]);

  function changeMode(next: 'model' | 'vin') {
    pending.current?.abort();
    setBusy(false);
    setMessage('');
    setMode(next);
    setQuery('');
  }
  function choose(model?: CarModelOption) {
    setCar(model ? {
      brandId: model.brand.id, brandName: model.brand.name, modelId: model.id, modelName: model.name,
      year: model.years.length === 1 ? model.years[0] : undefined,
    } : null);
    setYears(model?.years || []);
    setMessage('');
    setQuery('');
  }
  async function findVin() {
    if (busy) return;
    if (vin.length !== 17) { setMessage('VIN kodi 17 belgidan iborat bo‘lishi kerak.'); return; }
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setMessage('');
    try {
      const result = await lookupVin(vin, controller.signal);
      if (controller.signal.aborted) return;
      if (result.car || result.query !== undefined) {
        setMode('model');
        setCar(result.car || null);
        setQuery(result.query || '');
        setYears([]);
      }
      setMessage(result.message);
    } catch {
      if (!controller.signal.aborted) setMessage('VIN tekshirilmadi. Modelni ro‘yxatdan tanlang.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return {
    mode, changeMode, car, choose, message, busy, vin, query, findVin,
    years: [...new Set(car?.year ? [...years, car.year] : years)].sort((a, b) => b - a),
    changeVin(value: string) { setVin(value.toUpperCase().replace(/[^A-Z0-9]/g, '')); setMessage(''); },
    changeYear(value: string) { if (car) setCar({ ...car, year: value ? Number(value) : undefined }); },
  };
}
