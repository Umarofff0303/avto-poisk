import { Image as ImageIcon } from 'lucide-react';

export function BuyerPartImagePlaceholder({ size = 'sm', className = '' }: { size?: 'sm' | 'lg'; className?: string }) {
  return <div role="img" aria-label="Rasm mavjud emas" className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F0F2F5] text-[#667085] ${className}`}>
    <ImageIcon size={size === 'lg' ? 36 : 25} strokeWidth={1.5} aria-hidden="true" />
    <span className="text-xs">Rasm mavjud emas</span>
  </div>;
}
