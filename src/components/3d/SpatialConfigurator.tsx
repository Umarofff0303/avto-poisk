'use client';

import React, { Component, ReactNode, Suspense, lazy, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Grid, Html, Lightformer } from '@react-three/drei';
import { ConfiguratorHUD } from '@/components/3d/ConfiguratorHUD';
import { CameraRig } from '@/components/3d/CameraRig';
import type { SelectedCar } from '@/components/search/CarSelector';
import type { PartZoneId } from '@/lib/part-zones';
import type { SearchSuggestion } from '@/lib/search-types';

const LazyCarAssembly = lazy(() =>
  import('@/components/3d/CarAssembly').then((module) => ({ default: module.CarAssembly })),
);

interface SpatialConfiguratorProps {
  selectedCar: SelectedCar | null;
  onCarSelect: (car: SelectedCar | null) => void;
  showcaseKey: number;
  searchQuery: string;
  onQueryChange: (value: string) => void;
  onSearchSubmit: React.FormEventHandler<HTMLFormElement>;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onImageSearch: React.ChangeEventHandler<HTMLInputElement>;
  isAnalyzingImage: boolean;
  imageAnalysisNote: string | null;
  suggestions: SearchSuggestion[];
  isAutocompleteOpen: boolean;
  onAutocompleteOpenChange: (isOpen: boolean) => void;
  onSuggestionSelect: (suggestion: SearchSuggestion) => void;
  activeZone: PartZoneId;
  zonePulseKey: number;
  onZoneSelect: (zone: PartZoneId) => void;
  activeListingsCount: number;
  paintColor: string;
  onPaintChange: (color: string) => void;
  onViewResults: () => void;
  onCreateRequest: () => void;
}

type SceneErrorBoundaryProps = {
  children: ReactNode;
  fallback: ReactNode;
};

type SceneErrorBoundaryState = {
  hasError: boolean;
};

class SceneErrorBoundary extends Component<SceneErrorBoundaryProps, SceneErrorBoundaryState> {
  state: SceneErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SceneErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('[SpatialConfigurator] WebGL scene failed; using the 2D catalog view.', error);
  }

  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function WireframeLoader() {
  return (
    <Html center fullscreen>
      <div className="flex flex-col items-center gap-3 text-center font-mono text-[9px] tracking-[0.18em] text-slate-500">
        <svg width="84" height="42" viewBox="0 0 84 42" fill="none" aria-hidden="true">
          <path d="M8 29 15 22 26 19 34 10 57 10 67 19 76 22 79 29 76 32H11L8 29Z" stroke="#7d8998" strokeWidth="1" />
          <path d="M31 19 37 12H54L63 19M10 28H78M20 32a5 5 0 1 0 10 0m26 0a5 5 0 1 0 10 0" stroke="#EA580C" strokeWidth="1" />
          <path d="m14 24 9-3m39 0 10 3" stroke="#394553" strokeWidth="1" />
        </svg>
        <span>LOADING SPATIAL ASSEMBLY</span>
      </div>
    </Html>
  );
}

