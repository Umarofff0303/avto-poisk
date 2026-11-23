'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  RotateCcw,
  Sparkles,
  Maximize2,
  Minimize2,
  Camera,
  Play,
  Pause,
  Layers,
  Disc,
  Compass,
  Check,
  ChevronDown,
  Info
} from 'lucide-react';

export interface CarConceptViewerProps {
  className?: string;
  height?: string;
  showControls?: boolean;
  compact?: boolean;
  onSelectPart?: (partName: string) => void;
}

const PAINT_VARIANTS = [
  { id: 'carmine', name: 'Carmine Candy', hex: '#991111', preview: 'linear-gradient(135deg, #8b0000, #cc2222)' },
  { id: 'pearl', name: 'Pearly Swirly', hex: '#e8e0d0', preview: 'linear-gradient(135deg, #e8e0d0, #f5f0e8, #c8b896)' },
  { id: 'graphite', name: 'Torched Graphite', hex: '#2a2a2a', preview: 'linear-gradient(135deg, #2a2a2a, #555555, #1a1a1a)' },
  { id: 'blue', name: 'Cyber Blue', hex: '#1a458b', preview: 'linear-gradient(135deg, #0d2b5c, #2563eb)' },
  { id: 'gold', name: 'Imperial Gold', hex: '#c59b27', preview: 'linear-gradient(135deg, #997316, #eab308)' },
];

const CAMERA_PRESETS = [
  { id: 'front', label: 'Old', pos: [0, 0.5, 4.6], look: [0, 0.3, 0] },
  { id: 'side', label: 'Yon', pos: [4.8, 0.4, 0], look: [0, 0.3, 0] },
  { id: 'back', label: 'Orqa', pos: [0, 0.6, -4.2], look: [0, 0.3, 0] },
  { id: 'top', label: 'Tepa', pos: [0, 5.2, 0.5], look: [0, 0.3, 0] },
  { id: 'interior', label: 'Salon', pos: [0, 0.7, 1.2], look: [0, 0.3, -0.5] },
];

