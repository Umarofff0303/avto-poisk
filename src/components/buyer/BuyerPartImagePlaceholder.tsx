import { Image as ImageIcon } from 'lucide-react';

export function BuyerPartImagePlaceholder({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
  return <div role="img" aria-label="Mahsulot rasmi mavjud emas" className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F0F2F5] text-[#667085]">
    <ImageIcon size={size === 'lg' ? 36 : 25} strokeWidth={1.5} aria-hidden="true" />
    {size === 'lg' && <span className="text-xs">Rasm mavjud emas</span>}
  </div>;
}
