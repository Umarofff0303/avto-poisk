'use client';

import { Html } from '@react-three/drei';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { SelectedCar } from '@/components/search/CarSelector';
import type { PartZoneId } from '@/lib/part-zones';

interface CarAssemblyProps {
  selectedCar: SelectedCar | null;
  activeZone: PartZoneId;
  zonePulseKey: number;
  showcaseKey: number;
  paintColor: string;
  onZoneSelect: (zone: PartZoneId) => void;
}

interface VehicleProfile {
  style: 'sedan' | 'crossover' | 'hatchback';
  width: number;
  length: number;
  bodyHeight: number;
  roofHeight: number;
  roofLength: number;
  wheelRadius: number;
  wheelZ: number;
}

const PROFILE_BY_STYLE: Record<VehicleProfile['style'], VehicleProfile> = {
  sedan: {
    style: 'sedan', width: 1.82, length: 3.8, bodyHeight: 0.48,
    roofHeight: 1.58, roofLength: 1.55, wheelRadius: 0.41, wheelZ: 1.2,
  },
  crossover: {
    style: 'crossover', width: 1.91, length: 4.06, bodyHeight: 0.54,
    roofHeight: 1.84, roofLength: 1.72, wheelRadius: 0.45, wheelZ: 1.28,
  },
  hatchback: {
    style: 'hatchback', width: 1.72, length: 3.48, bodyHeight: 0.45,
    roofHeight: 1.58, roofLength: 1.48, wheelRadius: 0.39, wheelZ: 1.07,
  },
};

function getVehicleProfile(vehicleName: string): VehicleProfile {
  const model = vehicleName.toLowerCase();
  if (/(tracker|song plus|tucson|sportage|crossover|suv)/.test(model)) return PROFILE_BY_STYLE.crossover;
  if (/(spark|matiz|hatchback)/.test(model)) return PROFILE_BY_STYLE.hatchback;
  return PROFILE_BY_STYLE.sedan;
}

type CarMaterials = {
  body: THREE.MeshPhysicalMaterial;
  trim: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  rubber: THREE.MeshStandardMaterial;
  tread: THREE.MeshStandardMaterial;
  alloy: THREE.MeshPhysicalMaterial;
  rotor: THREE.MeshStandardMaterial;
  caliper: THREE.MeshStandardMaterial;
  engine: THREE.MeshStandardMaterial;
  engineAccent: THREE.MeshStandardMaterial;
  headlight: THREE.MeshPhysicalMaterial;
  tailLight: THREE.MeshStandardMaterial;
  grille: THREE.MeshStandardMaterial;
  mount: THREE.MeshStandardMaterial;
};

type CarGeometries = {
  body: RoundedBoxGeometry;
  roof: RoundedBoxGeometry;
  hood: RoundedBoxGeometry;
  bumper: RoundedBoxGeometry;
  trunk: RoundedBoxGeometry;
  tire: THREE.TorusGeometry;
  wheelCylinder: THREE.CylinderGeometry;
  rotor: THREE.CylinderGeometry;
  spoke: THREE.BoxGeometry;
  tread: THREE.BoxGeometry;
  glass: THREE.PlaneGeometry;
  sideGlass: RoundedBoxGeometry;
  engine: RoundedBoxGeometry;
  smallBlock: THREE.BoxGeometry;
  light: RoundedBoxGeometry;
  grille: THREE.BoxGeometry;
  caliper: RoundedBoxGeometry;
  mount: THREE.CylinderGeometry;
};