function StudioScene({
  selectedCar,
  activeZone,
  zonePulseKey,
  showcaseKey,
  paintColor,
  onZoneSelect,
}: Pick<SpatialConfiguratorProps, 'selectedCar' | 'activeZone' | 'zonePulseKey' | 'showcaseKey' | 'paintColor' | 'onZoneSelect'>) {
  return (
    <>
      <color attach="background" args={['#07080B']} />
      <fog attach="fog" args={['#07080B', 10, 24]} />
      <ambientLight intensity={0.38} color="#cbd5e1" />
      <hemisphereLight intensity={0.46} color="#d6e5f2" groundColor="#11151b" />
      <directionalLight
        position={[4.5, 7, 5]}
        intensity={2.1}
        color="#e3eaf2"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.1}
        shadow-camera-far={16}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />
      <spotLight position={[-4, 4, 2]} intensity={42} angle={0.42} penumbra={0.8} distance={12} color="#b7c7d8" />
      <spotLight position={[3, 4, -4]} intensity={32} angle={0.52} penumbra={0.82} distance={12} color="#64748b" />

      <Environment resolution={128} background={false}>
        <Lightformer form="rect" intensity={3.2} position={[3.7, 4.5, 1]} scale={[4.2, 1.8, 1]} color="#e1e8f0" />
        <Lightformer form="rect" intensity={2.6} position={[-4.2, 2.8, 1.8]} rotation={[0, Math.PI / 4, 0]} scale={[3.5, 1.2, 1]} color="#9eabb9" />
        <Lightformer form="rect" intensity={2.1} position={[0, 4.2, -4.8]} rotation={[0, Math.PI, 0]} scale={[4.5, 1.4, 1]} color="#65788c" />
      </Environment>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.035, 0]} receiveShadow>
        <planeGeometry args={[180, 180]} />
        <meshStandardMaterial color="#090b0f" roughness={0.96} metalness={0.08} />
      </mesh>
      <Grid
        position={[0, -0.02, 0]}
        args={[28, 28]}
        cellSize={0.25}
        cellThickness={0.45}
        cellColor="#18212c"
        sectionSize={1}
        sectionThickness={0.72}
        sectionColor="#293544"
        fadeDistance={13}
        fadeStrength={1.25}
        infiniteGrid
      />
      <ContactShadows position={[0, 0.012, 0]} opacity={0.34} scale={10.5} blur={2.4} far={4.5} resolution={256} />

      <Suspense fallback={<WireframeLoader />}>
        <LazyCarAssembly
          selectedCar={selectedCar}
          activeZone={activeZone}
          zonePulseKey={zonePulseKey}
          showcaseKey={showcaseKey}
          paintColor={paintColor}
          onZoneSelect={onZoneSelect}
        />
      </Suspense>
      <CameraRig activeZone={activeZone} />
    </>
  );
}

function TwoDimensionalFallback({ selectedCar }: { selectedCar: SelectedCar | null }) {
  const vehicleName = selectedCar?.modelName
    ? `${selectedCar.brandName || ''} ${selectedCar.modelName}`.trim()
    : 'AvtoPoisk vehicle assembly';

  return (
    <div className="absolute inset-0 grid place-items-center overflow-hidden bg-[#07080B]">
      <div className="absolute inset-0 opacity-70" style={{ backgroundImage: 'linear-gradient(rgba(65,78,95,.11) 1px, transparent 1px), linear-gradient(90deg, rgba(65,78,95,.11) 1px, transparent 1px)', backgroundSize: '42px 42px' }} />
      <div className="relative z-10 flex w-full max-w-3xl flex-col items-center px-8 pb-24 pt-48 text-center sm:pt-52">
        <svg viewBox="0 0 880 360" className="w-full max-w-2xl" role="img" aria-label={`Technical vehicle drawing: ${vehicleName}`}>
          <path d="M106 242 129 205 235 176 305 98 531 89 625 151 742 181 777 226 768 248H121Z" fill="#111820" stroke="#657386" strokeWidth="2" />
          <path d="m272 174 55-65 91-4 3 69m30-72 72 0 75 70m-354 4H650" fill="none" stroke="#526174" strokeWidth="2" />
          <path d="m140 208 90-23m394-5 103 30M116 239h657" fill="none" stroke="#334254" strokeWidth="2" />
          <path d="m119 235 20-23 48-2m504 1 54 6 24 20" fill="none" stroke="#EA580C" strokeWidth="3" />
          <circle cx="252" cy="247" r="44" fill="#07080B" stroke="#94a3b8" strokeWidth="3" />
          <circle cx="252" cy="247" r="23" fill="none" stroke="#516071" strokeWidth="3" />
          <circle cx="252" cy="247" r="7" fill="#EA580C" />
          <circle cx="660" cy="247" r="44" fill="#07080B" stroke="#94a3b8" strokeWidth="3" />
          <circle cx="660" cy="247" r="23" fill="none" stroke="#516071" strokeWidth="3" />
          <circle cx="660" cy="247" r="7" fill="#EA580C" />
          <path d="m147 218 35-4m526-2 33 9" stroke="#f8fafc" strokeWidth="5" />
        </svg>
        <p className="mt-5 font-mono text-[10px] tracking-[0.2em] text-slate-500">2D TECHNICAL VIEW · WEBGL UNAVAILABLE</p>
        <p className="mt-2 text-sm font-medium text-slate-300">{vehicleName}</p>
        <p className="mt-1 max-w-md text-xs leading-5 text-slate-500">The live catalog and part filters are still available in this schematic view.</p>
      </div>
    </div>
  );
}

