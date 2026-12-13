import { redirect } from 'next/navigation';
import BuyerHomePage from '@/components/buyer/BuyerHomePage';

type HomeSearchParams = Record<string, string | string[] | undefined>;

export default async function HomePage({ searchParams }: { searchParams?: Promise<HomeSearchParams> }) {
  const incoming = searchParams ? await searchParams : {};
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(incoming)) {
    if (typeof value === 'string' && value) params.set(key, value);
    else if (Array.isArray(value)) value.forEach(item => params.append(key, item));
  }
  if (params.size) redirect(`/catalog?${params.toString()}`);
  return <BuyerHomePage />;
}