function createMaterials(paintColor: string): CarMaterials {
  return {
    body: new THREE.MeshPhysicalMaterial({
      color: paintColor,
      metalness: 0.68,
      roughness: 0.24,
      clearcoat: 0.96,
      clearcoatRoughness: 0.14,
    }),
    trim: new THREE.MeshStandardMaterial({ color: '#11161c', metalness: 0.42, roughness: 0.4 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#243546',
      metalness: 0.22,
      roughness: 0.12,
      clearcoat: 0.8,
      transparent: true,
      opacity: 0.74,
      side: THREE.DoubleSide,
    }),
    rubber: new THREE.MeshStandardMaterial({ color: '#101317', roughness: 0.92, metalness: 0.02, transparent: true }),
    tread: new THREE.MeshStandardMaterial({ color: '#20252b', roughness: 0.95, metalness: 0.01, transparent: true }),
    alloy: new THREE.MeshPhysicalMaterial({ color: '#aeb9c5', metalness: 0.9, roughness: 0.24, clearcoat: 0.45, transparent: true, emissive: '#000000', emissiveIntensity: 0 }),
    rotor: new THREE.MeshStandardMaterial({ color: '#71808f', metalness: 0.84, roughness: 0.42 }),
    caliper: new THREE.MeshStandardMaterial({ color: '#ea580c', metalness: 0.35, roughness: 0.32, emissive: '#7c2d12', emissiveIntensity: 0.22 }),
    engine: new THREE.MeshStandardMaterial({ color: '#343d45', metalness: 0.72, roughness: 0.38 }),
    engineAccent: new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.52, roughness: 0.28 }),
    headlight: new THREE.MeshPhysicalMaterial({ color: '#d8e8f4', metalness: 0.28, roughness: 0.1, clearcoat: 1, emissive: '#9bc7e8', emissiveIntensity: 0.45 }),
    tailLight: new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.24, emissive: '#b4232b', emissiveIntensity: 0.72 }),
    grille: new THREE.MeshStandardMaterial({ color: '#070a0e', metalness: 0.62, roughness: 0.35 }),
    mount: new THREE.MeshStandardMaterial({ color: '#4b5563', metalness: 0.7, roughness: 0.42 }),
  };
}

function createGeometries(profile: VehicleProfile): CarGeometries {
  const wheelFaceRadius = profile.wheelRadius * 0.66;
  return {
    body: new RoundedBoxGeometry(profile.width, profile.bodyHeight, profile.length, 4, 0.16),
    roof: new RoundedBoxGeometry(profile.width * 0.77, 0.48, profile.roofLength, 4, 0.16),
    hood: new RoundedBoxGeometry(profile.width * 0.91, 0.095, profile.length * 0.27, 3, 0.055),
    bumper: new RoundedBoxGeometry(profile.width * 1.025, 0.22, 0.25, 3, 0.06),
    trunk: new RoundedBoxGeometry(profile.width * 0.9, 0.12, profile.length * 0.2, 3, 0.05),
    tire: new THREE.TorusGeometry(profile.wheelRadius * 0.76, profile.wheelRadius * 0.24, 14, 36),
    wheelCylinder: new THREE.CylinderGeometry(wheelFaceRadius, wheelFaceRadius, 0.3, 32, 1),
    rotor: new THREE.CylinderGeometry(profile.wheelRadius * 0.47, profile.wheelRadius * 0.47, 0.045, 32),
    spoke: new THREE.BoxGeometry(0.045, profile.wheelRadius * 0.57, 0.042),
    tread: new THREE.BoxGeometry(0.29, 0.065, 0.052),
    glass: new THREE.PlaneGeometry(profile.width * 0.68, 0.47),
    sideGlass: new RoundedBoxGeometry(0.035, 0.32, profile.roofLength * 0.7, 2, 0.02),
    engine: new RoundedBoxGeometry(0.72, 0.46, 0.72, 3, 0.065),
    smallBlock: new THREE.BoxGeometry(0.12, 0.24, 0.17),
    light: new RoundedBoxGeometry(0.4, 0.16, 0.08, 3, 0.045),
    grille: new THREE.BoxGeometry(profile.width * 0.49, 0.15, 0.055),
    caliper: new RoundedBoxGeometry(0.11, 0.3, 0.17, 2, 0.035),
    mount: new THREE.CylinderGeometry(0.035, 0.035, 0.32, 8),
  };
}

