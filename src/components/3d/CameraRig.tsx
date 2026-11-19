'use client';

import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei/core/OrbitControls';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

interface CameraRigProps {
  autoRotate: boolean;
  resetKey: number;
  zoom: { key: number; direction: 'in' | 'out' };
  onInteraction: () => void;
}

export function CameraRig({ autoRotate, resetKey, zoom, onInteraction }: CameraRigProps) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera, size, invalidate } = useThree();
  const aspect = size.width / Math.max(1, size.height);

  useEffect(() => {
    const distanceScale = Math.max(1, 1.1 / aspect);
    // Clear residual orbit momentum before restoring an exact camera position.
    if (controls.current) { controls.current.enableDamping = false; controls.current.update(); }
    camera.position.set(3.3 * distanceScale, 1.6 * distanceScale, -4.1 * distanceScale);
    controls.current?.target.set(0, 0.65, 0);
    controls.current?.update();
    if (controls.current) controls.current.enableDamping = true;
    invalidate();
  }, [camera, aspect, resetKey, invalidate]);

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