function canCreateWebGLContext() {
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!context) return false;
    context.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function SpatialConfigurator(props: SpatialConfiguratorProps) {
  const [webglAvailable, setWebglAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    setWebglAvailable(canCreateWebGLContext());
  }, []);

  const fallback = <TwoDimensionalFallback selectedCar={props.selectedCar} />;

  return (
    <section aria-label="3D avtomobil ehtiyot qismlari konfiguratori" className="relative mx-auto h-[min(88vh,960px)] min-h-[700px] w-full max-w-[1920px] overflow-hidden border-y border-white/10 bg-[#07080B] text-white sm:min-h-[760px] lg:border-x">
      <div className="absolute inset-0">
        {webglAvailable === null ? (
          <div className="absolute inset-0 grid place-items-center bg-[#07080B]">
            <div className="font-mono text-[9px] tracking-[0.2em] text-slate-600">INITIALIZING SPATIAL STUDIO</div>
          </div>
        ) : webglAvailable ? (
          <SceneErrorBoundary fallback={fallback}>
            <Canvas
              shadows
              dpr={[1, 1.4]}
              camera={{ position: [4.4, 2.35, 6.5], fov: 37, near: 0.1, far: 60 }}
              gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
              performance={{ min: 0.55 }}
            >
              <StudioScene
                selectedCar={props.selectedCar}
                activeZone={props.activeZone}
                zonePulseKey={props.zonePulseKey}
                showcaseKey={props.showcaseKey}
                paintColor={props.paintColor}
                onZoneSelect={props.onZoneSelect}
              />
            </Canvas>
          </SceneErrorBoundary>
        ) : fallback}
      </div>

      <ConfiguratorHUD
        selectedCar={props.selectedCar}
        onCarSelect={props.onCarSelect}
        searchQuery={props.searchQuery}
        onQueryChange={props.onQueryChange}
        onSearchSubmit={props.onSearchSubmit}
        searchInputRef={props.searchInputRef}
        fileInputRef={props.fileInputRef}
        onImageSearch={props.onImageSearch}
        isAnalyzingImage={props.isAnalyzingImage}
        imageAnalysisNote={props.imageAnalysisNote}
        suggestions={props.suggestions}
        isAutocompleteOpen={props.isAutocompleteOpen}
        onAutocompleteOpenChange={props.onAutocompleteOpenChange}
        onSuggestionSelect={props.onSuggestionSelect}
        activeZone={props.activeZone}
        onZoneSelect={props.onZoneSelect}
        activeListingsCount={props.activeListingsCount}
        paintColor={props.paintColor}
        onPaintChange={props.onPaintChange}
        onViewResults={props.onViewResults}
        onCreateRequest={props.onCreateRequest}
      />

      <div aria-hidden="true" className="pointer-events-none absolute bottom-[118px] right-5 hidden font-mono text-[8px] tracking-[0.18em] text-slate-600 xl:block">
        AVT-3D / PROCEDURAL ASSEMBLY / NO EXTERNAL MODEL DEPENDENCIES
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute right-5 top-1/2 hidden -translate-y-1/2 [writing-mode:vertical-rl] font-mono text-[8px] tracking-[0.22em] text-slate-700 xl:block">
        INTERACTIVE PART ZONING
      </div>
    </section>
  );
}