const ZONE_PINS: Array<{ zone: PartZoneId; label: string; position: [number, number, number] }> = [
  { zone: 'engine', label: 'ENGINE / MOTOR', position: [0, 1.92, 0.62] },
  { zone: 'wheels', label: 'WHEELS / TIRES', position: [1.05, 0.96, 1.18] },
  { zone: 'brakes', label: 'BRAKE SYSTEM', position: [1.22, 0.52, 1.14] },
  { zone: 'body', label: 'BODY / BUMPER', position: [0, 0.98, 2.05] },
  { zone: 'electrics', label: 'LIGHTING', position: [-0.52, 1.17, 1.68] },
];

export function CarAssembly({
  selectedCar,
  activeZone,
  zonePulseKey,
  showcaseKey,
  paintColor,
  onZoneSelect,
}: CarAssemblyProps) {
  const vehicleName = `${selectedCar?.brandName || ''} ${selectedCar?.modelName || ''}`;
  const profile = useMemo(() => getVehicleProfile(vehicleName), [vehicleName]);
  const materials = useMemo(() => createMaterials(paintColor), [paintColor]);
  const geometries = useMemo(() => createGeometries(profile), [profile]);
  const vehicleRef = useRef<THREE.Group>(null);
  const hoodRef = useRef<THREE.Group>(null);
  const bumperFrontRef = useRef<THREE.Group>(null);
  const frontNearWheelRef = useRef<THREE.Group>(null);
  const pulseElapsed = useRef(2);
  const suspensionElapsed = useRef(2);
  const rotationTarget = useRef(0);
  const [hoveredZone, setHoveredZone] = useState<PartZoneId | null>(null);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((geometry) => geometry.dispose());
    };
  }, [geometries]);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((material) => material.dispose());
    };
  }, [materials]);

  useEffect(() => {
    if (zonePulseKey > 0) pulseElapsed.current = 0;
  }, [zonePulseKey]);

  useEffect(() => {
    if (!showcaseKey || !vehicleRef.current) return;
    rotationTarget.current = vehicleRef.current.rotation.y + Math.PI * 2;
    suspensionElapsed.current = 0;
  }, [showcaseKey]);

  useEffect(() => () => {
    if (typeof document !== 'undefined') document.body.style.cursor = '';
  }, []);

  useFrame((state, delta) => {
    if (hoodRef.current) {
      hoodRef.current.rotation.x = THREE.MathUtils.damp(
        hoodRef.current.rotation.x,
        activeZone === 'engine' ? -Math.PI * (35 / 180) : 0,
        5.2,
        delta,
      );
    }

    if (bumperFrontRef.current) {
      bumperFrontRef.current.position.z = THREE.MathUtils.damp(
        bumperFrontRef.current.position.z,
        activeZone === 'body' ? 0.45 : 0,
        4.8,
        delta,
      );
    }

    if (frontNearWheelRef.current) {
      pulseElapsed.current += delta;
      const pulseProgress = Math.min(pulseElapsed.current / 1.12, 1);
      const pulseOffset = pulseProgress < 1 ? Math.sin(pulseProgress * Math.PI) * 0.22 : 0;
      const brakeExposure = activeZone === 'brakes' ? 0.13 : 0;
      frontNearWheelRef.current.position.x = THREE.MathUtils.damp(
        frontNearWheelRef.current.position.x,
        profile.width * 0.535 + brakeExposure + pulseOffset,
        7.5,
        delta,
      );
    }

    const wheelOpacity = activeZone === 'brakes' ? 0.25 : 1;
    materials.rubber.opacity = THREE.MathUtils.damp(materials.rubber.opacity, wheelOpacity, 5, delta);
    materials.tread.opacity = THREE.MathUtils.damp(materials.tread.opacity, wheelOpacity, 5, delta);
    materials.alloy.opacity = THREE.MathUtils.damp(materials.alloy.opacity, wheelOpacity, 5, delta);
    const wheelPulse = activeZone === 'wheels' && pulseElapsed.current < 1.12
      ? Math.exp(-pulseElapsed.current * 2.2) * 0.48
      : 0;
    materials.alloy.emissive.set(wheelPulse > 0 ? '#ea580c' : '#000000');
    materials.alloy.emissiveIntensity = THREE.MathUtils.damp(materials.alloy.emissiveIntensity, wheelPulse, 8, delta);
    materials.rotor.emissive.set(activeZone === 'brakes' ? '#7c2d12' : '#000000');
    materials.rotor.emissiveIntensity = THREE.MathUtils.damp(
      materials.rotor.emissiveIntensity,
      activeZone === 'brakes' ? 0.75 : 0,
      4.5,
      delta,
    );
    materials.headlight.emissiveIntensity = THREE.MathUtils.damp(
      materials.headlight.emissiveIntensity,
      activeZone === 'electrics' || hoveredZone === 'electrics' ? 2.4 : 0.45,
      4.5,
      delta,
    );

    if (vehicleRef.current) {
      vehicleRef.current.rotation.y = THREE.MathUtils.damp(
        vehicleRef.current.rotation.y,
        rotationTarget.current,
        showcaseKey ? 2.4 : 0.5,
        delta,
      );
      suspensionElapsed.current += delta;
      const settle = suspensionElapsed.current < 1.1
        ? Math.sin(suspensionElapsed.current * 17) * Math.exp(-suspensionElapsed.current * 3) * 0.055
        : 0;
      vehicleRef.current.position.y = settle;
    }
  });

  const interactionProps = (zone: PartZoneId) => ({
    onPointerOver: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      setHoveredZone(zone);
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      setHoveredZone((current) => current === zone ? null : current);
      document.body.style.cursor = '';
    },
    onClick: (event: ThreeEvent<MouseEvent>) => {
      event.stopPropagation();
      onZoneSelect(zone);
    },
  });

  const wheelLocations = [
    { side: 1, z: profile.wheelZ, frontNear: true, key: 'front-right' },
    { side: -1, z: profile.wheelZ, frontNear: false, key: 'front-left' },
    { side: 1, z: -profile.wheelZ, frontNear: false, key: 'rear-right' },
    { side: -1, z: -profile.wheelZ, frontNear: false, key: 'rear-left' },
  ];

  return (
    <group ref={vehicleRef} name="vehicle-assembly" position={[0, 0, 0]}>
      <group name="body" {...interactionProps('body')}>
        <mesh
          geometry={geometries.body}
          material={materials.body}
          position={[0, 0.83, 0]}
          castShadow
          receiveShadow
        />
        <mesh geometry={geometries.roof} material={materials.body} position={[0, profile.roofHeight - 0.22, -0.12]} castShadow receiveShadow />
        <mesh geometry={geometries.trunk} material={materials.body} position={[0, 1.035, -profile.length * 0.34]} castShadow />

        <mesh geometry={geometries.glass} material={materials.glass} position={[0, profile.roofHeight - 0.46, 0.62]} rotation={[0.47, 0, 0]} />
        <mesh geometry={geometries.glass} material={materials.glass} position={[0, profile.roofHeight - 0.45, -0.78]} rotation={[-0.48, Math.PI, 0]} />
        {[-1, 1].map((side) => (
          <group key={`side-${side}`}>
            <mesh geometry={geometries.sideGlass} material={materials.glass} position={[side * profile.width * 0.385, profile.roofHeight - 0.42, -0.13]} />
            <mesh geometry={geometries.smallBlock} material={materials.trim} position={[side * profile.width * 0.51, 0.82, -0.03]} scale={[0.34, 0.16, 4.4]} />
            <mesh geometry={geometries.smallBlock} material={materials.alloy} position={[side * profile.width * 0.49, 1.14, -0.1]} scale={[0.48, 0.1, 0.08]} />
            <group position={[side * profile.width * 0.53, 1.32, 0.36]}>
              <mesh geometry={geometries.smallBlock} material={materials.trim} scale={[0.32, 0.13, 0.25]} castShadow />
              <mesh geometry={geometries.light} material={materials.glass} position={[side * 0.02, 0, 0.015]} scale={[0.22, 0.64, 0.65]} />
            </group>
          </group>
        ))}

        <mesh geometry={geometries.grille} material={materials.trim} position={[0, 0.51, 0]} scale={[1, 0.2, 0.35]} />
      </group>

      <group name="engine" visible={activeZone === 'engine'} {...interactionProps('engine')}>
        <pointLight position={[0, 1.48, 0.88]} color="#ea580c" intensity={1.15} distance={2.5} decay={2} />
        <mesh geometry={geometries.engine} material={materials.engine} position={[0, 0.98, 0.83]} castShadow />
        <mesh geometry={geometries.smallBlock} material={materials.engineAccent} position={[0, 1.24, 0.88]} scale={[2.8, 0.2, 1.9]} />
        <mesh geometry={geometries.smallBlock} material={materials.trim} position={[-0.53, 0.9, 1.13]} scale={[1.2, 1.45, 1.05]} />
        <mesh geometry={geometries.smallBlock} material={materials.engineAccent} position={[-0.53, 1.08, 1.13]} scale={[0.78, 0.12, 0.72]} />
        <mesh geometry={geometries.smallBlock} material={materials.engine} position={[0.48, 1.12, 0.77]} scale={[1.75, 0.32, 0.72]} />
        <mesh geometry={geometries.smallBlock} material={materials.trim} position={[0.51, 1.23, 0.77]} scale={[1.45, 0.18, 0.65]} />
      </group>

      <group name="hood" ref={hoodRef} position={[0, 1.055, 0.37]} {...interactionProps('engine')}>
        <mesh geometry={geometries.hood} material={materials.body} position={[0, 0, 0.48]} castShadow receiveShadow />
        <mesh geometry={geometries.smallBlock} material={materials.trim} position={[0, -0.05, 0.48]} scale={[0.66, 0.035, 2.5]} />
      </group>

      <group name="brakes" {...interactionProps('brakes')}>
        {wheelLocations.map(({ side, z, key }) => (
          <group key={`brake-${key}`} position={[side * (profile.width * 0.535 - 0.015), 0.54, z]}>
            <mesh geometry={geometries.rotor} material={materials.rotor} rotation={[0, 0, Math.PI / 2]} castShadow />
            <mesh geometry={geometries.caliper} material={materials.caliper} position={[side * 0.05, 0.12, 0.17]} castShadow />
          </group>
        ))}
      </group>

      <group name="wheels">
        {wheelLocations.map(({ side, z, frontNear, key }) => (
          <group
            key={key}
            ref={frontNear ? frontNearWheelRef : undefined}
            name={`wheel_${key}`}
            position={[side * profile.width * 0.535, 0.54, z]}
            {...interactionProps('wheels')}
          >
            <mesh geometry={geometries.tire} material={materials.rubber} rotation={[0, Math.PI / 2, 0]} castShadow receiveShadow />
            <group>
              {Array.from({ length: 22 }, (_, index) => {
                const angle = (index / 22) * Math.PI * 2;
                const radius = profile.wheelRadius * 0.95;
                return (
                  <mesh
                    key={`tread-${index}`}
                    geometry={geometries.tread}
                    material={materials.tread}
                    position={[0, Math.sin(angle) * radius, Math.cos(angle) * radius]}
                    rotation={[angle, 0, 0]}
                  />
                );
              })}
            </group>
            <mesh geometry={geometries.wheelCylinder} material={materials.trim} rotation={[0, 0, Math.PI / 2]} />
            <mesh geometry={geometries.wheelCylinder} material={materials.alloy} rotation={[0, 0, Math.PI / 2]} scale={[0.7, 1.02, 0.7]} />
            {Array.from({ length: activeZone === 'wheels' ? 14 : 10 }, (_, index) => {
              const spokeCount = activeZone === 'wheels' ? 14 : 10;
              const angle = (index / spokeCount) * Math.PI * 2;
              const spokeRadius = profile.wheelRadius * 0.31;
              return (
                <group key={`spoke-${index}`}>
                  {[-1, 1].map((face) => (
                    <mesh
                      key={`spoke-face-${face}`}
                      geometry={geometries.spoke}
                      material={materials.alloy}
                      position={[face * 0.13, Math.sin(angle) * spokeRadius, Math.cos(angle) * spokeRadius]}
                      rotation={[angle, 0, 0]}
                    />
                  ))}
                </group>
              );
            })}
            <mesh geometry={geometries.wheelCylinder} material={materials.alloy} rotation={[0, 0, Math.PI / 2]} scale={[0.18, 1.08, 0.18]} />
          </group>
        ))}
      </group>

      <group name="bumper_front" ref={bumperFrontRef} position={[0, 0.58, profile.length * 0.48]} {...interactionProps('body')}>
        <mesh geometry={geometries.bumper} material={materials.body} castShadow receiveShadow />
        <mesh geometry={geometries.grille} material={materials.grille} position={[0, 0.08, 0.13]} />
        {[-1, 1].map((side) => (
          <mesh key={`front-intake-${side}`} geometry={geometries.smallBlock} material={materials.grille} position={[side * profile.width * 0.35, -0.035, 0.13]} scale={[1.25, 0.38, 0.16]} />
        ))}
      </group>

      <group name="bumper_mounts" position={[0, 0.59, profile.length * 0.43]}>
        {[-1, 1].map((side) => (
          <mesh key={`mount-${side}`} geometry={geometries.mount} material={materials.mount} position={[side * profile.width * 0.32, 0, 0.17]} rotation={[Math.PI / 2, 0, 0]} castShadow />
        ))}
      </group>

      <group name="bumper_rear" position={[0, 0.58, -profile.length * 0.48]} {...interactionProps('body')}>
        <mesh geometry={geometries.bumper} material={materials.body} castShadow receiveShadow />
        <mesh geometry={geometries.grille} material={materials.trim} position={[0, -0.015, -0.12]} scale={[0.8, 0.55, 0.5]} />
      </group>

      <group name="lights">
        {[-1, 1].map((side) => (
          <group key={`front-light-${side}`} {...interactionProps('electrics')}>
            <mesh geometry={geometries.light} material={materials.trim} position={[side * profile.width * 0.31, 0.98, profile.length * 0.44]} scale={[1.18, 1.08, 1.4]} />
            <mesh geometry={geometries.light} material={materials.headlight} position={[side * profile.width * 0.31, 0.99, profile.length * 0.445]} scale={[0.82, 0.64, 0.8]} />
            <mesh geometry={geometries.smallBlock} material={materials.headlight} position={[side * profile.width * 0.31, 1.035, profile.length * 0.455]} scale={[0.78, 0.11, 0.09]} />
            <mesh geometry={geometries.smallBlock} material={materials.headlight} position={[side * profile.width * 0.31, 0.955, profile.length * 0.455]} scale={[0.56, 0.07, 0.09]} />
            <pointLight position={[side * profile.width * 0.31, 0.99, profile.length * 0.48]} color="#b9dcf5" intensity={activeZone === 'electrics' || hoveredZone === 'electrics' ? 1.35 : 0.24} distance={2.1} decay={2} />
            <mesh geometry={geometries.light} material={materials.tailLight} position={[side * profile.width * 0.31, 0.94, -profile.length * 0.445]} scale={[0.92, 0.8, 0.9]} />
          </group>
        ))}
      </group>

      <group name="vehicle-hotspots">
        {ZONE_PINS.map(({ zone, label, position }) => (
          <Html key={zone} position={position} center distanceFactor={8} zIndexRange={[40, 10]}>
            <button
              type="button"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                onZoneSelect(zone);
              }}
              className={`whitespace-nowrap border px-2 py-1 font-mono text-[9px] tracking-[0.08em] transition-colors ${
                activeZone === zone
                  ? 'border-[#EA580C] bg-[#EA580C] text-white'
                  : 'border-white/20 bg-[#080a0f]/90 text-slate-200 hover:border-white/50'
              }`}
            >
              {label}
            </button>
          </Html>
        ))}
      </group>
    </group>
  );
}
