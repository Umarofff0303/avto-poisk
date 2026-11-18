'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { PartZoneId } from '@/lib/part-zones';

interface CameraRigProps {
  activeZone: PartZoneId;
}

const CAMERA_PRESETS: Record<PartZoneId, { position: [number, number, number]; target: [number, number, number] }> = {
  all: { position: [4.4, 2.35, 6.5], target: [0, 0.8, 0] },
  chassis: { position: [3.2, 1.2, 2.8], target: [0.5, 0.55, 1.12] },
  oil_filters: { position: [3.3, 4.6, 4.7], target: [0, 0.96, 0.35] },
  engine: { position: [3.3, 4.6, 4.7], target: [0, 0.96, 0.35] },
  wheels: { position: [3.2, 1.2, 2.8], target: [0.5, 0.55, 1.12] },
  brakes: { position: [2.35, 1.05, 2.35], target: [0.5, 0.55, 1.12] },
  body: { position: [3.4, 1.65, 4.1], target: [0, 0.74, 1.45] },
  electrics: { position: [1.8, 1.48, 4.3], target: [0, 0.92, 1.46] },
};

export function CameraRig({ activeZone }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const preset = useMemo(() => {
    const value = CAMERA_PRESETS[activeZone];
    return {
      position: new THREE.Vector3(...value.position),
      target: new THREE.Vector3(...value.target),
    };
  }, [activeZone]);

  useFrame((_, delta) => {
    const amount = 1 - Math.exp(-3.4 * delta);
    camera.position.lerp(preset.position, amount);

    if (controlsRef.current) {
      controlsRef.current.target.lerp(preset.target, amount);
      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.075}
      enablePan={false}
      minDistance={2.8}
      maxDistance={10}
      minPolarAngle={0.42}
      maxPolarAngle={Math.PI * 0.49}
      autoRotate={activeZone === 'all'}
      autoRotateSpeed={0.34}
      target={preset.target}
    />
  );
}
