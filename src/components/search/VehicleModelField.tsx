import { Command } from 'cmdk';
import { ArrowLeft, ChevronRight, Search } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import type { CarModelOption } from './CarModelPicker';
import { useVehicleOptions } from './useVehicleOptions';

interface Props {
  initialQuery: string;
  expanded: boolean;
  onChoose: (model: CarModelOption) => void;
}

const itemStyle = 'flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 text-sm data-[selected=true]:bg-primary-soft';

export function VehicleModelField({ initialQuery, expanded, onChoose }: Props) {
  const [open, setOpen] = useState(expanded || !!initialQuery);
  const input = useRef<HTMLInputElement>(null);
  const options = useVehicleOptions(open, initialQuery);
  return <Command className="min-w-0" shouldFilter={false} label="Brend yoki avtomobil modelini qidirish"
    onBlur={event => { if (!expanded && !event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
    onKeyDown={event => {
      if (event.key === 'Escape' && open && !expanded) {
        event.stopPropagation();
        setOpen(false);
      }
    }}>
    {options.brand && <Button variant="ghost" size="sm" className="mb-1" onClick={() => {
      options.back();
      input.current?.focus();
    }}><ArrowLeft size={16} />{options.brand.name}</Button>}
    <div className="field-group flex h-11 items-center gap-2 rounded-lg border border-border bg-white px-3">
      <Search size={16} className="shrink-0 text-muted" />
      <Command.Input ref={input} autoComplete="off" maxLength={80} onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)} value={options.query} onValueChange={text => { setOpen(true); options.search(text); }}
        placeholder={options.brand ? 'Modelni qidiring' : 'Marka yoki model'} className="min-w-0 flex-1 text-base sm:text-sm" />
    </div>
    {open && <Command.List className="mt-2 max-h-56 overflow-y-auto overscroll-contain rounded-xl border border-border bg-white p-1"
      onMouseDown={event => event.preventDefault()}>
      {options.models.map(model => <Command.Item key={model.id} value={model.id} className={itemStyle} onSelect={() => onChoose(model)}>
        <span>{model.brand.name} <strong>{model.name}</strong></span>
      </Command.Item>)}
      {options.more && !options.busy && <Command.Item value="more" className={itemStyle} onSelect={options.next}>Yana ko‘rsatish</Command.Item>}
      {options.brands.map(brand => <Command.Item key={brand.id} value={brand.id} className={itemStyle}
        onSelect={() => { options.search('', brand); input.current?.focus(); }}>
        {brand.name}<ChevronRight size={16} />
      </Command.Item>)}
      {options.busy ? <Command.Loading className="p-3 text-sm text-muted">Qidirilmoqda…</Command.Loading>
        : options.failed ? <Command.Item value="retry" className={itemStyle} onSelect={options.reload}>Qayta urinish</Command.Item>
          : <Command.Empty className="p-3 text-sm text-muted">Model topilmadi</Command.Empty>}
    </Command.List>}
  </Command>;
}
