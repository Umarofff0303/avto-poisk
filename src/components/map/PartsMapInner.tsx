'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { addMapBaseTileLayer } from '@/lib/map-tile-layer';
import { coordinateSourceLabel, type CoordinateSource } from '@/lib/coordinate-source';

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  priceText?: string;
  storeName?: string;
  addressNote?: string;
  coordinateSource?: CoordinateSource;
  raw?: any;
}

export interface PartsMapInnerProps {
  markers?: MapMarkerItem[];
  center?: [number, number];
  zoom?: number;
  selectedId?: string | null;
  onSelectMarker?: (marker: MapMarkerItem) => void;
  height?: string | number;
  readOnly?: boolean;
  className?: string;
}

export default function PartsMapInner({
  markers = [],
  center = [41.2235, 69.2154], // Sergeli default
  zoom = 13,
  selectedId = null,
  onSelectMarker,
  height = '100%',
  readOnly = false,
  className = '',
}: PartsMapInnerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerGroupRef = useRef<L.LayerGroup | null>(null);
  const latestMapOptionsRef = useRef({ center, zoom, readOnly });
  latestMapOptionsRef.current = { center, zoom, readOnly };
  const centerLat = center[0];
  const centerLng = center[1];

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const { center: initialCenter, zoom: initialZoom, readOnly: initialReadOnly } = latestMapOptionsRef.current;
      const map = L.map(mapContainerRef.current, {
        center: initialCenter,
        zoom: initialZoom,
        zoomControl: !initialReadOnly,
        dragging: !initialReadOnly,
        touchZoom: !initialReadOnly,
        scrollWheelZoom: !initialReadOnly,
        doubleClickZoom: !initialReadOnly,
        boxZoom: !initialReadOnly,
        attributionControl: false,
      });

      addMapBaseTileLayer(map);

      // Attribution small in bottom-right
      L.control
        .attribution({
          position: 'bottomright',
          prefix: '<span style="font-size: 10px; color: #8E8E93;">© CartoDB / OSM</span>',
        })
        .addTo(map);

      mapInstanceRef.current = map;
      markerGroupRef.current = L.layerGroup().addTo(map);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Update Center & Zoom
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.setView([centerLat, centerLng], zoom, { animate: true });
  }, [centerLat, centerLng, zoom]);

  // Update Markers
  useEffect(() => {
    if (!mapInstanceRef.current || !markerGroupRef.current) return;

    markerGroupRef.current.clearLayers();

    if (markers.length === 0 && !readOnly) return;

    // In readOnly single location mode without markers, place a single center marker
    const effectiveMarkers: MapMarkerItem[] =
      markers.length > 0
        ? markers
        : [
            {
              id: 'center-pin',
              lat: centerLat,
              lng: centerLng,
              title: 'Do‘kon lokatsiyasi',
            },
          ];

    effectiveMarkers.forEach((item) => {
      if (typeof item.lat !== 'number' || typeof item.lng !== 'number') return;
      if (isNaN(item.lat) || isNaN(item.lng)) return;

      const isSelected = selectedId === item.id;
      const label = item.priceText || item.storeName || item.title;
      const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
      })[char] || char);
      const coordinateBadge = item.coordinateSource
        ? `<span style="display:block;margin-top:3px;padding:2px 5px;border-radius:4px;background:#F5F6F8;color:#475569;font-size:9px;font-weight:600">${escapeHtml(coordinateSourceLabel(item.coordinateSource))}</span>`
        : '';
      const safeLabel = escapeHtml(label);

      // macOS Light map pin with a truthful location-accuracy badge.
      const markerHtml = `
        <div style="display: inline-flex; align-items: center; justify-content: center; transform: translate(-50%, -100%); cursor: pointer; user-select: none;">
          <div style="
            display: inline-flex;
            align-items: center;
            gap: 4px;
            font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'SF Pro Display', ui-sans-serif, system-ui;
            font-size: 11px;
            font-weight: 700;
            padding: 4px 9px;
            border-radius: 6px;
            white-space: nowrap;
            letter-spacing: -0.01em;
            background-color: ${isSelected ? '#0A1F44' : '#182230'};
            color: #FFFFFF;
            border: 1.5px solid ${isSelected ? '#FFFFFF' : '#3A3A3C'};
            box-shadow: ${
              isSelected
                ? '0 4px 12px rgba(10, 31, 68, 0.45)'
                : '0 2px 8px rgba(0, 0, 0, 0.25)'
            };
            transition: background-color 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
          ">
            <span>${safeLabel}</span>
            ${coordinateBadge}
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'macos-capsule-marker',
        html: markerHtml,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const leafletMarker = L.marker([item.lat, item.lng], { icon: customIcon });

      if (item.coordinateSource) {
        leafletMarker.bindPopup(`<strong>${safeLabel}</strong><br><span>${escapeHtml(coordinateSourceLabel(item.coordinateSource))}</span>`);
      }
      if (onSelectMarker) {
        leafletMarker.on('click', () => {
          onSelectMarker(item);
        });
      }

      markerGroupRef.current?.addLayer(leafletMarker);
    });

    // If multiple markers and not readOnly, fit bounds
    if (effectiveMarkers.length > 1 && !readOnly && mapInstanceRef.current) {
      const bounds = L.latLngBounds(effectiveMarkers.map((m) => [m.lat, m.lng]));
      mapInstanceRef.current.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    }
  }, [markers, selectedId, readOnly, onSelectMarker, centerLat, centerLng]);

  return (
    <div
      ref={mapContainerRef}
      style={{
        height: typeof height === 'number' ? `${height}px` : height,
        width: '100%',
      }}
      className={`relative z-0 overflow-hidden bg-[#F5F6F8] ${className}`}
    />
  );
}
