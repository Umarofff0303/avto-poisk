import { BuyerPartImagePlaceholder } from '@/components/buyer/BuyerPartImagePlaceholder';

interface PartImagePlaceholderProps {
  category?: string | null;
  title?: string;
  size?: 'sm' | 'lg';
  className?: string;
}

export function PartImagePlaceholder({
  size = 'sm',
  className = '',
}: PartImagePlaceholderProps) {
  return <BuyerPartImagePlaceholder size={size} className={className} />;
}
