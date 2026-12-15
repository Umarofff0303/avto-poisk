'use client';

import { useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Command } from 'cmdk';
import { Check, ChevronDown, MapPin, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { REGIONS } from '@/lib/catalog';
import { transliterateCyrillicToLatin } from '@/lib/transliteration';

interface RegionPickerProps {
  id?: string;
  value: string;
  onChange: (region: string) => void;
  compact?: boolean;
  regions?: readonly string[];
  allowAll?: boolean;
}

const allRegions = 'Barcha hududlar';

function searchKey(text: string) {
  return transliterateCyrillicToLatin(text.trim().toLowerCase()).replace(/'/g, '');
}

function matchRegion(item: string, query: string) {
  const name = searchKey(item);
  const term = searchKey(query);
  return name.startsWith(term) ? 1 : name.includes(term) ? 0.5 : 0;
}

export function RegionPicker({ id, value, onChange, compact, regions = REGIONS, allowAll = true }: RegionPickerProps) {
  const [open, setOpen] = useState(false);
  const choices = allowAll ? ['', ...regions] : regions;
  const label = value || (compact ? 'Hudud' : allRegions);

  return <Popover.Root open={open} onOpenChange={setOpen}>
    <Popover.Trigger asChild>
      <Button id={id} variant="secondary" title={label} aria-label={`Hududni tanlang, ${value || allRegions}`}
        className={`group min-w-0 justify-start rounded-xl px-3 text-sm data-[state=open]:border-primary data-[state=open]:bg-primary-soft ${compact ? 'max-w-44 gap-1 px-2 text-xs md:gap-2 md:px-3 lg:text-sm' : 'w-full'}`}>
        <MapPin className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="truncate">{label}</span>
        <ChevronDown className="ml-auto size-4 shrink-0 text-muted group-data-[state=open]:rotate-180" aria-hidden="true" />
      </Button>
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Content align="start" sideOffset={8} collisionPadding={12} aria-label="Hudud tanlash"
        className="region-popover rounded-2xl border border-border bg-white p-2 text-foreground">
        <Command label="Hududlar" defaultValue={value || allRegions}
          filter={matchRegion}>
          <div className="field-group flex h-11 items-center gap-2 rounded-lg border px-3">
            <Search className="size-4 shrink-0 text-muted" aria-hidden="true" />
            <Command.Input placeholder="Hududni qidiring…" aria-label="Hududni qidiring" autoComplete="off"
              className="min-w-0 flex-1 bg-transparent text-base placeholder:text-muted sm:text-sm" />
          </div>
          <Command.List className="mt-2 max-h-72 overflow-y-auto overscroll-contain">
            <Command.Empty className="p-4 text-center text-sm text-muted">Hudud topilmadi</Command.Empty>
            {choices.map(region => <Command.Item key={region} value={region || allRegions}
              onSelect={() => { setOpen(false); onChange(region); }}
              className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm data-[selected=true]:bg-primary-soft">
              <span className={region === value ? 'font-semibold text-primary' : ''}>{region || allRegions}</span>
              {region === value && <><Check className="size-4 shrink-0 text-primary" aria-hidden="true" /><span className="sr-only">Tanlangan</span></>}
            </Command.Item>)}
          </Command.List>
        </Command>
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}
