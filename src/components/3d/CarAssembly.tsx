'use client';

import { Html } from '@react-three/drei/web/Html';
import { useGLTF } from '@react-three/drei/core/Gltf';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { PartZoneId } from '@/lib/part-zones';
import { getVehiclePartZone, VEHICLE_HOTSPOTS, VEHICLE_MODEL_URL } from '@/lib/vehicle-studio';

interface CarAssemblyProps {
  paintColor: string;
  showHotspots: boolean;
  onZoneSelect: (zone: PartZoneId) => void;
  onReady: () => void;
}

export function CarAssembly({ paintColor, showHotspots, onZoneSelect, onReady }: CarAssemblyProps) {
  // Decoded ahead of time: no third-party decoder or worker at runtime.
  const { scene } = useGLTF(VEHICLE_MODEL_URL, false, false);
  const invalidate = useThree(state => state.invalidate);
  const { model, materials, paint } = useMemo(() => {
    const model = scene.clone(true);
    const materials = new Map<string, THREE.Material>();
    const paint = new THREE.MeshPhysicalMaterial({ color: '#245ba4', metalness: 0.72, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.2 });
    const glass = new THREE.MeshPhysicalMaterial({ color: '#a9c3d8', metalness: 0.08, roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.32, depthWrite: false });
    materials.set('paint', paint);
    materials.set('glass', glass);
    model.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      const name = object.name.toLowerCase();
      object.castShadow = name !== 'glass';
      object.receiveShadow = true;
      const adapt = (source: THREE.Material) => {
        if (name === 'body') return paint;
        if (name === 'glass') return glass;
        const key = `${source.uuid}:${name.replace(/_\d+$/, '')}`;
        if (materials.has(key)) return materials.get(key)!;
        const material = source.clone();
        if (material instanceof THREE.MeshStandardMaterial) {
          if (/^(rim|wheel|chrome|nuts|metal)/.test(name)) {
            material.color.set('#adb8c5'); material.metalness = 0.95; material.roughness = 0.24;
          } else if (name.startsWith('tire')) {
            material.color.set('#17191d'); material.metalness = 0; material.roughness = 0.92;
          } else if (name === 'lights' || name === 'leds') {
            material.color.set('#e4f2ff'); material.emissive.set('#b7d8ff'); material.emissiveIntensity = 1.4; material.roughness = 0.12;
          } else if (name === 'lights_red' || name === 'brakes') {
            material.color.set('#b51f2e'); material.emissive.set('#9f0c19'); material.emissiveIntensity = 0.7; material.roughness = 0.15;
          } else if (name.startsWith('brake')) {
            material.metalness = 0.8; material.roughness = 0.42;
          } else if (/trim|grills|carbon/.test(name)) {
            material.color.set('#252932'); material.metalness = 0.3; material.roughness = 0.5;
          } else if (/leather|interior|carpet/.test(name)) {
            material.color.set(name === 'interior_light' ? '#3c424b' : '#171c24'); material.metalness = 0; material.roughness = 0.85;
          }
          material.envMapIntensity = 1.15;
        }
        materials.set(key, material);
        return material;
      };
      object.material = Array.isArray(object.material) ? object.material.map(adapt) : adapt(object.material);
    });
    return { model, materials, paint };
  }, [scene]);

  useEffect(() => { paint.color.set(paintColor); invalidate(); }, [paint, paintColor, invalidate]);
  useEffect(() => { onReady(); invalidate(); }, [onReady, invalidate]);
  useEffect(() => () => { materials.forEach(material => material.dispose()); }, [materials]);

  function selectPart(event: ThreeEvent<MouseEvent>) {
    if (event.delta > 4) return;
    const names: string[] = [];
    let object: THREE.Object3D | null = event.object;
    while (object) { names.push(object.name); object = object.parent; }
    const zone = getVehiclePartZone(names, event.point);
    if (zone) { event.stopPropagation(); onZoneSelect(zone); }
  }

  return <group>
    <primitive object={model} dispose={null} onClick={selectPart} />
    {showHotspots && VEHICLE_HOTSPOTS.map(hotspot => <Html key={hotspot.zone} position={hotspot.position} center zIndexRange={[10, 0]}>
      <button type="button" onPointerDown={event => event.stopPropagation()} onClick={() => onZoneSelect(hotspot.zone)}
        aria-label={`${hotspot.label} katalogini ochish`}
        className="group flex min-h-10 items-center gap-2 whitespace-nowrap rounded-md border border-blue-300/50 bg-[#0b1629]/95 px-2.5 py-2 text-xs font-semibold text-white hover:border-blue-200 hover:bg-blue-900 focus-visible:outline-blue-300">
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-blue-400 ring-4 ring-blue-400/15" /><span>{hotspot.label}</span>
      </button>
    </Html>)}
  </group>;
}
