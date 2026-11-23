'use client';

import { Component, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei/core/ContactShadows';
import { Environment } from '@react-three/drei/core/Environment';
import { Lightformer } from '@react-three/drei/core/Lightformer';
import { useGLTF } from '@react-three/drei/core/Gltf';
import { ACESFilmicToneMapping, SRGBColorSpace } from 'three';
import { LoaderCircle, MapPin, Pause, Play, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { CarAssembly } from './CarAssembly';
import { CameraRig } from './CameraRig';
import { VEHICLE_MODEL_URL } from '@/lib/vehicle-studio';
import type { PartZoneId } from '@/lib/part-zones';

interface SpatialConfiguratorProps {
  paintColor: string;
  focusZone: PartZoneId | null;
  onZoneFocus: (zone: PartZoneId) => void;
  onFocusReset: () => void;
}

class SceneErrorBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { console.error('[VehicleStudio] Render failed:', error); this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function ContextLifecycle({ onLost }: { onLost: () => void }) {
  const canvas = useThree(state => state.gl.domElement);
  useEffect(() => {
    const lost = (event: Event) => { event.preventDefault(); onLost(); };
    canvas.addEventListener('webglcontextlost', lost);
    return () => canvas.removeEventListener('webglcontextlost', lost);
  }, [canvas, onLost]);
  return null;
}

function StudioLighting({ mobile }: { mobile: boolean }) {
  return <>
    <color attach="background" args={['#080f1d']} />
    <fog attach="fog" args={['#080f1d', 8, 20]} />
    <ambientLight intensity={0.35} />
    <hemisphereLight intensity={0.7} color="#d8e6ff" groundColor="#131c2a" />
    <directionalLight position={[3, 6, -4]} color="#fff5e9" intensity={1.8} />
    <directionalLight position={[-4, 2, 3]} color="#6da7ff" intensity={1.6} />
    <Environment resolution={mobile ? 128 : 256} frames={1}>
      <Lightformer form="rect" intensity={4} position={[0, 5, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[5, 3, 1]} color="#f2f6ff" />
      <Lightformer form="rect" intensity={3} position={[4, 2, -1]} rotation={[0, -Math.PI / 2, 0]} scale={[5, 1.6, 1]} color="#e4eeff" />
      <Lightformer form="rect" intensity={2.5} position={[-4, 2, 0]} rotation={[0, Math.PI / 2, 0]} scale={[5, 1, 1]} color="#8ebaff" />
      <Lightformer form="rect" intensity={3} position={[0, 2, 5]} rotation={[0, Math.PI, 0]} scale={[4, 2, 1]} color="#d7e6ff" />
    </Environment>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.018, 0]}>
      <planeGeometry args={[200, 200]} /><meshBasicMaterial color="#152135" />
    </mesh>
    <ContactShadows position={[0, 0.005, 0]} opacity={0.72} scale={9} blur={2.5} far={3}
      resolution={mobile ? 256 : 512} frames={1} color="#00040a" />
  </>;
}

function LoadingView() {
  return <div role="status" className="absolute inset-0 z-20 grid place-items-center bg-[#080f1d]">
    <div className="flex flex-col items-center gap-4 text-center">
      <LoaderCircle size={32} className="animate-spin text-blue-400 motion-reduce:animate-none" aria-hidden="true" />
      <p className="text-sm font-semibold text-slate-200">3D avtomobil yuklanmoqda…</p>
      <p className="max-w-xs px-4 text-xs leading-5 text-slate-400">Birinchi ochishda model yuklanadi. Keyingi safar brauzer keshidan foydalaniladi.</p>
    </div>
  </div>;
}

export function SpatialConfigurator({ paintColor, focusZone, onZoneFocus, onFocusReset }: SpatialConfiguratorProps) {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [webglAvailable, setWebglAvailable] = useState(false);
  const [failure, setFailure] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [mobile, setMobile] = useState(true);
  const [visible, setVisible] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [showHotspots, setShowHotspots] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [zoom, setZoom] = useState<{ key: number; direction: 'in' | 'out' }>({ key: 0, direction: 'in' });
  const active = visible && pageVisible;
  const modelReady = useCallback(() => setReady(true), []);
  const modelFailed = useCallback(() => setFailure('3D modelni yuklab bo‘lmadi. Internet aloqasini tekshirib, qayta urinib ko‘ring.'), []);
  const contextLost = useCallback(() => setFailure('Qurilma 3D ko‘rinishni to‘xtatdi. Uni qayta ochishingiz yoki toifalardan foydalanishingiz mumkin.'), []);
  const stopRotation = useCallback(() => setAutoRotate(false), []);

  useEffect(() => {
    try {
      const probe = document.createElement('canvas');
      const context = probe.getContext('webgl2');
      if (!context) throw new Error('WebGL2 unavailable');
      context.getExtension('WEBGL_lose_context')?.loseContext();
      setWebglAvailable(true);
    } catch {
      setWebglAvailable(false);
      setFailure('Qurilmangizda WebGL 3D ko‘rinishi mavjud emas. Ehtiyot qismlarni pastdagi toifalar orqali topishingiz mumkin.');
    }
  }, [attempt]);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const resize = () => setMobile(media.matches);
    const visibility = () => setPageVisible(document.visibilityState === 'visible');
    resize(); visibility();
    media.addEventListener('change', resize);
    document.addEventListener('visibilitychange', visibility);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.05 });
    if (container.current) observer.observe(container.current);
    return () => { media.removeEventListener('change', resize); document.removeEventListener('visibilitychange', visibility); observer.disconnect(); };
  }, []);

  useEffect(() => {
    if (ready || failure) return;
    const timer = window.setTimeout(() => setFailure('Modelni yuklash kutilganidan uzoq davom etdi. Qayta urinib ko‘ring yoki pastdagi toifani tanlang.'), 45000);
    return () => window.clearTimeout(timer);
  }, [ready, failure, attempt]);

  const retry = () => {
    useGLTF.clear(VEHICLE_MODEL_URL);
    setFailure(''); setReady(false); setAutoRotate(false); setAttempt(value => value + 1);
  };
  const controlClass = 'inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded border border-slate-600/70 bg-slate-900/90 px-2.5 text-xs font-semibold text-slate-200 hover:border-blue-400 hover:text-white focus-visible:outline-blue-300 disabled:cursor-not-allowed disabled:opacity-40';

  return <div ref={container} className="relative isolate overflow-hidden rounded-md border border-slate-700/70 bg-[#080f1d]" data-model-state={failure ? 'error' : ready ? 'ready' : 'loading'}>
    <div className="relative h-[420px] min-[420px]:h-[480px] sm:h-[540px] lg:h-[600px]" aria-label="Ferrari 458 Italia interaktiv 3D ko‘rinishi">
      {webglAvailable && !failure && <SceneErrorBoundary key={attempt} onError={modelFailed}>
        <Canvas key={attempt} frameloop={active ? autoRotate ? 'always' : 'demand' : 'never'} dpr={mobile ? 1 : [1, 1.5]}
          camera={{ position: [3.3, 1.6, -4.1], fov: 36, near: 0.1, far: 80 }}
          gl={{ antialias: true, powerPreference: 'low-power', alpha: true, toneMapping: ACESFilmicToneMapping, outputColorSpace: SRGBColorSpace }}
          fallback={<p>Qurilmangiz 3D ko‘rinishni qo‘llab-quvvatlamaydi.</p>}
          onCreated={({ gl }) => { gl.toneMappingExposure = 1.05; }}>
          <ContextLifecycle onLost={contextLost} />
          <Suspense fallback={null}>
            <CarAssembly paintColor={paintColor} showHotspots={showHotspots} onZoneFocus={onZoneFocus} onReady={modelReady} />
            <StudioLighting mobile={mobile} />
          </Suspense>
          <CameraRig autoRotate={autoRotate && active && ready} resetKey={resetKey} focusZone={focusZone} zoom={zoom} onInteraction={stopRotation} />
        </Canvas>
      </SceneErrorBoundary>}
      {!ready && !failure && <LoadingView />}
      {failure && <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-5 text-center">
        <div className="relative h-40 w-full max-w-sm overflow-hidden rounded-md sm:h-56">
          <Image src="/images/car-3d/ferrari-studio.png" alt="Ferrari 458 Italia modelining statik ko‘rinishi" fill sizes="384px" className="object-contain" />
        </div>
        <p role="alert" className="max-w-md text-sm leading-6 text-slate-200">{failure}</p>
        <p className="text-xs text-slate-400">Statik ko‘rinish. Ehtiyot qismlar katalogi pastdagi toifalarda ochiladi.</p>
        <button type="button" onClick={retry} className={`${controlClass} !border-blue-500 !bg-blue-600 !text-white hover:!bg-blue-500`}><RotateCcw size={15} />Qayta yuklash</button>
      </div>}
      {ready && !failure && <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4">
        <span className="rounded border border-white/10 bg-slate-950/70 px-2.5 py-1.5 font-mono text-[10px] tabular-nums tracking-wide text-blue-200">FERRARI 458 ITALIA</span>
        <span className="rounded border border-white/10 bg-slate-950/70 px-2 py-1.5 text-[10px] text-slate-300">360°</span>
      </div>}
    </div>
    <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 border-t border-slate-700/70 bg-[#0b1424] px-3 py-3 sm:px-4">
      <p id="studio-instructions" className="text-xs leading-5 text-slate-400">Aylantirish uchun suring · Ikki barmoq bilan yaqinlashtiring · Qismni bosing</p>
      <div role="group" aria-label="3D ko‘rinishni boshqarish" className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={!ready || !!failure} aria-label="Yaqinlashtirish" title="Yaqinlashtirish" className={controlClass} onClick={() => { stopRotation(); setZoom(value => ({ key: value.key + 1, direction: 'in' })); }}><ZoomIn size={17} /></button>
        <button type="button" disabled={!ready || !!failure} aria-label="Uzoqlashtirish" title="Uzoqlashtirish" className={controlClass} onClick={() => { stopRotation(); setZoom(value => ({ key: value.key + 1, direction: 'out' })); }}><ZoomOut size={17} /></button>
        <button type="button" disabled={!ready || !!failure} aria-label="Ko‘rinishni tiklash" title="Ko‘rinishni tiklash" className={controlClass} onClick={() => { stopRotation(); onFocusReset(); setResetKey(value => value + 1); }}><RotateCcw size={16} /></button>
        <button type="button" disabled={!ready || !!failure} aria-pressed={autoRotate} className={controlClass} onClick={() => setAutoRotate(value => !value)}>{autoRotate ? <Pause size={15} /> : <Play size={15} />}360°</button>
        <button type="button" disabled={!ready || !!failure} aria-pressed={showHotspots} className={controlClass} onClick={() => setShowHotspots(value => !value)}><MapPin size={15} />Belgilar</button>
      </div>
    </div>
  </div>;
}