export function CarConceptViewer({
  className = '',
  height = '520px',
  showControls = true,
  compact = false,
  onSelectPart,
}: CarConceptViewerProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [activePaint, setActivePaint] = useState('carmine');
  const [activePreset, setActivePreset] = useState('front');

  // Animation states
  const [turntable, setTurntable] = useState(true);
  const [doorOpen, setDoorOpen] = useState(false);
  const [hoodOpen, setHoodOpen] = useState(false);
  const [hatchOpen, setHatchOpen] = useState(false);
  const [wheelsSpinning, setWheelsSpinning] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [selectedPartName, setSelectedPartName] = useState<string | null>(null);

  // References to 3D objects
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const carModelRef = useRef<THREE.Group | null>(null);
  const carPartsRef = useRef<Record<string, any>>({});
  const paintMeshesRef = useRef<any[]>([]);

  // State refs for animation loop
  const animStateRef = useRef({
    turntable: true,
    doorOpen: false,
    hoodOpen: false,
    hatchOpen: false,
    wheelsSpinning: false,
    exploded: false,
    wireframe: false,
  });

  const animTargetsRef = useRef({
    doorAngle: 0,
    hoodAngle: 0,
    hatchAngle: 0,
    wheelRotation: 0,
    explodeAmount: 0,
  });

  // Keep state ref in sync
  useEffect(() => {
    animStateRef.current = {
      turntable,
      doorOpen,
      hoodOpen,
      hatchOpen,
      wheelsSpinning,
      exploded,
      wireframe,
    };
    if (controlsRef.current) {
      controlsRef.current.autoRotate = turntable;
    }
  }, [turntable, doorOpen, hoodOpen, hatchOpen, wheelsSpinning, exploded, wireframe]);

  // Apply paint color
  const applyPaint = useCallback((variantId: string) => {
    setActivePaint(variantId);
    const variant = PAINT_VARIANTS.find(v => v.id === variantId);
    if (!variant) return;

    const hexColor = parseInt(variant.hex.replace('#', '0x'), 16);

    // Update paint meshes
    paintMeshesRef.current.forEach(({ mesh }) => {
      if (mesh.material && mesh.material.color) {
        mesh.material.color.setHex(hexColor);
        if ('metalness' in mesh.material) mesh.material.metalness = 0.85;
        if ('roughness' in mesh.material) mesh.material.roughness = 0.28;
        if ('clearcoat' in mesh.material) mesh.material.clearcoat = 1.0;
        mesh.material.needsUpdate = true;
      }
    });

    // Also update interior accent
    if (carModelRef.current) {
      carModelRef.current.traverse((node: any) => {
        if (node.isMesh && node.material) {
          const matName = (node.material.name || '').toLowerCase();
          if (matName.includes('interior 3') || matName.includes('seatscolor1')) {
            if (node.material.color) {
              node.material.color.setHex(hexColor);
              node.material.needsUpdate = true;
            }
          }
        }
      });
    }
  }, []);

  // Camera preset animation
  const animateToCamera = useCallback((presetId: string) => {
    setActivePreset(presetId);
    const preset = CAMERA_PRESETS.find(p => p.id === presetId);
    if (!preset || !cameraRef.current || !controlsRef.current) return;

    const camera = cameraRef.current;
    const controls = controlsRef.current;

    const startPos = camera.position.clone();
    const startTarget = controls.target.clone();
    const endPos = new THREE.Vector3(...preset.pos);
    const endTarget = new THREE.Vector3(...preset.look);

    const startTime = performance.now();
    const duration = 850;

    function step(now: number) {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1.0);
      const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

      camera.position.lerpVectors(startPos, endPos, ease);
      controls.target.lerpVectors(startTarget, endTarget, ease);
      controls.update();

      if (t < 1.0) {
        requestAnimationFrame(step);
      }
    }
    requestAnimationFrame(step);
  }, []);

  // Reset all animations
  const handleReset = useCallback(() => {
    setDoorOpen(false);
    setHoodOpen(false);
    setHatchOpen(false);
    setWheelsSpinning(false);
    setExploded(false);
    setWireframe(false);
    setTurntable(true);
    setSelectedPartName(null);
    applyPaint('carmine');
    animateToCamera('front');

    const carParts = carPartsRef.current;
    if (carParts.doorLeft && carParts.doorLeft.userData.defaultPos) {
      carParts.doorLeft.position.copy(carParts.doorLeft.userData.defaultPos);
      carParts.doorLeft.rotation.y = 0;
    }
    if (carParts.doorRight && carParts.doorRight.userData.defaultPos) {
      carParts.doorRight.position.copy(carParts.doorRight.userData.defaultPos);
      carParts.doorRight.rotation.y = 0;
    }
    if (carParts.hood && carParts.hood.userData.defaultPos) {
      carParts.hood.position.copy(carParts.hood.userData.defaultPos);
      carParts.hood.rotation.x = 0;
    }
    if (carParts.hatch && carParts.hatch.userData.defaultPos) {
      carParts.hatch.position.copy(carParts.hatch.userData.defaultPos);
      carParts.hatch.rotation.x = 0;
    }
  }, [applyPaint, animateToCamera]);

  // Main Three.js setup
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const heightPx = container.clientHeight || 520;

    // 1. Scene
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x060b14);
    scene.fog = new THREE.Fog(0x060b14, 8, 30);

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(42, width / heightPx, 0.1, 100);
    camera.position.set(0, 0.5, 4.6);
    camera.lookAt(0, 0.3, 0);
    cameraRef.current = camera;

    // 3. Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, heightPx);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 4. OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.3, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.2;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.minPolarAngle = 0.2;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.2;
    controlsRef.current = controls;

    // 5. Lighting
    const ambientLight = new THREE.AmbientLight(0x404860, 1.6);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 6.0);
    keyLight.position.set(4, 7, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.bias = -0.0001;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x7090ff, 2.2);
    fillLight.position.set(-4, 3, -3);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x90c0ff, 3.5);
    rimLight.position.set(0, 2, -5);
    scene.add(rimLight);

    const bottomLight = new THREE.DirectionalLight(0x305080, 1.8);
    bottomLight.position.set(0, -1, 3);
    scene.add(bottomLight);

    // 6. Floor & Stage
    const groundGeo = new THREE.PlaneGeometry(30, 30);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x070e1c,
      roughness: 0.35,
      metalness: 0.5,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    scene.add(ground);

    // Radial studio floor glow
    const floorGrid = new THREE.PolarGridHelper(5.5, 24, 16, 64, 0x1e3a6a, 0x0c1e38);
    floorGrid.position.y = -0.015;
    scene.add(floorGrid);

    // 7. Load GLTF Model
    const loader = new GLTFLoader();
    loader.load(
      '/models/car-concept/CarConcept.glb',
      (gltf) => {
        const car = gltf.scene;
        carModelRef.current = car;
        scene.add(car);

        // Find parts
        const findNode = (name: string) => {
          let found: THREE.Object3D | null = null;
          car.traverse((child) => {
            if (child.name === name) found = child;
          });
          return found;
        };

        const carParts: Record<string, any> = {
          doorLeft: findNode('BodyDoorLColor1'),
          doorRight: findNode('BodyDoorRColor1'),
          hood: findNode('BodyHood'),
          hatch: findNode('BodyRearPanelsColor1'),
          wheelFL: findNode('WheelFrontL'),
          wheelFR: findNode('WheelFrontR'),
          wheelRL: findNode('WheelRearL'),
          wheelRR: findNode('WheelRearR'),
          steering: findNode('InteriorSteeringCylinder'),
          engine: findNode('Engine'),
        };

        // Cache initial positions for explode effect
        if (carParts.doorLeft) carParts.doorLeft.userData.defaultPos = carParts.doorLeft.position.clone();
        if (carParts.doorRight) carParts.doorRight.userData.defaultPos = carParts.doorRight.position.clone();
        if (carParts.hood) carParts.hood.userData.defaultPos = carParts.hood.position.clone();
        if (carParts.hatch) carParts.hatch.userData.defaultPos = carParts.hatch.position.clone();
        if (carParts.engine) carParts.engine.userData.defaultPos = carParts.engine.position.clone();

        carPartsRef.current = carParts;

        // Collect paint meshes
        const paintMeshes: any[] = [];
        car.traverse((node: any) => {
          if (node.isMesh && node.material) {
            const matName = (node.material.name || '').toLowerCase();
            if (matName.includes('paint') || matName.includes('panel') || matName.includes('body')) {
              paintMeshes.push({ mesh: node, origColor: node.material.color?.getHex() || 0x991111 });
            }
            node.castShadow = true;
            node.receiveShadow = true;
          }
        });
        paintMeshesRef.current = paintMeshes;

        // Auto center and scale
        const box = new THREE.Box3().setFromObject(car);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        const scale = 3.6 / maxDim;
        car.scale.setScalar(scale);
        car.position.set(-center.x * scale, -center.y * scale + 0.58, -center.z * scale);

        setLoading(false);
      },
      (xhr) => {
        if (xhr.total > 0) {
          const pct = Math.round((xhr.loaded / xhr.total) * 100);
          setProgress(pct);
        }
      },
      (error) => {
        console.error('Error loading car model:', error);
        setLoading(false);
      }
    );

    // 8. Raycaster for clicking car parts
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const handlePointerDown = (event: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      if (carModelRef.current) {
        const intersects = raycaster.intersectObjects(carModelRef.current.children, true);
        if (intersects.length > 0) {
          const hit = intersects[0].object;
          const name = hit.name || hit.parent?.name || 'Detal';
          setSelectedPartName(name);
          if (onSelectPart) onSelectPart(name);
        }
      }
    };

    renderer.domElement.addEventListener('click', handlePointerDown);

    // 9. Resize listener
    const handleResize = () => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = container.clientWidth;
      const h = container.clientHeight || 520;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    // 10. Animation Loop
    let animationFrameId: number;
    const clock = new THREE.Clock();

    function renderLoop() {
      animationFrameId = requestAnimationFrame(renderLoop);

      const dt = Math.min(clock.getDelta(), 0.1);
      const lerpSpeed = 5.0;

      const state = animStateRef.current;
      const targets = animTargetsRef.current;
      const carParts = carPartsRef.current;

      // Calculate target angles
      const targetDoorAngle = state.doorOpen || state.exploded ? Math.PI * 0.55 : 0;
      targets.doorAngle += (targetDoorAngle - targets.doorAngle) * lerpSpeed * dt;

      const targetHoodAngle = state.hoodOpen || state.exploded ? Math.PI * 0.5 : 0;
      targets.hoodAngle += (targetHoodAngle - targets.hoodAngle) * lerpSpeed * dt;

      const targetHatchAngle = state.hatchOpen || state.exploded ? Math.PI * 0.52 : 0;
      targets.hatchAngle += (targetHatchAngle - targets.hatchAngle) * lerpSpeed * dt;

      if (state.wheelsSpinning) {
        targets.wheelRotation += dt * 9.0;
      }

      const targetExplode = state.exploded ? 1.0 : 0.0;
      targets.explodeAmount += (targetExplode - targets.explodeAmount) * lerpSpeed * dt;

      // Apply to parts
      const exp = targets.explodeAmount;

      // Scissor doors
      if (carParts.doorLeft) {
        carParts.doorLeft.rotation.y = targets.doorAngle;
        if (carParts.doorLeft.userData.defaultPos) {
          const def = carParts.doorLeft.userData.defaultPos;
          carParts.doorLeft.position.x = def.x - exp * 1.1;
        }
      }
      if (carParts.doorRight) {
        carParts.doorRight.rotation.y = -targets.doorAngle;
        if (carParts.doorRight.userData.defaultPos) {
          const def = carParts.doorRight.userData.defaultPos;
          carParts.doorRight.position.x = def.x + exp * 1.1;
        }
      }

      // Hood
      if (carParts.hood) {
        carParts.hood.rotation.x = -targets.hoodAngle;
        if (carParts.hood.userData.defaultPos) {
          const def = carParts.hood.userData.defaultPos;
          carParts.hood.position.y = def.y + exp * 0.6;
          carParts.hood.position.z = def.z + exp * 0.5;
        }
      }

      // Hatch
      if (carParts.hatch) {
        carParts.hatch.rotation.x = targets.hatchAngle;
        if (carParts.hatch.userData.defaultPos) {
          const def = carParts.hatch.userData.defaultPos;
          carParts.hatch.position.y = def.y + exp * 0.5;
          carParts.hatch.position.z = def.z - exp * 0.5;
        }
      }

      // Wheels
      const wheels = [carParts.wheelFL, carParts.wheelFR, carParts.wheelRL, carParts.wheelRR];
      wheels.forEach((w) => {
        if (w) {
          w.traverse((child: any) => {
            if (child.name && child.name.toLowerCase().includes('rim')) {
              child.rotation.x = targets.wheelRotation;
            }
          });
        }
      });

      controls.update();
      renderer.render(scene, camera);
    }

    renderLoop();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('click', handlePointerDown);
      renderer.dispose();
      controls.dispose();
      if (container && renderer.domElement) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onSelectPart]);

  // Wireframe toggle effect
  useEffect(() => {
    if (!carModelRef.current) return;
    carModelRef.current.traverse((node: any) => {
      if (node.isMesh && node.material) {
        const mats = Array.isArray(node.material) ? node.material : [node.material];
        mats.forEach((m: any) => {
          if (m.wireframe !== undefined) m.wireframe = wireframe;
        });
      }
    });
  }, [wireframe]);

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-slate-800/80 bg-[#060b14] shadow-2xl ${className}`} style={{ height }}>
      {/* 3D Canvas Mount Point */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Loading Overlay */}
      {loading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#060b14]/90 backdrop-blur-md">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-500/20 border-t-blue-500" />
          <p className="mt-4 text-sm font-semibold text-slate-200">3D Avtomobil yuklanmoqda…</p>
          <div className="mt-3 h-1.5 w-48 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
          <span className="mt-2 font-mono text-xs text-slate-400">{progress}%</span>
        </div>
      )}

      {/* Top Floating Badge & Quick Info */}
      <div className="pointer-events-none absolute left-4 top-4 z-20 flex flex-col gap-1.5 sm:left-6 sm:top-6">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-950/70 px-3 py-1 text-xs font-semibold text-blue-300 backdrop-blur-md">
            <Sparkles size={13} className="text-blue-400" />
            AvtoPoisk 3D Showroom
          </span>
          <span className="hidden items-center gap-1 rounded-full border border-slate-700/60 bg-slate-900/60 px-2.5 py-0.5 text-[11px] font-medium text-slate-400 backdrop-blur-sm sm:inline-flex">
            GT Concept 3D
          </span>
        </div>
        {selectedPartName && (
          <div className="pointer-events-auto inline-flex items-center gap-2 rounded-lg border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200 shadow-lg backdrop-blur-md">
            <Info size={14} className="text-blue-400" />
            Tanlangan qism: <span className="font-semibold text-white">{selectedPartName}</span>
          </div>
        )}
      </div>

      {/* Camera Presets (Top Right) */}
      <div className="absolute right-4 top-4 z-20 flex items-center gap-1 rounded-xl border border-slate-800/80 bg-slate-900/75 p-1 backdrop-blur-md sm:right-6 sm:top-6">
        {CAMERA_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => animateToCamera(preset.id)}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
              activePreset === preset.id
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Bottom Main Interactive Toolbar */}
      {showControls && (
        <div className="absolute inset-x-3 bottom-3 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-slate-950/80 p-2.5 backdrop-blur-lg sm:inset-x-6 sm:bottom-5">
          {/* Action Pills */}
          <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto">
            {/* Turntable / Rotate */}
            <button
              type="button"
              onClick={() => setTurntable((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                turntable
                  ? 'border-blue-500/50 bg-blue-500/20 text-blue-300'
                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {turntable ? <Pause size={13} /> : <Play size={13} />}
              <span>Aylanish</span>
            </button>

            {/* Doors */}
            <button
              type="button"
              onClick={() => setDoorOpen((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                doorOpen
                  ? 'border-blue-500/50 bg-blue-500/20 text-blue-300'
                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
              }`}
            >
              🚪 <span>Eshiklar</span>
            </button>

            {/* Hood */}
            <button
              type="button"
              onClick={() => setHoodOpen((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                hoodOpen
                  ? 'border-blue-500/50 bg-blue-500/20 text-blue-300'
                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
              }`}
            >
              ⚡ <span>Kapot</span>
            </button>

            {/* Hatch */}
            <button
              type="button"
              onClick={() => setHatchOpen((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                hatchOpen
                  ? 'border-blue-500/50 bg-blue-500/20 text-blue-300'
                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
              }`}
            >
              📦 <span>Orqa panel</span>
            </button>

            {/* Wheels */}
            <button
              type="button"
              onClick={() => setWheelsSpinning((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                wheelsSpinning
                  ? 'border-blue-500/50 bg-blue-500/20 text-blue-300'
                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
              }`}
            >
              ⚙️ <span>G‘ildiraklar</span>
            </button>

            {/* Explode View */}
            <button
              type="button"
              onClick={() => setExploded((v) => !v)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                exploded
                  ? 'border-amber-500/50 bg-amber-500/20 text-amber-300'
                  : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:bg-slate-800'
              }`}
            >
              💥 <span>Qismlarga ajratish</span>
            </button>
          </div>

          {/* Color Swatches & Reset */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 border-l border-slate-800 pl-2">
              {PAINT_VARIANTS.map((variant) => (
                <button
                  key={variant.id}
                  type="button"
                  title={variant.name}
                  onClick={() => applyPaint(variant.id)}
                  style={{ background: variant.preview }}
                  className={`h-5 w-5 rounded-full border transition-all ${
                    activePaint === variant.id ? 'scale-125 border-white shadow-md' : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                />
              ))}
            </div>

            {/* Reset Button */}
            <button
              type="button"
              onClick={handleReset}
              title="Tiklash"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/80 text-slate-400 hover:border-slate-700 hover:text-white"
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </div>
      )}

      {/* Floating Interaction Hint */}
      <div className="pointer-events-none absolute bottom-16 right-4 hidden text-[11px] text-slate-500 lg:block">
        3D aylantirish: chap tugma &bull; Kattalashtirish: scroll
      </div>
    </div>
  );
}
