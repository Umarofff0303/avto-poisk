'use client';

import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei/core/OrbitControls';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import type { PartZoneId } from '@/lib/part-zones';

interface CameraRigProps {
  autoRotate: boolean;
  resetKey: number;
  focusZone: PartZoneId | null;
  zoom: { key: number; direction: 'in' | 'out' };
  onInteraction: () => void;
}

const FOCUS_VIEWS: Partial<Record<PartZoneId, { target: [number, number, number]; offset: [number, number, number] }>> = {
  all: { target: [0, 0.65, 0], offset: [3.3, 0.95, -4.1] },
  engine: { target: [0, 0.78, 0.65], offset: [2.2, 0.75, -2.65] },
  oil_filters: { target: [0, 0.78, 0.65], offset: [2.2, 0.75, -2.65] },
  chassis: { target: [-0.95, 0.4, 0.3], offset: [-1.05, 0.45, -2.75] },
  brakes: { target: [1.02, 0.38, -1.15], offset: [1.25, 0.4, -2.55] },
  wheels: { target: [1.02, 0.38, -1.15], offset: [1.25, 0.4, -2.55] },
  electrics: { target: [0.72, 0.78, -1.95], offset: [1.3, 0.45, -2.65] },
  body: { target: [0, 0.78, 0], offset: [3, 1.1, -4] },
};

export function CameraRig({ autoRotate, resetKey, focusZone, zoom, onInteraction }: CameraRigProps) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera, size, invalidate } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const destination = useRef<{ position: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  useEffect(() => {
    const distanceScale = Math.max(1, 1.1 / aspect);
    // Clear residual orbit momentum before restoring an exact camera position.
    destination.current = null;
    if (controls.current) { controls.current.enableDamping = false; controls.current.update(); }
    camera.position.set(3.3 * distanceScale, 1.6 * distanceScale, -4.1 * distanceScale);
    controls.current?.target.set(0, 0.65, 0);
    controls.current?.update();
    if (controls.current) controls.current.enableDamping = true;
    invalidate();
  }, [camera, aspect, resetKey, invalidate]);

  useEffect(() => {
    if (!focusZone || !controls.current) return;
    const view = FOCUS_VIEWS[focusZone];
    if (!view) return;
    onInteraction();
    destination.current = {
      target: new THREE.Vector3(...view.target),
      position: new THREE.Vector3(...view.target).add(new THREE.Vector3(...view.offset)),
    };
    invalidate();
  }, [focusZone, onInteraction, invalidate]);

  useFrame((_, delta) => {
    const next = destination.current;
    if (!next || !controls.current) return;
    const progress = 1 - Math.exp(-5 * delta);
    camera.position.lerp(next.position, progress);
    controls.current.target.lerp(next.target, progress);
    controls.current.update();
    if (camera.position.distanceToSquared(next.position) < 0.0004
      && controls.current.target.distanceToSquared(next.target) < 0.0004) {
      camera.position.copy(next.position);
      controls.current.target.copy(next.target);
      controls.current.update();
      destination.current = null;
    } else {
      invalidate();
    }
  });

  useEffect(() => {
    if (!zoom.key || !controls.current) return;
    const offset = camera.position.clone().sub(controls.current.target);
    const distance = Math.min(18, Math.max(3, offset.length() * (zoom.direction === 'in' ? 0.8 : 1.25)));
    camera.position.copy(controls.current.target).add(offset.normalize().multiplyScalar(distance));
    controls.current.update();
    invalidate();
  }, [camera, zoom, invalidate]);

  useEffect(() => {
    if (!autoRotate && controls.current) {
      controls.current.enableDamping = false;
      controls.current.update();
      controls.current.enableDamping = true;
    }
    invalidate();
  }, [autoRotate, invalidate]);

  return <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.08}
    enablePan={false} minDistance={3} maxDistance={18} minPolarAngle={0.15} maxPolarAngle={Math.PI / 2 - 0.025}
    autoRotate={autoRotate} autoRotateSpeed={0.65}
    rotateSpeed={0.65} zoomSpeed={0.7} onStart={onInteraction} />;
}
