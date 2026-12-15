'use client';

import { useId } from 'react';
import { CarFront, Check, ScanBarcode, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { VehicleModelField } from './VehicleModelField';
import { VehiclePhoto } from './VehiclePhoto';
import { useVehicleSelection } from './useVehicleSelection';

export interface SelectedCar {
  brandId?: string;
  brandName?: string;
  modelId?: string;
  modelName?: string;
  year?: number;
  vin?: string;
}

interface CarSelectorProps {
  onSelectCar: (car: SelectedCar | null) => void;
  initialCar?: SelectedCar | null;
  className?: string;
  garage?: boolean;
  initialMode?: 'model' | 'vin';
  expanded?: boolean;
}

const modes = ['model', 'vin'] as const;

export function CarSelector(props: CarSelectorProps) {
  const { initialCar, initialMode } = props;
  return <VehicleEditor key={`${initialCar?.modelId}:${initialCar?.year}:${initialMode}`} {...props} />;
}

function VehicleEditor({ onSelectCar, initialCar = null, className = '', garage, initialMode = 'model', expanded = false }: CarSelectorProps) {
  const id = useId();
  const selection = useVehicleSelection(initialCar, initialMode);
  const { mode, changeMode, car, message, busy, years } = selection;
  const changed = car?.modelId !== initialCar?.modelId || car?.year !== initialCar?.year || car?.vin !== initialCar?.vin;

  return <div className={`min-w-0 space-y-3 text-foreground ${className}`}>
    {garage && <h2 className="text-sm font-semibold">Avtomobil tanlash</h2>}
      <div role="tablist" aria-label="Avtomobilni tanlash usuli" className="grid w-full grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        {modes.map((tab) => <Button variant={mode === tab ? 'primary' : 'ghost'} key={tab} type="button" id={`${id}-${tab}`} role="tab" aria-selected={mode === tab} aria-controls={`${id}-panel`} tabIndex={mode === tab ? 0 : -1}
          onClick={() => { changeMode(tab); }}
          onKeyDown={(event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === 'Home' ? 'model' : event.key === 'End' ? 'vin' : mode === 'model' ? 'vin' : 'model';
            changeMode(next); document.getElementById(`${id}-${next}`)?.focus();
          }}
          className="min-h-10 gap-1 px-1 text-sm">
          {tab === 'model' ? <><CarFront size={16} />Model</> : <><ScanBarcode size={16} />VIN kod</>}
        </Button>)}
      </div>

    <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${mode}`} className="grid min-w-0 grid-cols-1 gap-3">
      {mode === 'vin' ? <>
        <input aria-label="VIN kodi" aria-describedby={message ? `${id}-status` : undefined} value={selection.vin} maxLength={17}
          autoCapitalize="characters" autoComplete="off" spellCheck={false} readOnly={busy}
          onChange={event => selection.changeVin(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void selection.findVin(); } }}
          placeholder="XWB… (17 belgi)" className="catalog-input min-w-0 font-mono tabular-nums" />
        <Button disabled={busy} onClick={() => void selection.findVin()}><ScanBarcode size={16} />{busy ? 'Tekshirilmoqda…' : 'VIN orqali izlash'}</Button>
      </> : car?.modelId ? <>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {(!garage || changed) && <VehiclePhoto car={car} />}
          <strong className="min-w-0 flex-1 break-words text-sm">{car.brandName} {car.modelName}{car.vin && car.year ? ` · ${car.year}` : ''}</strong>
          <Button variant="secondary" aria-label="Boshqa model tanlash" className="size-11 p-0" onClick={() => selection.choose()}><X size={16} /></Button>
        </div>
        {!car.vin && years.length > 0 && <select aria-label="Avtomobil yili" className="catalog-input min-w-0"
          value={car.year || ''} onChange={event => selection.changeYear(event.target.value)}>
          <option value="">Yil (ixtiyoriy)</option>
          {years.map(year => <option key={year} value={year}>{year}</option>)}
        </select>}
        {(changed || expanded) && <Button onClick={() => onSelectCar(car)}><Check size={16} />{car.vin ? 'VIN natijasini tasdiqlash' : 'Tanlash'}</Button>}
      </> : <VehicleModelField expanded={expanded} initialQuery={selection.query} onChoose={selection.choose} />}
      {message && <p id={`${id}-status`} role="status" className="text-sm text-muted">{message}</p>}
      {initialCar && mode === 'model' && (
        <Button variant="danger" onClick={() => onSelectCar(null)}>
          <Trash2 size={16} aria-hidden="true" />
          <span>Tozalash</span>
        </Button>
      )}
    </div>
  </div>;
}
