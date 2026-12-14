'use client';

import Link from 'next/link';
import { useCatalog } from '@/context/CatalogContext';
import styles from './BuyerHome.module.css';
import { PART_ZONES } from '@/lib/part-zones';

const labels: Record<string, string> = { all: 'Barchasi', engine: 'Dvigatel', chassis: 'Osma', brakes: 'Tormoz tizimi', electrics: 'Yoritish', wheels: 'G‘ildiraklar', body: 'Kuzov', oil_filters: 'Moy va filtrlar' };

export function BuyerCategoryTiles() {
  const { selectedCar } = useCatalog();
  return <nav aria-label="Ehtiyot qism kategoriyalari" className={styles.categories}>
    {PART_ZONES.map(zone => {
      const params = new URLSearchParams({ zone: zone.id });
      if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
      if (selectedCar?.year) params.set('year', String(selectedCar.year));
      return <Link key={zone.id} href={`/catalog?${params}`}>{labels[zone.id]}</Link>;
    })}
  </nav>;
}
