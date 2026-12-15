'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { CarFront, Plus } from 'lucide-react';
import { useCatalog } from '@/context/CatalogContext';
import { CatalogSearch } from '@/components/search/CatalogSearch';
import { Button } from '@/components/ui/Button';
import { BuyerVehicleDialog } from './BuyerVehicleDialog';
import { useEffect, useRef, useState } from 'react';
import styles from './BuyerHome.module.css';

const hotspots = [
  { zone: 'electrics', label: 'Yoritish', left: '34%', top: '51%' },
  { zone: 'wheels', label: 'G‘ildiraklar', left: '45%', top: '72%' },
  { zone: 'chassis', label: 'Osma', left: '79%', top: '40%' },
];

export function BuyerHero() {
  const { selectedCar, openRequest } = useCatalog();
  const [vehicleOpen, setVehicleOpen] = useState(false);
  const vehicleButton = useRef<HTMLButtonElement>(null);
  const wasVehicleOpen = useRef(false);
  const router = useRouter();
  useEffect(() => {
    if (wasVehicleOpen.current && !vehicleOpen) vehicleButton.current?.focus();
    wasVehicleOpen.current = vehicleOpen;
  }, [vehicleOpen]);
  function chooseZone(zone: string) {
    const params = new URLSearchParams({ zone });
    if (selectedCar?.modelId) params.set('modelId', selectedCar.modelId);
    if (selectedCar?.year) params.set('year', String(selectedCar.year));
    router.push(`/catalog?${params}`);
  }
  return <section className={styles.hero} aria-labelledby="home-title">
    <div className={`marketplace-width ${styles.heroInner}`}>
      <div className={styles.intro}>
        <h1 id="home-title">Qaysi detal kerak?</h1>
        <p>Nomini yozing yoki rasmdan tanlang.</p>
        <CatalogSearch className={styles.search} />
        <div className={styles.under}>
          <Button ref={vehicleButton} variant="secondary" onClick={() => setVehicleOpen(true)} className="px-3 text-foreground"><CarFront size={19} aria-hidden="true" />{selectedCar?.modelName ? `${selectedCar.brandName || ''} ${selectedCar.modelName} ${selectedCar.year || ''}` : 'Avtomobil tanlash'}</Button>
          <Button variant="ghost" onClick={openRequest} className="px-0">Detal topilmadimi?</Button>
        </div>
      </div>
      <div className={styles.drawing} role="group" aria-label="Rasmdan toifa tanlash">
        <Image src="/images/avtopoisk-concept.webp" alt="Ehtiyot qism joylarini ko‘rsatuvchi konsept avtomobil" width={1536} height={614} priority className={styles.car} />
        {hotspots.map(point => <Button key={point.zone} variant="ghost" aria-label={point.label} title={point.label} style={{ left: point.left, top: point.top }} className={styles.pin} onClick={() => chooseZone(point.zone)}><span><Plus size={16} aria-hidden="true" /></span></Button>)}
      </div>
    </div>
    {vehicleOpen && <BuyerVehicleDialog onClose={() => setVehicleOpen(false)} />}
  </section>;
}
