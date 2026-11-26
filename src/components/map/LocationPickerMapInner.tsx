'use client';

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { addMapBaseTileLayer } from '@/lib/map-tile-layer';
import { findNearestMarket } from '@/lib/geo-map';
import { MapPin, Navigation } from 'lucide-react';
import { toast } from 'sonner';

export interface LocationPickerMapInnerProps {
  value?: { lat: number; lng: number } | null;
  onChange: (coords: { lat: number; lng: number; marketName?: string }) => void;
  height?: string | number;
  initialCenter?: [number, number];
  className?: string;
}

export default function LocationPickerMapInner({
  value,
  onChange,
  height = 280,
  initialCenter = [41.2235, 69.2154],
  className = '',
}: LocationPickerMapInnerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const currentLat = value?.lat ?? initialCenter[0];
  const currentLng = value?.lng ?? initialCenter[1];

  const [nearestMarket, setNearestMarket] = useState<string | null>(null);

  useEffect(() => {
    const market = findNearestMarket(currentLat, currentLng);
    if (market) {
      setNearestMarket(`${market.market.name} (~${market.distanceKm} km)`);
    } else {
      setNearestMarket(null);
    }
  }, [currentLat, currentLng]);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [currentLat, currentLng],
        zoom: 15,
        attributionControl: false,
      });

      addMapBaseTileLayer(map);

      // Custom Apple Maps Draggable Capsule Marker
      const createIcon = () =>
        L.divIcon({
          className: 'macos-picker-marker',
          html: `
            <div style="display: inline-flex; align-items: center; justify-content: center; transform: translate(-50%, -100%); cursor: grab; user-select: none;">
              <div style="
                display: flex;
                align-items: center;
                gap: 5px;
                background-color: #2F80ED;
                color: #FFFFFF;
                font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui;
                font-size: 11px;
                font-weight: 700;
                padding: 5px 10px;
                border-radius: 6px;
                white-space: nowrap;
                border: 2px solid #FFFFFF;
                box-shadow: 0 4px 14px rgba(47, 128, 237, 0.45);
              ">
                <span>📍 Do‘kon shu yerda</span>
              </div>
            </div>
          `,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

      const marker = L.marker([currentLat, currentLng], {
        icon: createIcon(),
        draggable: true,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        const nearest = findNearestMarket(pos.lat, pos.lng);
        onChangeRef.current({
          lat: Number(pos.lat.toFixed(6)),
          lng: Number(pos.lng.toFixed(6)),
          marketName: nearest?.market.name,
        });
      });

      map.on('click', (e: L.LeafletMouseEvent) => {
        marker.setLatLng(e.latlng);
        const nearest = findNearestMarket(e.latlng.lat, e.latlng.lng);
        onChangeRef.current({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
          marketName: nearest?.market.name,
        });
      });

      mapInstanceRef.current = map;
      markerRef.current = marker;
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [currentLat, currentLng]);

  // Update marker position if value changes externally
  const valLat = value?.lat;
  const valLng = value?.lng;
  useEffect(() => {
    if (markerRef.current && valLat !== undefined && valLng !== undefined) {
      markerRef.current.setLatLng([valLat, valLng]);
      mapInstanceRef.current?.setView([valLat, valLng]);
    }
  }, [valLat, valLng]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolokatsiya qo‘llab-quvvatlanmaydi');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        markerRef.current?.setLatLng([lat, lng]);
        mapInstanceRef.current?.setView([lat, lng], 17);
        const nearest = findNearestMarket(lat, lng);
        onChange({ lat, lng, marketName: nearest?.market.name });
        toast.success('Joylashuv aniqlandi');
      },
      () => {
        toast.error('Joylashuvni aniqlab bo‘lmadi. Xaritadan nuqtani o‘zingiz bosing.');
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  return (
    <div className={`overflow-hidden rounded-md border border-[#E5E5EA] bg-white shadow-sm ${className}`}>
      {/* Top helper bar */}
      <div className="flex items-center justify-between border-b border-[#E5E5EA] bg-[#F5F5F7] px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5 font-medium text-[#1D1D1F]">
          <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>Xaritada do‘koningiz joyini bosing yoki markerni suring</span>
        </div>

        <button
          type="button"
          onClick={handleUseCurrentLocation}
          className="flex items-center gap-1 rounded border border-[#D1D1D6] bg-white px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)] hover:bg-slate-50"
        >
          <Navigation className="h-3 w-3" />
          <span>Hozirgi joyim</span>
        </button>
      </div>

      {/* Map container */}
      <div
        ref={mapContainerRef}
        style={{ height: typeof height === 'number' ? `${height}px` : height, width: '100%' }}
        className="relative z-0 bg-[#F5F5F7]"
      />

      {/* Bottom coordinate readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E5EA] bg-[#FAFAFC] px-3 py-2 text-xs text-[#86868B]">
        <span className="font-mono text-[11px] tabular-nums text-[#1D1D1F]">
          GPS: {currentLat.toFixed(5)}, {currentLng.toFixed(5)}
        </span>
        {nearestMarket && (
          <span className="text-[11px] font-semibold text-[var(--accent)]">
            {nearestMarket}
          </span>
        )}
      </div>
    </div>
  );
}
