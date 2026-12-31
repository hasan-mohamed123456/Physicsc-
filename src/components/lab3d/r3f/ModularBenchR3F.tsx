import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import {
  BENCH_SLOTS,
  BenchSlot,
  CustomWire,
  INSTRUMENT_CATALOG,
  INSTRUMENT_MAP,
  InstrumentCategory,
  InstrumentKind,
  LOAD_RESISTANCE_MAP,
  POWER_SOURCE_KINDS,
  PlacedInstrument,
  WIRE_COLORS,
  WireTerminal,
  getCompatibleAdditions,
  getItemXZ,
  getTerminalWorldPos,
} from './workbenchCatalog';
import { LabLightingR3F } from './LabLightingR3F';
import { LabWorkbenchMeshR3F } from './LabWorkbenchMeshR3F';
import { InstrumentLiveState, InstrumentModelR3F } from './InstrumentModelsR3F';
import {
  calculateAcImpedance,
  calculateCoulombForce,
  calculateFaradayInduction,
  calculateRcState,
  calculateTransformerRealtime,
  simulateOhmsLawCircuit,
} from '../../../engine/physicsEngine';
import {
  Cable,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Grid3X3,
  Move,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Wrench,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface InstrumentLabelSpriteProps {
  text: string;
  selected: boolean;
}

const InstrumentLabelSprite: React.FC<InstrumentLabelSpriteProps> = ({ text, selected }) => {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const r = 18;
      const x = 14;
      const y = 16;
      const w = canvas.width - 28;
      const h = canvas.height - 32;
      ctx.fillStyle = selected ? 'rgba(37, 99, 235, 0.96)' : 'rgba(6, 16, 32, 0.92)';
      ctx.strokeStyle = selected ? '#7dd3fc' : 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = selected ? 3.5 : 2;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.direction = 'rtl';
      ctx.font = 'bold 31px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = selected ? '#ffffff' : '#e0f2fe';
      ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [text, selected]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <sprite position={[0, 1.38, 0]} scale={[1.38, 0.34, 1]} renderOrder={999}>
      <spriteMaterial map={texture} transparent depthTest={false} depthWrite={false} />
    </sprite>
  );
};

interface TerminalWireMeshProps {
  start: [number, number, number];
  end: [number, number, number];
  color: string;
  arcHeight: number;
  lateralOffset: number;
  animated: boolean;
  running: boolean;
  flowSpeed: number;
  flowDirection: number;
  onRemove?: () => void;
}

const TerminalWireMesh: React.FC<TerminalWireMeshProps> = ({
  start,
  end,
  color,
  arcHeight,
  lateralOffset,
  animated,
  running,
  flowSpeed,
  flowDirection,
  onRemove,
}) => {
  const particleRef = useRef<THREE.Mesh>(null);
  const particle2Ref = useRef<THREE.Mesh>(null);
  const progressRef = useRef(Math.random());
  const tmpPt = useMemo(() => new THREE.Vector3(), []);
  const [hovered, setHovered] = useState(false);

  const { geometry, curve } = useMemo(() => {
    const p1 = new THREE.Vector3(start[0], start[1], start[2]);
    const p4 = new THREE.Vector3(end[0], end[1], end[2]);
    const dx = p4.x - p1.x;
    const dz = p4.z - p1.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;

    // Distinct control points so multiple wires between the same pair never collapse into one line
    const p2 = new THREE.Vector3(
      THREE.MathUtils.lerp(p1.x, p4.x, 0.3) + nx * lateralOffset,
      arcHeight,
      THREE.MathUtils.lerp(p1.z, p4.z, 0.3) + nz * lateralOffset + 0.16
    );
    const p3 = new THREE.Vector3(
      THREE.MathUtils.lerp(p1.x, p4.x, 0.7) + nx * lateralOffset,
      arcHeight,
      THREE.MathUtils.lerp(p1.z, p4.z, 0.7) + nz * lateralOffset + 0.16
    );
    const c = new THREE.CatmullRomCurve3([p1, p2, p3, p4]);
    return {
      curve: c,
      geometry: new THREE.TubeGeometry(c, 36, 0.036, 10, false),
    };
  }, [start, end, arcHeight, lateralOffset]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const activeFlow = animated && running && flowSpeed > 0.01;

  useFrame((_, delta) => {
    if (!activeFlow) return;
    progressRef.current = (progressRef.current + Math.min(0.05, delta) * flowSpeed * flowDirection + 10) % 1;
    if (particleRef.current) {
      curve.getPointAt(progressRef.current, tmpPt);
      particleRef.current.position.copy(tmpPt);
    }
    if (particle2Ref.current) {
      curve.getPointAt((progressRef.current + 0.5) % 1, tmpPt);
      particle2Ref.current.position.copy(tmpPt);
    }
  });

  return (
    <group>
      {/* Plug boots at exact terminal coordinates */}
      <mesh position={start}>
        <sphereGeometry args={[0.058, 12, 12]} />
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh position={end}>
        <sphereGeometry args={[0.058, 12, 12]} />
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh
        geometry={geometry}
        castShadow
        onPointerOver={(e) => {
          if (!onRemove) return;
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          if (!onRemove) return;
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
        onClick={(e) => {
          if (!onRemove) return;
          e.stopPropagation();
          onRemove();
        }}
      >
        <meshStandardMaterial
          color={hovered ? '#fca5a5' : color}
          emissive={hovered ? '#ef4444' : color}
          emissiveIntensity={hovered ? 0.72 : activeFlow ? 0.3 : 0.08}
          roughness={0.34}
          metalness={0.1}
        />
      </mesh>
      {activeFlow && (
        <>
          <mesh ref={particleRef}>
            <sphereGeometry args={[0.062, 10, 10]} />
            <meshStandardMaterial color="#fde047" emissive="#fde047" emissiveIntensity={1.35} />
          </mesh>
          <mesh ref={particle2Ref}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshStandardMaterial color="#fde047" emissive="#fde047" emissiveIntensity={1.1} />
          </mesh>
        </>
      )}
    </group>
  );
};

interface MissingWireGuideProps {
  start: [number, number, number];
  end: [number, number, number];
  color: string;
  onConnect: () => void;
}

/** Interactive pulsing dashed arc showing the exact single missing wire the student can tap to fix */
const MissingWireGuideMesh: React.FC<MissingWireGuideProps> = ({
  start,
  end,
  color,
  onConnect,
}) => {
  const pulseRef = useRef<THREE.Group>(null);

  const dots = useMemo(() => {
    const p1 = new THREE.Vector3(start[0], start[1], start[2]);
    const p4 = new THREE.Vector3(end[0], end[1], end[2]);
    const midY = Math.max(start[1], end[1]) + 0.92;
    const p2 = new THREE.Vector3(
      THREE.MathUtils.lerp(p1.x, p4.x, 0.3),
      midY,
      THREE.MathUtils.lerp(p1.z, p4.z, 0.3) + 0.25
    );
    const p3 = new THREE.Vector3(
      THREE.MathUtils.lerp(p1.x, p4.x, 0.7),
      midY,
      THREE.MathUtils.lerp(p1.z, p4.z, 0.7) + 0.25
    );
    const curve = new THREE.CatmullRomCurve3([p1, p2, p3, p4]);
    return curve.getPoints(16);
  }, [start, end]);

  useFrame(({ clock }) => {
    if (!pulseRef.current) return;
    const s = 1 + Math.sin(clock.elapsedTime * 5) * 0.22;
    pulseRef.current.children.forEach((child, idx) => {
      if (idx >= 2) child.scale.setScalar(s);
    });
  });

  return (
    <group
      ref={pulseRef}
      onClick={(e) => {
        e.stopPropagation();
        onConnect();
      }}
    >
      {/* Glowing target rings at the two exact terminals */}
      <mesh position={start}>
        <sphereGeometry args={[0.11, 14, 14]} />
        <meshBasicMaterial color={color} transparent opacity={0.75} />
      </mesh>
      <mesh position={end}>
        <sphereGeometry args={[0.11, 14, 14]} />
        <meshBasicMaterial color={color} transparent opacity={0.75} />
      </mesh>
      {/* Pulsing dashed dots along the missing wire path */}
      {dots.slice(1, -1).map((pt, i) => (
        <mesh key={i} position={[pt.x, pt.y, pt.z]}>
          <sphereGeometry args={[0.048, 10, 10]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={1.6}
            transparent
            opacity={0.95}
          />
        </mesh>
      ))}
    </group>
  );
};

// Pre-allocated scratch math helpers for zero-GC live wire preview & camera zoom
const _wireRaycaster = new THREE.Raycaster();
const _wirePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.35);
const _wireHit = new THREE.Vector3();
const _wirePointer = new THREE.Vector2();
const _wireP1 = new THREE.Vector3();
const _wireP2 = new THREE.Vector3();
const _wireP3 = new THREE.Vector3();
const _wireP4 = new THREE.Vector3();
const _wireCurve = new THREE.CatmullRomCurve3([_wireP1, _wireP2, _wireP3, _wireP4]);
const _camDirTmp = new THREE.Vector3();

/** Live 3D rubber-band arc trailing from the selected terminal while connecting wires */
const LiveWirePreview: React.FC<{
  start: [number, number, number];
  color: string;
}> = ({ start, color }) => {
  const { camera, gl } = useThree();
  const tipRef = useRef<THREE.Mesh>(null);

  const lineObject = useMemo(() => {
    const positions = new Float32Array(25 * 3);
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.92 });
    const line = new THREE.Line(geom, mat);
    line.visible = false;
    return line;
  }, [color]);

  useEffect(() => {
    return () => {
      lineObject.geometry.dispose();
      (lineObject.material as THREE.Material).dispose();
    };
  }, [lineObject]);

  useEffect(() => {
    const dom = gl.domElement;
    const handleMove = (ev: PointerEvent) => {
      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      _wirePointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      _wirePointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      _wireRaycaster.setFromCamera(_wirePointer, camera);
      if (!_wireRaycaster.ray.intersectPlane(_wirePlane, _wireHit)) return;

      const tx = THREE.MathUtils.clamp(_wireHit.x, -5.6, 5.6);
      const tz = THREE.MathUtils.clamp(_wireHit.z, -3.4, 3.4);
      const midY = Math.max(start[1], 0.35) + 0.85;

      _wireP1.set(start[0], start[1], start[2]);
      _wireP4.set(tx, 0.35, tz);
      _wireP2.lerpVectors(_wireP1, _wireP4, 0.33);
      _wireP2.y = midY;
      _wireP3.lerpVectors(_wireP1, _wireP4, 0.67);
      _wireP3.y = midY;

      const posAttr = lineObject.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i <= 24; i++) {
        _wireCurve.getPoint(i / 24, _wireHit);
        posAttr.setXYZ(i, _wireHit.x, _wireHit.y, _wireHit.z);
      }
      posAttr.needsUpdate = true;
      lineObject.geometry.computeBoundingSphere();

      if (tipRef.current) {
        tipRef.current.position.set(tx, 0.35, tz);
        tipRef.current.visible = true;
      }
      lineObject.visible = true;
    };
    window.addEventListener('pointermove', handleMove);
    return () => window.removeEventListener('pointermove', handleMove);
  }, [camera, gl, lineObject, start]);

  return (
    <group>
      <mesh position={start}>
        <sphereGeometry args={[0.1, 14, 14]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} />
      </mesh>
      <primitive object={lineObject} />
      <mesh ref={tipRef} visible={false}>
        <sphereGeometry args={[0.075, 12, 12]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
};

export type BenchCameraView = 'overhead' | 'top' | 'angle';

const CAMERA_VIEW_PRESETS: Record<BenchCameraView, { pos: [number, number, number]; target: [number, number, number] }> = {
  overhead: { pos: [0, 11.4, 2.35], target: [0, 0.1, 0] },
  top: { pos: [0, 12.6, 0.04], target: [0, 0, 0] },
  angle: { pos: [0, 5.4, 9.2], target: [0, 0.35, 0] },
};

interface CameraRigProps {
  resetSignal: number;
  cameraView: BenchCameraView;
  zoomSignal: { delta: number; seq: number };
  isSoftwareGl: boolean;
  orbitEnabled: boolean;
  orbitCtrlRef: React.MutableRefObject<OrbitControlsImpl | null>;
}

const CameraRig: React.FC<CameraRigProps> = ({
  resetSignal,
  cameraView,
  zoomSignal,
  isSoftwareGl,
  orbitEnabled,
  orbitCtrlRef,
}) => {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const transitionActiveRef = useRef(false);
  const targetPosRef = useRef(new THREE.Vector3(...CAMERA_VIEW_PRESETS.overhead.pos));
  const targetLookRef = useRef(new THREE.Vector3(...CAMERA_VIEW_PRESETS.overhead.target));
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    const preset = CAMERA_VIEW_PRESETS[cameraView];
    targetPosRef.current.set(...preset.pos);
    targetLookRef.current.set(...preset.target);
    transitionActiveRef.current = true;
  }, [cameraView, resetSignal]);

  useEffect(() => {
    if (!zoomSignal.seq || !controlsRef.current) return;
    const ctrl = controlsRef.current;
    _camDirTmp.subVectors(camera.position, ctrl.target);
    const nextLen = THREE.MathUtils.clamp(_camDirTmp.length() + zoomSignal.delta, 3.8, 17.5);
    _camDirTmp.normalize().multiplyScalar(nextLen);
    targetPosRef.current.copy(ctrl.target).add(_camDirTmp);
    targetLookRef.current.copy(ctrl.target);
    transitionActiveRef.current = true;
  }, [zoomSignal, camera]);

  useFrame((_, delta) => {
    if (!transitionActiveRef.current || !controlsRef.current) return;
    const dt = Math.min(0.05, delta);
    camera.position.lerp(targetPosRef.current, 1 - Math.exp(-7.5 * dt));
    controlsRef.current.target.lerp(targetLookRef.current, 1 - Math.exp(-7.5 * dt));
    controlsRef.current.update();
    if (camera.position.distanceTo(targetPosRef.current) < 0.04) {
      transitionActiveRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={(node) => {
        controlsRef.current = node;
        orbitCtrlRef.current = node;
      }}
      makeDefault
      enabled={orbitEnabled}
      enableRotate
      enableZoom
      enablePan
      enableDamping={!isSoftwareGl}
      dampingFactor={0.07}
      minDistance={3.8}
      maxDistance={17.5}
      maxPolarAngle={Math.PI / 2.05}
      minPolarAngle={0.02}
      target={[0, 0.1, 0]}
      onStart={() => {
        transitionActiveRef.current = false;
      }}
    />
  );
};

interface DragSession {
  id: string;
  offsetX: number;
  offsetZ: number;
  startX: number;
  startZ: number;
  startClientX: number;
  startClientY: number;
  moved: boolean;
}

const FreeDragController: React.FC<{
  dragSessionRef: React.MutableRefObject<DragSession | null>;
  freeMove: boolean;
  onMoveItem: (id: string, x: number, z: number) => void;
  onEndDrag: (id: string, moved: boolean) => void;
}> = ({ dragSessionRef, freeMove, onMoveItem, onEndDrag }) => {
  const { camera, gl } = useThree();
  const raycasterRef = useRef(new THREE.Raycaster());
  const planeRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const hitPtRef = useRef(new THREE.Vector3());
  const pointerRef = useRef(new THREE.Vector2());

  useEffect(() => {
    const dom = gl.domElement;
    const handleMove = (ev: PointerEvent) => {
      const s = dragSessionRef.current;
      if (!s) return;
      // Use real screen-pixel deadzone so tapping a switch on touchscreens never snaps/drags!
      if (!s.moved) {
        const pxDist = Math.hypot(ev.clientX - s.startClientX, ev.clientY - s.startClientY);
        if (pxDist < 10) return;
        s.moved = true;
      }
      const rect = dom.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerRef.current.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerRef.current.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycasterRef.current.setFromCamera(pointerRef.current, camera);
      if (raycasterRef.current.ray.intersectPlane(planeRef.current, hitPtRef.current)) {
        let nx = THREE.MathUtils.clamp(hitPtRef.current.x + s.offsetX, -5.0, 5.0);
        let nz = THREE.MathUtils.clamp(hitPtRef.current.z + s.offsetZ, -2.85, 2.85);
        if (!freeMove) {
          nx = Math.round(nx * 2) / 2;
          nz = Math.round(nz * 2) / 2;
        }
        document.body.style.cursor = 'grabbing';
        onMoveItem(s.id, nx, nz);
      }
    };

    const handleUp = () => {
      const s = dragSessionRef.current;
      if (!s) return;
      dragSessionRef.current = null;
      document.body.style.cursor = 'auto';
      onEndDrag(s.id, s.moved);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [camera, gl, dragSessionRef, freeMove, onMoveItem, onEndDrag]);

  return null;
};

type ProjectToBenchFn = (clientX: number, clientY: number) => [number, number] | null;

const ExternalDropBridge: React.FC<{
  projectRef: React.MutableRefObject<ProjectToBenchFn | null>;
}> = ({ projectRef }) => {
  const { camera, gl } = useThree();
  const raycasterRef = useRef(new THREE.Raycaster());
  const planeRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const hitPtRef = useRef(new THREE.Vector3());
  const pointerRef = useRef(new THREE.Vector2());

  useEffect(() => {
    projectRef.current = (clientX: number, clientY: number) => {
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerRef.current.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerRef.current.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycasterRef.current.setFromCamera(pointerRef.current, camera);
      if (raycasterRef.current.ray.intersectPlane(planeRef.current, hitPtRef.current)) {
        return [
          THREE.MathUtils.clamp(hitPtRef.current.x, -5.0, 5.0),
          THREE.MathUtils.clamp(hitPtRef.current.z, -2.85, 2.85),
        ];
      }
      return null;
    };
    return () => {
      projectRef.current = null;
    };
  }, [camera, gl, projectRef]);

  return null;
};

interface ModularBenchR3FProps {
  items: PlacedInstrument[];
  onChangeItems: (items: PlacedInstrument[]) => void;
  running: boolean;
  onToggleRunning?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onResetCamera?: () => void;
  cameraView?: BenchCameraView;
  onChangeCameraView?: (view: BenchCameraView) => void;
  cameraResetSignal: number;
  zoomSignal: { delta: number; seq: number };
  isSmartBoard?: boolean;
  flowSpeedMult?: number;
  theme?: 'light' | 'dark';
}

const CATEGORY_TABS: { id: 'all' | 'wires' | InstrumentCategory; label: string }[] = [
  { id: 'all', label: `الكل (${INSTRUMENT_CATALOG.length})` },
  { id: 'wires', label: 'أسلاك' },
  { id: 'power', label: 'مصادر' },
  { id: 'meters', label: 'قياس' },
  { id: 'circuit', label: 'دارة وأحمال' },
  { id: 'electrostatics', label: 'ساكنة' },
  { id: 'magnetism', label: 'مغناطيسية' },
  { id: 'optics_energy', label: 'بصريات وطاقة' },
];

const TOGGLE_KINDS = new Set<InstrumentKind>([
  'knife_switch',
  'switch_3way',
  'push_button',
  'relay_switch',
  'circuit_breaker',
  'pn_diode',
  'laser_pointer',
]);

const VOLTAGE_METER_KINDS = new Set<InstrumentKind>([
  'voltmeter',
  'ac_voltmeter',
  'millivoltmeter',
  'kilovoltmeter',
  'oscilloscope',
  'frequency_meter',
]);

interface ComponentState {
  sourceV: number;
  effectiveV: number;
  totalR: number;
  impedanceZ: number;
  xlOhm: number;
  xcOhm: number;
  freqHz: number;
  isAc: boolean;
  transformerBlocked: boolean;
  currentA: number;
  powerW: number;
  closed: boolean;
  hasSource: boolean;
  blockedBySwitch: boolean;
  blownFuse: boolean;
  hasOpenLoop: boolean;
  missingPolarity: 'pos' | 'neg' | null;
  dischargeMode: boolean;
  flowDirection: number;
  topology: 'single' | 'series' | 'parallel' | 'mixed';
  memberIds: Set<string>;
  coreMemberIds: Set<string>;
}

function getSourceVoltage(item: PlacedInstrument, lightBoost: number): number {
  switch (item.kind) {
    case 'psu':
    case 'battery_9v':
    case 'car_battery':
    case 'hand_generator':
      return item.value;
    case 'high_voltage_psu':
    case 'step_up_coil':
      return item.value * 1000;
    case 'thermoelectric_gen':
      return item.value / 1000;
    case 'battery_1_5v':
      return 1.5;
    case 'lemon_cell':
      return 0.92 * (item.value / 100);
    case 'ac_generator': {
      // Faraday generator rule: ε_max = N·B·A·ω, return RMS voltage
      const gen = calculateFaradayInduction({
        turnsN: 120,
        deltaFluxWb: 0,
        deltaTSec: 0.05,
        coilAreaM2: 0.015,
        magneticFieldT: 0.45,
        rpm: item.value,
      });
      return gen.generatorRmsEmfV;
    }
    case 'signal_generator':
      return 12;
    case 'solar_panel':
      return Math.min(18, 12 * (item.value / 100) + lightBoost * 4);
    case 'wind_turbine':
      return item.value >= 5.4 ? item.value * 0.8 : 0;
    case 'hydro_turbine':
      return (item.value / 100) * 14;
    default:
      return 0;
  }
}

function getLoadResistance(item: PlacedInstrument): number {
  // High-impedance voltage/frequency meters draw negligible current in parallel
  if (VOLTAGE_METER_KINDS.has(item.kind)) {
    return 0;
  }
  if (
    item.kind === 'resistor_box' ||
    item.kind === 'rheostat' ||
    item.kind === 'potentiometer' ||
    item.kind === 'fixed_resistor'
  ) {
    return Math.max(1, item.value);
  }
  if (item.kind in LOAD_RESISTANCE_MAP) {
    return Math.max(1, item.value || LOAD_RESISTANCE_MAP[item.kind] || 6);
  }
  return 0;
}

function isSwitchOpen(item: PlacedInstrument): boolean {
  if (
    item.kind === 'knife_switch' ||
    item.kind === 'switch_3way' ||
    item.kind === 'push_button' ||
    item.kind === 'relay_switch' ||
    item.kind === 'pn_diode' ||
    item.kind === 'circuit_breaker'
  ) {
    return item.value === 0;
  }
  return false;
}

function computeMagneticVectorAt(
  tx: number,
  tz: number,
  sources: { x: number; z: number; mx: number; mz: number }[]
): { bx: number; bz: number; mag: number } {
  let bx = 0;
  let bz = 0;
  for (const s of sources) {
    const dx = tx - s.x;
    const dz = tz - s.z;
    const r2 = dx * dx + dz * dz;
    if (r2 < 0.04) continue;
    const r = Math.sqrt(Math.max(0.45, r2));
    const r3 = r * r * r;
    const dot = s.mx * dx + s.mz * dz;
    bx += ((3 * dot * dx) / Math.max(0.45, r2) - s.mx) / r3;
    bz += ((3 * dot * dz) / Math.max(0.45, r2) - s.mz) / r3;
  }
  return { bx, bz, mag: Math.hypot(bx, bz) };
}

export const ModularBenchR3F: React.FC<ModularBenchR3FProps> = ({
  items,
  onChangeItems,
  running,
  onToggleRunning,
  onZoomIn,
  onZoomOut,
  onResetCamera,
  cameraView = 'overhead',
  onChangeCameraView,
  cameraResetSignal,
  zoomSignal,
  isSmartBoard = false,
  flowSpeedMult = 1,
  theme = 'dark',
}) => {
  const isLight = theme === 'light';
  const [armedKind, setArmedKind] = useState<InstrumentKind | null>(null);
  const [wireMode, setWireMode] = useState(false);
  const [selectedWireOptIdx, setSelectedWireOptIdx] = useState(0);
  const [wireStartId, setWireStartId] = useState<string | null>(null);
  const [customWires, setCustomWires] = useState<CustomWire[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [freeMove, setFreeMove] = useState(true);
  const [isDraggingItem, setIsDraggingItem] = useState(false);
  const dragSessionRef = useRef<DragSession | null>(null);
  const projectToBenchRef = useRef<ProjectToBenchFn | null>(null);
  const externalDragKindRef = useRef<InstrumentKind | null>(null);
  const [dropPreviewPoint, setDropPreviewPoint] = useState<[number, number] | null>(null);
  const orbitCtrlRef = useRef<OrbitControlsImpl | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [trayOpen, setTrayOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [hudHidden, setHudHidden] = useState(false);
  const [companionsOpen, setCompanionsOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'wires' | InstrumentCategory>('all');
  const [gradeFilter, setGradeFilter] = useState<'all' | 'grade3' | 'grade6'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [repairOpen, setRepairOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [localCameraView, setLocalCameraView] = useState<BenchCameraView>(cameraView);
  const activeCameraView = onChangeCameraView ? cameraView : localCameraView;
  const cycleCameraView = () => {
    const next: BenchCameraView =
      activeCameraView === 'overhead' ? 'top' : activeCameraView === 'top' ? 'angle' : 'overhead';
    if (onChangeCameraView) onChangeCameraView(next);
    else setLocalCameraView(next);
  };

  // Faraday electromagnetic induction pulse state (updates galvanometers when magnet moves near coil)
  const prevCoilFluxRef = useRef<Record<string, { fluxWb: number; ts: number }>>({});
  const [inducedPulses, setInducedPulses] = useState<Record<string, number>>({});

  // Live RC capacitor voltage map (Vc updated in real time via calculateRcState)
  const [capVoltages, setCapVoltages] = useState<Record<string, number>>({});

  const activeWireOpt = WIRE_COLORS[selectedWireOptIdx] ?? WIRE_COLORS[0];

  const isSoftwareGl = useMemo(() => {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }, []);

  const occupiedSlots = useMemo(() => new Set(items.map((it) => it.slotIndex)), [items]);
  const selectedItem = useMemo(() => items.find((i) => i.id === selectedId) || null, [items, selectedId]);
  const itemById = useMemo(() => {
    const map = new Map<string, PlacedInstrument>();
    items.forEach((it) => map.set(it.id, it));
    return map;
  }, [items]);

  // Clean up dangling wires if an instrument was deleted
  useEffect(() => {
    setCustomWires((prev) => {
      const next = prev.filter((w) => itemById.has(w.fromId) && itemById.has(w.toId));
      return next.length === prev.length ? prev : next;
    });
  }, [itemById]);

  // ───────── Spatial Optics (Laser/Bulb -> Solar Panel & Lux Meter) ─────────
  const lightBoosts = useMemo(() => {
    const boosts: Record<string, number> = {};
    const lasers = items.filter((i) => i.kind === 'laser_pointer' && i.value > 0 && running);
    items.forEach((target) => {
      if (target.kind !== 'solar_panel' && target.kind !== 'lux_meter') return;
      const [tx, tz] = getItemXZ(target);
      let total = 0;
      lasers.forEach((src) => {
        const [sx, sz] = getItemXZ(src);
        const d = Math.hypot(tx - sx, tz - sz);
        if (d < 5.5) {
          total += 1 / Math.max(0.8, d * 0.6);
        }
      });
      boosts[target.id] = THREE.MathUtils.clamp(total, 0, 1.5);
    });
    return boosts;
  }, [items, running]);

  // ───────── REAL Circuit Graph Solver (Closed-Loop Topology) ─────────
  const circuitAnalysis = useMemo(() => {
    const validWires = customWires.filter((w) => itemById.has(w.fromId) && itemById.has(w.toId));

    // Build raw adjacency (including open switches so we can accurately explain WHY current is 0 A)
    const rawAdj = new Map<string, Set<string>>();
    // Build conducting adjacency (excluding any open switch or tripped breaker)
    const condAdj = new Map<string, CustomWire[]>();

    items.forEach((it) => {
      rawAdj.set(it.id, new Set());
      condAdj.set(it.id, []);
    });

    validWires.forEach((w) => {
      rawAdj.get(w.fromId)?.add(w.toId);
      rawAdj.get(w.toId)?.add(w.fromId);
      // Earth/ground wires never complete a DC battery/source loop
      if (w.fromTerminal === 'earth' || w.toTerminal === 'earth') return;
      const a = itemById.get(w.fromId)!;
      const b = itemById.get(w.toId)!;
      if (!isSwitchOpen(a) && !isSwitchOpen(b)) {
        condAdj.get(w.fromId)?.push(w);
        condAdj.get(w.toId)?.push(w);
      }
    });

    // Helper: BFS connected component
    const compByItemId = new Map<string, ComponentState>();
    const activeWireIds = new Set<string>();
    const wireFlowMap = new Map<string, { speed: number; dir: number }>();
    const blownFuseIds = new Set<string>();
    const visited = new Set<string>();

    const getRawNeighborsHasOpenSwitch = (memberIds: Set<string>): boolean => {
      for (const id of memberIds) {
        const it = itemById.get(id);
        if (it && isSwitchOpen(it)) return true;
        const neighbors = rawAdj.get(id);
        if (!neighbors) continue;
        for (const nid of neighbors) {
          const nItem = itemById.get(nid);
          if (nItem && isSwitchOpen(nItem)) return true;
        }
      }
      return false;
    };

    for (const startItem of items) {
      if (visited.has(startItem.id)) continue;
      if (isSwitchOpen(startItem)) {
        visited.add(startItem.id);
        continue;
      }

      const memberIds = new Set<string>();
      const compWireIds = new Set<string>();
      const queue = [startItem.id];
      visited.add(startItem.id);
      memberIds.add(startItem.id);

      while (queue.length > 0) {
        const curr = queue.shift()!;
        const edges = condAdj.get(curr) || [];
        for (const w of edges) {
          compWireIds.add(w.id);
          const next = w.fromId === curr ? w.toId : w.fromId;
          if (!visited.has(next)) {
            visited.add(next);
            memberIds.add(next);
            queue.push(next);
          }
        }
      }

      const members = Array.from(memberIds)
        .map((id) => itemById.get(id)!)
        .filter(Boolean);

      const sources = members.filter((m) => POWER_SOURCE_KINDS.has(m.kind));
      const threeWayDischarge = members.some((m) => m.kind === 'switch_3way' && m.value < 0);
      const capItems = members.filter(
        (m) => m.kind === 'capacitor' || m.kind === 'capacitor_bank' || m.kind === 'parallel_plate_cap'
      );
      const hasCapacitor = capItems.length > 0;
      const dischargeMode = threeWayDischarge && hasCapacitor;

      let sourceV = sources.reduce(
        (sum, s) => sum + getSourceVoltage(s, lightBoosts[s.id] ?? 0),
        0
      );
      if (dischargeMode) {
        const storedVc = capItems.reduce((mx, c) => Math.max(mx, capVoltages[c.id] ?? 0), 0);
        sourceV = storedVc > 0.05 ? storedVc : sourceV > 0 ? sourceV : 9;
      }

      // Real 2-core pruning: remove degree-1 dangling nodes so no device turns on with a single wire
      const deg = new Map<string, number>();
      memberIds.forEach((id) => deg.set(id, 0));
      const compWiresList = validWires.filter((w) => compWireIds.has(w.id));
      compWiresList.forEach((w) => {
        deg.set(w.fromId, (deg.get(w.fromId) ?? 0) + 1);
        deg.set(w.toId, (deg.get(w.toId) ?? 0) + 1);
      });
      const activeNodes = new Set(memberIds);
      const activeEdges = new Set(compWiresList.map((w) => w.id));
      let pruned = true;
      while (pruned) {
        pruned = false;
        for (const id of Array.from(activeNodes)) {
          if ((deg.get(id) ?? 0) < 2) {
            activeNodes.delete(id);
            pruned = true;
            for (const w of compWiresList) {
              if (!activeEdges.has(w.id)) continue;
              if (w.fromId === id || w.toId === id) {
                activeEdges.delete(w.id);
                const other = w.fromId === id ? w.toId : w.fromId;
                if (activeNodes.has(other)) {
                  deg.set(other, Math.max(0, (deg.get(other) ?? 0) - 1));
                }
              }
            }
          }
        }
      }

      // Check BOTH topology (2-core) AND polarity
      const coreMembers = Array.from(activeNodes)
        .map((id) => itemById.get(id)!)
        .filter(Boolean);
      const activeEdgesList = compWiresList.filter((w) => activeEdges.has(w.id));
      const coreSources = coreMembers.filter((m) => POWER_SOURCE_KINDS.has(m.kind));
      const coreNonSources = coreMembers.filter((m) => !POWER_SOURCE_KINDS.has(m.kind));
      const hasTermIn = (nodeId: string, term: WireTerminal, list: CustomWire[]) =>
        list.some(
          (w) =>
            (w.fromId === nodeId && w.fromTerminal === term) ||
            (w.toId === nodeId && w.toTerminal === term)
        );
      const hasBothTermsIn = (nodeId: string, list: CustomWire[]) =>
        hasTermIn(nodeId, 'pos', list) && hasTermIn(nodeId, 'neg', list);

      const coreSourceHasBoth = coreSources.some((s) => hasBothTermsIn(s.id, activeEdgesList));
      const coreCapHasBoth =
        dischargeMode &&
        hasCapacitor &&
        capItems.some((c) => activeNodes.has(c.id) && hasBothTermsIn(c.id, activeEdgesList));
      const coreLoadHasBoth = coreNonSources.some((m) => hasBothTermsIn(m.id, activeEdgesList));
      const hasBothPolarities = (coreSourceHasBoth || coreCapHasBoth) && coreLoadHasBoth;

      let missingPolarity: 'pos' | 'neg' | null = null;
      const sourceNodes = sources.length > 0 ? sources : dischargeMode ? capItems : [];
      if (sourceNodes.length > 0 && !hasBothPolarities) {
        const anyPos = sourceNodes.some((s) => hasTermIn(s.id, 'pos', compWiresList));
        const anyNeg = sourceNodes.some((s) => hasTermIn(s.id, 'neg', compWiresList));
        if (anyPos && !anyNeg) missingPolarity = 'neg';
        else if (!anyPos && anyNeg) missingPolarity = 'pos';
      }

      const hasSource = sources.length > 0 || dischargeMode;
      const blockedBySwitch = getRawNeighborsHasOpenSwitch(memberIds);
      const hasSourceInLoop =
        coreSources.length > 0 ||
        (dischargeMode && capItems.some((c) => activeNodes.has(c.id)));
      const isClosedLoop = activeNodes.size >= 2 && hasSourceInLoop;
      const effectiveActiveNodes = isClosedLoop ? activeNodes : new Set<string>();
      const evalMembers = isClosedLoop ? coreMembers : members;

      // Detect series vs parallel resistive loads using junction adjacency in active loop
      const activeAdj = new Map<string, Set<string>>();
      evalMembers.forEach((m) => activeAdj.set(m.id, new Set()));
      activeEdgesList.forEach((w) => {
        activeAdj.get(w.fromId)?.add(w.toId);
        activeAdj.get(w.toId)?.add(w.fromId);
      });

      const loadMembers = evalMembers.filter((m) => getLoadResistance(m) > 0);
      const parallelGroups = new Map<string, PlacedInstrument[]>();
      const seriesLoads: PlacedInstrument[] = [];
      loadMembers.forEach((m) => {
        const nbrs = Array.from(activeAdj.get(m.id) || [])
          .filter((nid) => {
            const nm = itemById.get(nid);
            return nm && !VOLTAGE_METER_KINDS.has(nm.kind);
          })
          .sort();
        // Group loads sharing the same pair of nodes OR the same single source node (direct parallel branches)
        if (nbrs.length === 2 || (nbrs.length === 1 && POWER_SOURCE_KINDS.has(itemById.get(nbrs[0])?.kind as InstrumentKind))) {
          const key = nbrs.join('|');
          const grp = parallelGroups.get(key) || [];
          grp.push(m);
          parallelGroups.set(key, grp);
        } else {
          seriesLoads.push(m);
        }
      });

      let loopR = seriesLoads.reduce((sum, m) => sum + getLoadResistance(m), 0);
      let hasParallelBranch = false;
      let hasSeriesElement = seriesLoads.length > 0;
      parallelGroups.forEach((grp) => {
        if (grp.length > 1) {
          hasParallelBranch = true;
          const invSum = grp.reduce((s, m) => s + 1 / Math.max(0.5, getLoadResistance(m)), 0);
          loopR += invSum > 0 ? 1 / invSum : 0;
        } else {
          hasSeriesElement = true;
          loopR += getLoadResistance(grp[0]);
        }
      });

      const topology: ComponentState['topology'] =
        loadMembers.length <= 1
          ? 'single'
          : hasParallelBranch && hasSeriesElement
            ? 'mixed'
            : hasParallelBranch
              ? 'parallel'
              : 'series';

      const effectiveR = loopR > 0 ? Math.max(0.5, loopR) : 10;

      // AC source detection & Faraday / Transformer / RLC Impedance rules
      const acGen = evalMembers.find((m) => m.kind === 'ac_generator');
      const sigGen = evalMembers.find((m) => m.kind === 'signal_generator');
      const isAc = Boolean(acGen || sigGen);
      const freqHz = sigGen
        ? sigGen.value
        : acGen
          ? Math.max(1, Math.round((acGen.value / 60) * 10) / 10)
          : 0;

      // Transformer check (transformers require AC — DC produces 0 V on secondary)
      const trItem = evalMembers.find((m) => m.kind === 'transformer');
      let effectiveV = sourceV;
      let transformerBlocked = false;
      if (trItem && hasSource && sourceV > 0) {
        const trRes = calculateTransformerRealtime(
          sourceV,
          100,
          Math.max(10, Math.round(100 * trItem.value)),
          95,
          isAc,
          effectiveR
        );
        if (!isAc) {
          transformerBlocked = true;
          effectiveV = 0;
        } else {
          effectiveV = trRes.v2;
        }
      }

      // Compute AC RLC impedance Z = √(R² + (X_L - X_C)²) when AC source is present
      let xlOhm = 0;
      let xcOhm = 0;
      let impedanceZ = effectiveR;
      let acRealPowerW = 0;
      if (isAc && freqHz > 0) {
        const totalL = evalMembers.reduce(
          (sum, m) =>
            m.kind === 'inductor_coil'
              ? sum + m.value * 1e-3
              : m.kind === 'solenoid' || m.kind === 'electromagnet'
                ? sum + 0.08
                : sum,
          0
        );
        let capUfSum = 0;
        evalMembers.forEach((m) => {
          if (m.kind === 'capacitor' || m.kind === 'capacitor_bank') {
            capUfSum += m.value;
          } else if (m.kind === 'parallel_plate_cap') {
            const [mx, mz] = getItemXZ(m);
            const nearDielectric = items.find((d) => {
              if (d.kind !== 'dielectric_slab') return false;
              const [dx, dz] = getItemXZ(d);
              return Math.hypot(dx - mx, dz - mz) < 2.1;
            });
            capUfSum += (120 / Math.max(3, m.value)) * (nearDielectric ? nearDielectric.value : 1);
          }
        });
        const acRes = calculateAcImpedance({
          voltageRms: effectiveV,
          freqHz,
          resistanceOhm: effectiveR,
          inductanceH: totalL,
          capacitanceF: capUfSum > 0 ? capUfSum * 1e-6 : 0,
        });
        xlOhm = acRes.xlOhm;
        xcOhm = acRes.xcOhm;
        impedanceZ = acRes.impedanceZOhm;
        acRealPowerW = acRes.realPowerW;
      }

      const potentialCurrent =
        hasSource && isClosedLoop && effectiveV > 0 && !transformerBlocked
          ? effectiveV / Math.max(0.5, impedanceZ)
          : 0;

      // Check fuse limit inside the active loop
      let blownFuse = false;
      evalMembers.forEach((m) => {
        if (m.kind === 'fuse_holder' && potentialCurrent > m.value) {
          blownFuse = true;
          blownFuseIds.add(m.id);
        }
      });

      const closed =
        running && hasSource && isClosedLoop && !blownFuse && !transformerBlocked && effectiveV > 0;
      const currentA = closed ? potentialCurrent : 0;
      const powerW = closed ? (isAc ? acRealPowerW || effectiveV * currentA : effectiveV * currentA) : 0;
      const flowDirection = dischargeMode ? -1 : 1;
      const flowSpeed = currentA <= 0.005 ? 0 : THREE.MathUtils.clamp(currentA * 0.42, 0.2, 2.5);

      const state: ComponentState = {
        sourceV: hasSource ? sourceV : 0,
        effectiveV: hasSource ? effectiveV : 0,
        totalR: loopR,
        impedanceZ,
        xlOhm,
        xcOhm,
        freqHz,
        isAc,
        transformerBlocked,
        currentA,
        powerW,
        closed,
        hasSource,
        blockedBySwitch,
        blownFuse,
        hasOpenLoop: hasSource && !isClosedLoop && !blockedBySwitch,
        missingPolarity,
        dischargeMode,
        flowDirection,
        topology,
        memberIds,
        coreMemberIds: effectiveActiveNodes,
      };

      memberIds.forEach((id) => compByItemId.set(id, state));
      if (closed && currentA > 0.005) {
        activeEdges.forEach((wid) => {
          activeWireIds.add(wid);
          wireFlowMap.set(wid, { speed: flowSpeed, dir: flowDirection });
        });
      }
    }

    // Check raw connections for pickup_coil <-> galvanometer pairs (Faraday induction)
    const coilToGalv = new Map<string, string[]>();
    const galvToCoils = new Map<string, string[]>();
    items.forEach((it) => {
      if (it.kind === 'pickup_coil' || it.kind === 'solenoid' || it.kind === 'earth_inductor') {
        const visitedRaw = new Set<string>([it.id]);
        const q = [it.id];
        const linkedGalvs: string[] = [];
        while (q.length > 0) {
          const curr = q.shift()!;
          const cItem = itemById.get(curr);
          if (
            cItem &&
            (cItem.kind === 'galvanometer' ||
              cItem.kind === 'milliammeter' ||
              cItem.kind === 'microammeter')
          ) {
            linkedGalvs.push(cItem.id);
          }
          const neighbors = rawAdj.get(curr);
          if (!neighbors) continue;
          for (const nid of neighbors) {
            if (visitedRaw.has(nid)) continue;
            const nItem = itemById.get(nid);
            if (nItem && !isSwitchOpen(nItem)) {
              visitedRaw.add(nid);
              q.push(nid);
            }
          }
        }
        if (linkedGalvs.length > 0) {
          coilToGalv.set(it.id, linkedGalvs);
          linkedGalvs.forEach((gid) => {
            const list = galvToCoils.get(gid) || [];
            list.push(it.id);
            galvToCoils.set(gid, list);
          });
        }
      }
    });

    // Global summary for the compact top status pill
    const energizedComps = Array.from(new Set(compByItemId.values())).filter((c) => c.closed);
    const primaryComp =
      energizedComps[0] ||
      Array.from(new Set(compByItemId.values())).find((c) => c.hasSource) ||
      null;

    const anyOpenSwitch = items.some((it) => isSwitchOpen(it));
    const anySource = items.some((it) => POWER_SOURCE_KINDS.has(it.kind));

    return {
      compByItemId,
      activeWireIds,
      wireFlowMap,
      blownFuseIds,
      coilToGalv,
      galvToCoils,
      primaryComp,
      anyOpenSwitch,
      anySource,
      rawAdj,
    };
  }, [items, customWires, itemById, running, lightBoosts, capVoltages]);

  // Real-Time RC Capacitor Charging / Discharging timer via calculateRcState
  useEffect(() => {
    const capItems = items.filter(
      (i) => i.kind === 'capacitor' || i.kind === 'capacitor_bank' || i.kind === 'parallel_plate_cap'
    );
    if (!running || capItems.length === 0) return;
    const id = window.setInterval(() => {
      setCapVoltages((prev) => {
        const next: Record<string, number> = { ...prev };
        let changed = false;
        capItems.forEach((cap) => {
          const comp = circuitAnalysis.compByItemId.get(cap.id);
          if (!comp || !comp.coreMemberIds.has(cap.id) || comp.blockedBySwitch) return;
          const capUf =
            cap.kind === 'parallel_plate_cap' ? 120 / Math.max(3, cap.value) : Math.max(10, cap.value);
          const cFarad = capUf * 1e-6;
          // Scale resistor into observable transient time constant while keeping strict R*C proportionality
          const rScaled = Math.max(2500, comp.totalR * 2500);
          const vStart = prev[cap.id] ?? 0;
          const mode: 'charge' | 'discharge' | 'off' = comp.dischargeMode
            ? 'discharge'
            : comp.hasSource && comp.sourceV > 0
              ? 'charge'
              : 'off';
          const rc = calculateRcState(comp.sourceV, rScaled, cFarad, 0.12, mode, vStart);
          if (Math.abs(rc.vc - vStart) > 0.005) {
            next[cap.id] = Number(rc.vc.toFixed(3));
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }, 120);
    return () => window.clearInterval(id);
  }, [items, running, circuitAnalysis.compByItemId]);

  // ───────── Spatial Magnetism Solver (Permanent Magnets + Energized Solenoids/Electromagnets) ─────────
  const magnetismData = useMemo(() => {
    const sources: { x: number; z: number; mx: number; mz: number }[] = [];
    items.forEach((it) => {
      const [ix, iz] = getItemXZ(it);
      if (it.kind === 'bar_magnet') {
        const s = it.value * 1.1;
        sources.push({
          x: ix,
          z: iz,
          mx: Math.cos(it.rotationY) * s,
          mz: -Math.sin(it.rotationY) * s,
        });
      } else if (it.kind === 'horseshoe_magnet') {
        const s = it.value * 1.45;
        sources.push({
          x: ix,
          z: iz,
          mx: Math.cos(it.rotationY) * s,
          mz: -Math.sin(it.rotationY) * s,
        });
      } else if (it.kind === 'solenoid' || it.kind === 'electromagnet') {
        const comp = circuitAnalysis.compByItemId.get(it.id);
        if (comp && comp.closed && comp.coreMemberIds.has(it.id) && comp.currentA > 0.05) {
          const s = Math.min(2.6, comp.currentA * 0.55) * (it.kind === 'electromagnet' ? 1.35 : 1);
          sources.push({
            x: ix,
            z: iz,
            mx: Math.cos(it.rotationY) * s,
            mz: -Math.sin(it.rotationY) * s,
          });
        }
      }
    });

    const anglesById: Record<string, { rad: number; mag: number }> = {};
    const coilFlux: Record<string, number> = {};

    items.forEach((it) => {
      const [ix, iz] = getItemXZ(it);
      if (
        it.kind === 'compass' ||
        it.kind === 'magnetic_dip_needle' ||
        it.kind === 'iron_filings' ||
        it.kind === 'teslameter'
      ) {
        const { bx, bz, mag } = computeMagneticVectorAt(ix, iz, sources);
        anglesById[it.id] = {
          rad: mag > 0.015 ? Math.atan2(-bz, bx) - it.rotationY : 0,
          mag,
        };
      }
      if (it.kind === 'pickup_coil' || it.kind === 'solenoid' || it.kind === 'earth_inductor') {
        const { bx, bz } = computeMagneticVectorAt(ix, iz, sources);
        // Directional flux Φ = B · A · cos(θ) along coil axis so approaching vs pulling away gives +/- Lenz polarity
        const axisFlux = bx * Math.cos(it.rotationY) + bz * -Math.sin(it.rotationY);
        const turns = it.kind === 'pickup_coil' ? it.value : it.kind === 'earth_inductor' ? Math.max(40, it.value) : 120;
        const areaScale = 0.012;
        coilFlux[it.id] = axisFlux * areaScale * (turns / 100);
      }
    });

    return { anglesById, coilFlux, hasSources: sources.length > 0 };
  }, [items, circuitAnalysis.compByItemId]);

  // Detect changes in magnetic flux through pickup coils / solenoids -> Faraday ε = -N ΔΦ/Δt
  useEffect(() => {
    const prev = prevCoilFluxRef.current;
    const now = performance.now();
    const updates: Record<string, number> = {};
    const nextSnapshot: Record<string, { fluxWb: number; ts: number }> = {};
    let changed = false;

    Object.entries(magnetismData.coilFlux).forEach(([coilId, fluxWb]) => {
      nextSnapshot[coilId] = { fluxWb, ts: now };
      const p = prev[coilId];
      if (p) {
        const dFlux = fluxWb - p.fluxWb;
        const dtSec = Math.max(0.03, (now - p.ts) / 1000);
        if (Math.abs(dFlux) > 0.00018) {
          const coilItem = itemById.get(coilId);
          const turnsN = coilItem
            ? coilItem.kind === 'pickup_coil'
              ? coilItem.value
              : coilItem.kind === 'earth_inductor'
                ? Math.max(40, coilItem.value)
                : 120
            : 100;
          const faraday = calculateFaradayInduction({
            turnsN,
            deltaFluxWb: dFlux,
            deltaTSec: dtSec,
            coilResistanceOhm: 4,
          });
          const ma = THREE.MathUtils.clamp(faraday.inducedCurrentA * 1000, -490, 490);
          updates[coilId] = ma;
          changed = true;
        }
      }
    });

    prevCoilFluxRef.current = nextSnapshot;

    if (changed) {
      setInducedPulses((cur) => ({ ...cur, ...updates }));
    }
  }, [magnetismData.coilFlux, itemById]);

  // Smooth decay of Faraday induction pulses
  useEffect(() => {
    const hasPulse = Object.values(inducedPulses).some((v) => Math.abs(v) > 2);
    if (!hasPulse) return;
    const id = window.setTimeout(() => {
      setInducedPulses((cur) => {
        const next: Record<string, number> = {};
        Object.entries(cur).forEach(([k, v]) => {
          const decayed = v * 0.65;
          if (Math.abs(decayed) > 2) next[k] = decayed;
        });
        return next;
      });
    }, 110);
    return () => window.clearTimeout(id);
  }, [inducedPulses]);

  // ───────── Spatial Electrostatics & Coulomb Force Solver ─────────
  const { electroscopeAngles, electrometerCharges, pithAngles, coulombSummary } = useMemo(() => {
    const chargeSources = items
      .filter(
        (it) =>
          it.kind === 'rubber_rod' ||
          it.kind === 'ebonite_rod' ||
          it.kind === 'glass_rod' ||
          it.kind === 'metal_sphere' ||
          it.kind === 'van_de_graaff' ||
          it.kind === 'fur_cloth' ||
          it.kind === 'silk_cloth'
      )
      .map((it) => {
        const [ix, iz] = getItemXZ(it);
        const signedUc =
          it.kind === 'van_de_graaff'
            ? it.value * 0.9
            : it.kind === 'fur_cloth'
              ? -Math.abs(it.value) * 0.45
              : it.kind === 'silk_cloth'
                ? Math.abs(it.value) * 0.45
                : it.value;
        return { id: it.id, x: ix, z: iz, q: Math.abs(signedUc), signedUc };
      })
      .filter((s) => s.q > 0);

    const angles: Record<string, number> = {};
    const pithMap: Record<string, number> = {};
    const chargesNc: Record<string, number> = {};
    items.forEach((it) => {
      if (it.kind !== 'electroscope' && it.kind !== 'electrometer' && it.kind !== 'pith_balls') return;
      const [ix, iz] = getItemXZ(it);
      let fieldTotal = 0;
      let signedField = 0;
      chargeSources.forEach((s) => {
        // Bench scale: 1 world unit = 20 cm
        const distCm = Math.max(8, Math.hypot(ix - s.x, iz - s.z) * 20);
        const cRes = calculateCoulombForce(s.signedUc, 1, distCm);
        const scaledE = cRes.eFieldAtQ2NC / 1e5;
        fieldTotal += scaledE;
        signedField += (s.signedUc >= 0 ? 1 : -1) * scaledE;
      });
      if (it.kind === 'electroscope') {
        angles[it.id] = THREE.MathUtils.clamp(Math.max(it.value, fieldTotal * 1.4), 0, 56);
      } else if (it.kind === 'pith_balls') {
        pithMap[it.id] = THREE.MathUtils.clamp(Math.max(it.value, fieldTotal * 1.35), 2, 54);
      } else {
        chargesNc[it.id] = THREE.MathUtils.clamp(signedField * 0.48, -199, 199);
      }
    });

    // Pairwise Coulomb Force between first 2 primary electrostatic bodies on bench
    let summary: { forceN: number; repulsive: boolean; distCm: number } | null = null;
    if (chargeSources.length >= 2) {
      const a = chargeSources[0];
      const b = chargeSources[1];
      const distCm = Math.max(8, Math.round(Math.hypot(a.x - b.x, a.z - b.z) * 20));
      const res = calculateCoulombForce(a.signedUc, b.signedUc, distCm);
      summary = { forceN: res.forceN, repulsive: res.repulsive, distCm };
    }

    return {
      electroscopeAngles: angles,
      electrometerCharges: chargesNc,
      pithAngles: pithMap,
      coulombSummary: summary,
    };
  }, [items]);

  // Build per-instrument live display state
  const liveStateById = useMemo(() => {
    const map: Record<string, InstrumentLiveState> = {};

    items.forEach((it) => {
      const comp = circuitAnalysis.compByItemId.get(it.id);
      const isClosed = Boolean(comp?.closed);
      const I = comp?.currentA ?? 0;
      const V = comp?.effectiveV ?? comp?.sourceV ?? 0;
      const R = comp?.totalR ?? 0;
      const Z = comp?.impedanceZ ?? R;
      const P = comp?.powerW ?? 0;
      const blown = circuitAnalysis.blownFuseIds.has(it.id);

      const inCore = Boolean(comp?.coreMemberIds.has(it.id));
      const activeHere = isClosed && inCore;
      const wireCountHere = customWires.reduce(
        (n, w) => (w.fromId === it.id || w.toId === it.id ? n + 1 : n),
        0
      );

      // Determine exact voltmeter reading: if connected across a specific load resistor/bulb, read I*R_load!
      const getMeasuredVoltage = (): number => {
        if (!activeHere || !comp?.hasSource || comp.blownFuse || comp.transformerBlocked) return 0;
        const nbrs = Array.from(circuitAnalysis.rawAdj.get(it.id) || []);
        const connectedLoads = nbrs
          .map((nid) => itemById.get(nid))
          .filter((nm): nm is PlacedInstrument => Boolean(nm && getLoadResistance(nm) > 0));
        if (nbrs.length <= 2 && connectedLoads.length === 1 && comp.totalR > 0) {
          const rLoad = getLoadResistance(connectedLoads[0]);
          return Math.min(V, I * rLoad);
        }
        return V;
      };

      const statusSub = !running
        ? 'PAUSED'
        : !comp
          ? 'UNWIRED'
          : comp.transformerBlocked
            ? 'DC BLOCKED'
            : blown || comp.blownFuse
              ? 'FUSE BLOWN'
              : comp.blockedBySwitch && !isClosed
                ? 'SWITCH OFF'
                : comp.missingPolarity === 'neg'
                  ? 'NEED − BLUE'
                  : comp.missingPolarity === 'pos'
                    ? 'NEED + RED'
                    : comp.hasOpenLoop
                      ? 'OPEN LOOP'
                      : isClosed
                        ? inCore
                          ? comp.isAc
                            ? `Z = ${Z.toFixed(1)} Ω`
                            : `${R.toFixed(0)} Ω LOOP`
                          : 'NOT IN LOOP'
                        : 'NO SOURCE';

      switch (it.kind) {
        case 'psu':
          map[it.id] = {
            displayValue: `${it.value.toFixed(0)} V`,
            displaySub: activeHere
              ? `${I.toFixed(2)} A`
              : comp?.missingPolarity === 'neg'
                ? 'NEED −'
                : comp?.missingPolarity === 'pos'
                  ? 'NEED +'
                  : running
                    ? 'OPEN'
                    : 'STANDBY',
            displayAccent: activeHere ? '#4ade80' : '#f8fafc',
          };
          break;
        case 'high_voltage_psu':
        case 'step_up_coil':
          map[it.id] = {
            displayValue: `${it.value.toFixed(1)} kV`,
            displaySub: activeHere ? `${(I * 1000).toFixed(0)} mA` : running ? 'EHT READY' : 'STANDBY',
            displayAccent: activeHere ? '#fb7185' : '#cbd5e1',
          };
          break;
        case 'thermoelectric_gen':
          map[it.id] = {
            displayValue: `${it.value.toFixed(0)} mV`,
            displaySub: activeHere ? `${(I * 1000).toFixed(1)} mA` : running ? 'SEEBECK' : 'STANDBY',
            displayAccent: activeHere ? '#fb923c' : '#cbd5e1',
          };
          break;
        case 'signal_generator':
          map[it.id] = {
            displayValue: `${it.value.toFixed(0)} Hz`,
            displaySub: activeHere
              ? `${I.toFixed(2)} A · Z=${Z.toFixed(1)}Ω`
              : running
                ? '12V SINE'
                : 'STANDBY',
            displayAccent: activeHere ? '#22d3ee' : '#cbd5e1',
          };
          break;
        case 'ammeter': {
          const ammeterI = activeHere ? I : 0;
          map[it.id] = {
            displayValue: `${ammeterI.toFixed(2)} A`,
            displaySub: statusSub,
            displayAccent: ammeterI > 0.005 ? '#fbbf24' : '#94a3b8',
          };
          break;
        }
        case 'ac_ammeter': {
          const rmsI = activeHere ? (comp?.isAc ? I : I / Math.SQRT2) : 0;
          map[it.id] = {
            displayValue: `${rmsI.toFixed(2)} A~`,
            displaySub: activeHere
              ? comp?.xlOhm && comp.xlOhm > 0.5
                ? `XL=${comp.xlOhm.toFixed(1)}Ω`
                : 'AC RMS'
              : statusSub,
            displayAccent: rmsI > 0.005 ? '#38bdf8' : '#94a3b8',
          };
          break;
        }
        case 'milliammeter': {
          const linkedCoils = circuitAnalysis.galvToCoils.get(it.id) || [];
          const inducedMa = linkedCoils.reduce((sum, cid) => sum + (inducedPulses[cid] ?? 0), 0);
          const dcMa = activeHere ? I * 1000 : 0;
          const totalMa = Math.abs(inducedMa) > Math.abs(dcMa) ? inducedMa : dcMa;
          map[it.id] = {
            displayValue:
              Math.abs(totalMa) >= 10000
                ? `${(totalMa / 1000).toFixed(2)} A`
                : `${totalMa.toFixed(1)} mA`,
            displaySub: Math.abs(inducedMa) > 5 ? 'INDUCED mA' : statusSub,
            displayAccent: Math.abs(totalMa) > 0.5 ? '#2dd4bf' : '#94a3b8',
          };
          break;
        }
        case 'microammeter': {
          const linkedCoils = circuitAnalysis.galvToCoils.get(it.id) || [];
          const inducedMa = linkedCoils.reduce((sum, cid) => sum + (inducedPulses[cid] ?? 0), 0);
          const dcUa = activeHere ? I * 1000000 : 0;
          const totalUa = Math.abs(inducedMa) > 1 ? inducedMa * 1000 : dcUa;
          map[it.id] = {
            displayValue:
              Math.abs(totalUa) >= 10000
                ? `${(totalUa / 1000).toFixed(1)} mA`
                : `${Math.round(totalUa)} µA`,
            displaySub: Math.abs(totalUa) > 1 ? 'MICRO-CURRENT' : statusSub,
            displayAccent: Math.abs(totalUa) > 1 ? '#34d399' : '#94a3b8',
          };
          break;
        }
        case 'voltmeter': {
          const vRead = getMeasuredVoltage();
          const voltActive = activeHere && comp?.hasSource && !comp.blownFuse && !comp.transformerBlocked;
          map[it.id] = {
            displayValue: `${vRead.toFixed(2)} V`,
            displaySub: voltActive
              ? 'PARALLEL'
              : wireCountHere === 1
                ? '1 WIRE ONLY'
                : statusSub,
            displayAccent: voltActive ? '#38bdf8' : '#94a3b8',
          };
          break;
        }
        case 'ac_voltmeter': {
          const vRead = getMeasuredVoltage();
          const voltActive = activeHere && comp?.hasSource && !comp.blownFuse && !comp.transformerBlocked;
          const rmsV = voltActive ? (comp?.isAc ? vRead : vRead / Math.SQRT2) : 0;
          map[it.id] = {
            displayValue: `${rmsV.toFixed(2)} V~`,
            displaySub: voltActive ? 'AC RMS' : wireCountHere === 1 ? '1 WIRE ONLY' : statusSub,
            displayAccent: voltActive ? '#22d3ee' : '#94a3b8',
          };
          break;
        }
        case 'millivoltmeter': {
          const vRead = getMeasuredVoltage();
          const voltActive = activeHere && comp?.hasSource && !comp.blownFuse;
          const mv = voltActive ? vRead * 1000 : 0;
          map[it.id] = {
            displayValue: mv >= 100000 ? `${(mv / 1000).toFixed(1)} V` : `${Math.round(mv)} mV`,
            displaySub: voltActive ? 'CONNECTED' : wireCountHere === 1 ? '1 WIRE ONLY' : statusSub,
            displayAccent: voltActive ? '#60a5fa' : '#94a3b8',
          };
          break;
        }
        case 'kilovoltmeter': {
          const vRead = getMeasuredVoltage();
          const voltActive = activeHere && comp?.hasSource && !comp.blownFuse;
          const kv = voltActive ? vRead / 1000 : 0;
          map[it.id] = {
            displayValue: `${kv.toFixed(2)} kV`,
            displaySub: voltActive ? 'HIGH VOLTAGE' : wireCountHere === 1 ? '1 WIRE ONLY' : statusSub,
            displayAccent: voltActive ? '#fb7185' : '#94a3b8',
          };
          break;
        }
        case 'galvanometer': {
          const linkedCoils = circuitAnalysis.galvToCoils.get(it.id) || [];
          const inducedMa = linkedCoils.reduce((sum, cid) => sum + (inducedPulses[cid] ?? 0), 0);
          const dcMa = activeHere ? THREE.MathUtils.clamp(I * 120 * (comp?.flowDirection ?? 1), -490, 490) : 0;
          const totalMa = Math.abs(inducedMa) > Math.abs(dcMa) ? inducedMa : dcMa;
          map[it.id] = {
            displayValue: `${totalMa > 0 ? '+' : ''}${totalMa.toFixed(0)} mA`,
            displaySub: Math.abs(inducedMa) > 5 ? 'INDUCED!' : activeHere ? 'CURRENT' : 'MOVE MAGNET',
            displayAccent: Math.abs(totalMa) > 5 ? '#34d399' : '#94a3b8',
          };
          break;
        }
        case 'ohmmeter':
          map[it.id] = {
            displayValue: comp && wireCountHere >= 2 && comp.totalR > 0 ? `${comp.totalR.toFixed(1)} Ω` : '--- Ω',
            displaySub: comp && wireCountHere >= 2 ? 'MEASURED' : wireCountHere === 1 ? '1 WIRE ONLY' : 'UNWIRED',
            displayAccent: '#fb923c',
          };
          break;
        case 'multimeter': {
          const meterI = activeHere ? I : 0;
          map[it.id] = {
            displayValue: `${meterI.toFixed(2)} A`,
            displaySub: activeHere ? `${V.toFixed(1)}V · ${P.toFixed(1)}W` : statusSub,
            displayAccent: meterI > 0.005 ? '#facc15' : '#cbd5e1',
          };
          break;
        }
        case 'wattmeter': {
          const meterP = activeHere ? P : 0;
          map[it.id] = {
            displayValue: `${meterP.toFixed(2)} W`,
            displaySub: activeHere ? `${V.toFixed(1)}V · ${I.toFixed(2)}A` : statusSub,
            displayAccent: meterP > 0.05 ? '#fb7185' : '#94a3b8',
          };
          break;
        }
        case 'capacitance_meter': {
          let totalCap = 0;
          if (comp && wireCountHere >= 2) {
            for (const mid of comp.memberIds) {
              const m = itemById.get(mid);
              if (!m) continue;
              if (m.kind === 'capacitor' || m.kind === 'capacitor_bank') {
                totalCap += m.value;
              } else if (m.kind === 'parallel_plate_cap') {
                const [mx, mz] = getItemXZ(m);
                const nearDielectric = items.find((d) => {
                  if (d.kind !== 'dielectric_slab') return false;
                  const [dx, dz] = getItemXZ(d);
                  return Math.hypot(dx - mx, dz - mz) < 2.1;
                });
                const k = nearDielectric ? nearDielectric.value : 1;
                totalCap += (120 / Math.max(3, m.value)) * k;
              }
            }
          }
          map[it.id] = {
            displayValue: totalCap > 0 ? `${totalCap.toFixed(1)} µF` : '0.0 µF',
            displaySub: totalCap > 0 ? 'MEASURED' : wireCountHere === 1 ? '1 WIRE ONLY' : 'CONNECT CAP',
            displayAccent: totalCap > 0 ? '#22d3ee' : '#94a3b8',
          };
          break;
        }
        case 'teslameter': {
          const m = magnetismData.anglesById[it.id];
          const bMt = m ? Math.min(999, m.mag * 45) : 0;
          map[it.id] = {
            displayValue: `${bMt.toFixed(1)} mT`,
            displaySub: bMt > 0.8 ? 'FIELD DETECTED' : 'MOVE NEAR MAGNET',
            displayAccent: bMt > 0.8 ? '#a5b4fc' : '#94a3b8',
          };
          break;
        }
        case 'frequency_meter': {
          const freqHz = activeHere && comp?.isAc ? comp.freqHz : 0;
          const hasAc = Boolean(activeHere && comp?.isAc && freqHz > 0);
          map[it.id] = {
            displayValue: `${freqHz.toFixed(1)} Hz`,
            displaySub: activeHere ? (hasAc ? 'AC SIGNAL' : 'DC (0 Hz)') : statusSub,
            displayAccent: hasAc ? '#22d3ee' : '#94a3b8',
          };
          break;
        }
        case 'thermometer': {
          const [tx, tz] = getItemXZ(it);
          let heatRise = 0;
          items.forEach((src) => {
            if (
              src.kind !== 'heater_coil' &&
              src.kind !== 'bulb' &&
              src.kind !== 'resistor_box' &&
              src.kind !== 'potentiometer'
            )
              return;
            const sComp = circuitAnalysis.compByItemId.get(src.id);
            if (!sComp?.closed || !sComp.coreMemberIds.has(src.id)) return;
            const [sx, sz] = getItemXZ(src);
            const dist = Math.max(0.85, Math.hypot(tx - sx, tz - sz));
            if (dist < 4.5) {
              const factor = src.kind === 'heater_coil' ? 1.8 : 0.75;
              heatRise += (sComp.powerW * factor) / (dist * dist);
            }
          });
          const tempC = Math.min(220, 25 + heatRise);
          map[it.id] = {
            displayValue: `${tempC.toFixed(1)} °C`,
            displaySub: heatRise > 1.5 ? 'HEATING UP' : 'AMBIENT 25°C',
            displayAccent: heatRise > 8 ? '#ef4444' : heatRise > 1.5 ? '#fb923c' : '#94a3b8',
          };
          break;
        }
        case 'electrometer': {
          const qNc = electrometerCharges[it.id] ?? 0;
          map[it.id] = {
            displayValue: `${qNc > 0 ? '+' : ''}${qNc.toFixed(1)} nC`,
            displaySub: Math.abs(qNc) > 0.4 ? (qNc > 0 ? '+ CHARGE' : '− CHARGE') : 'BRING CHARGED ROD',
            displayAccent: qNc > 0.4 ? '#f87171' : qNc < -0.4 ? '#38bdf8' : '#c084fc',
          };
          break;
        }
        case 'spectrometer': {
          const [tx, tz] = getItemXZ(it);
          let nearestDist = 5.5;
          let detectedNm = 0;
          let labelSub = 'ALIGN LIGHT';
          items.forEach((src) => {
            if (!running) return;
            const [sx, sz] = getItemXZ(src);
            const d = Math.hypot(tx - sx, tz - sz);
            if (d > nearestDist) return;
            if (src.kind === 'laser_pointer' && src.value > 0) {
              nearestDist = d;
              detectedNm = 632;
              labelSub = 'He-Ne LASER';
            } else if (src.kind === 'spectrum_tube') {
              nearestDist = d;
              detectedNm = 486;
              labelSub = 'H2 BALMER';
            } else if (src.kind === 'color_filter') {
              nearestDist = d;
              detectedNm = src.value === 1 ? 650 : src.value === 2 ? 532 : 435;
              labelSub = src.value === 1 ? 'RED BAND' : src.value === 2 ? 'GREEN BAND' : 'VIOLET BAND';
            }
          });
          map[it.id] = {
            displayValue: detectedNm > 0 ? `${detectedNm} nm` : `${Math.round(it.value)} nm`,
            displaySub: detectedNm > 0 ? labelSub : 'STANDBY',
            displayAccent:
              detectedNm >= 600
                ? '#f87171'
                : detectedNm >= 500
                  ? '#4ade80'
                  : detectedNm > 0
                    ? '#c084fc'
                    : '#94a3b8',
          };
          break;
        }
        case 'geiger_counter': {
          const [gx, gz] = getItemXZ(it);
          let cpm = running ? 18 : 0; // Background radiation when running
          let shieldNote = running ? 'BACKGROUND' : 'PAUSED';
          if (running) {
            const shields = items.filter((s) => s.kind === 'radiation_shield');
            items.forEach((src) => {
              if (src.kind !== 'radioactive_source') return;
              const [sx, sz] = getItemXZ(src);
              const d = Math.max(0.7, Math.hypot(gx - sx, gz - sz));
              if (d < 5.5) {
                const base = src.value === 1 ? 920 : src.value === 2 ? 680 : 540;
                let factor = 1 / (d * d * 0.45 + 0.55);
                const nearShield = shields.find((sh) => {
                  const [shx, shz] = getItemXZ(sh);
                  const dMid = Math.hypot(shx - (gx + sx) / 2, shz - (gz + sz) / 2);
                  return dMid < 1.8 || Math.hypot(shx - gx, shz - gz) < 1.6;
                });
                if (nearShield) {
                  if (src.value === 1) factor *= 0.02; // Paper/Al/Lead stops alpha
                  else if (src.value === 2) factor *= nearShield.value >= 2 ? 0.04 : 0.72; // Al/Lead stops beta
                  else factor *= nearShield.value >= 3 ? 0.16 : 0.85; // Lead attenuates gamma
                  shieldNote = nearShield.value === 1 ? 'PAPER SHIELD' : nearShield.value === 2 ? 'AL SHIELD' : 'LEAD SHIELD';
                } else {
                  shieldNote = src.value === 1 ? 'ALPHA α' : src.value === 2 ? 'BETA β' : 'GAMMA γ';
                }
                cpm += base * factor;
              }
            });
          }
          map[it.id] = {
            displayValue: `${Math.round(cpm)} CPM`,
            displaySub: shieldNote,
            displayAccent: cpm > 250 ? '#ef4444' : cpm > 60 ? '#facc15' : '#94a3b8',
          };
          break;
        }
        case 'oscilloscope':
          map[it.id] = {
            displayValue: activeHere && comp?.isAc ? `${comp.freqHz.toFixed(0)} Hz` : `${it.value} Hz`,
            displaySub: activeHere ? `${V.toFixed(1)}V · ${I.toFixed(2)}A` : statusSub,
          };
          break;
        case 'lux_meter': {
          const boost = lightBoosts[it.id] ?? 0;
          const lx = Math.round(it.value + boost * 650);
          map[it.id] = {
            displayValue: `${lx} lx`,
            displaySub: boost > 0.1 ? 'LIGHT DETECTED' : 'AMBIENT',
            lightFactor: THREE.MathUtils.clamp(lx / 900, 0.1, 1),
          };
          break;
        }
        case 'bulb':
        case 'led_diode':
          map[it.id] = {
            bulbGlow: activeHere ? THREE.MathUtils.clamp(I / 1.1, 0.25, 2.0) : 0,
            circuitClosed: activeHere,
          };
          break;
        case 'neon_lamp':
          map[it.id] = {
            bulbGlow: activeHere ? THREE.MathUtils.clamp(I * 1.8 + (V >= 12 ? 0.5 : 0), 0.35, 2.0) : 0,
            circuitClosed: activeHere,
          };
          break;
        case 'spark_gap':
          map[it.id] = {
            bulbGlow: activeHere && V >= 500 ? THREE.MathUtils.clamp(V / 2500, 0.6, 2.0) : 0,
            circuitClosed: activeHere && V >= 500,
          };
          break;
        case 'dc_motor':
        case 'fan_load':
          map[it.id] = {
            motorSpeed: activeHere ? THREE.MathUtils.clamp(I * 5.2, 2.0, 22) : 0,
            circuitClosed: activeHere,
          };
          break;
        case 'buzzer':
          map[it.id] = {
            buzzerActive: activeHere && I > 0.05,
            circuitClosed: activeHere,
          };
          break;
        case 'heater_coil':
          map[it.id] = {
            heatGlow: activeHere ? THREE.MathUtils.clamp((I * I * it.value) / 14, 0.15, 2.0) : 0,
            circuitClosed: activeHere,
          };
          break;
        case 'fuse_holder':
          map[it.id] = {
            circuitClosed: !blown,
            displaySub: blown ? 'BLOWN!' : `MAX ${it.value}A`,
          };
          break;
        case 'solenoid':
        case 'electromagnet':
        case 'earth_inductor': {
          const hasPulse = Math.abs(inducedPulses[it.id] ?? 0) > 5;
          map[it.id] = {
            fieldActive: (activeHere && I > 0.05) || hasPulse,
            circuitClosed: activeHere,
          };
          break;
        }
        case 'pickup_coil':
          map[it.id] = {
            fieldActive: Math.abs(inducedPulses[it.id] ?? 0) > 5,
          };
          break;
        case 'compass':
        case 'magnetic_dip_needle': {
          const m = magnetismData.anglesById[it.id];
          map[it.id] = {
            compassAngleRad: m ? m.rad : 0,
          };
          break;
        }
        case 'iron_filings': {
          const m = magnetismData.anglesById[it.id];
          map[it.id] = {
            ironAngleRad: m ? m.rad : 0,
          };
          break;
        }
        case 'electroscope':
          map[it.id] = {
            leafAngleDeg: electroscopeAngles[it.id] ?? it.value,
          };
          break;
        case 'pith_balls':
          map[it.id] = {
            leafAngleDeg: pithAngles[it.id] ?? it.value,
          };
          break;
        case 'capacitor':
        case 'capacitor_bank':
        case 'parallel_plate_cap': {
          const vc = capVoltages[it.id] ?? 0;
          map[it.id] = {
            displayValue: `${vc.toFixed(1)} V`,
            displaySub: comp?.dischargeMode ? 'DISCHARGING' : activeHere ? 'CHARGING' : 'CAP',
          };
          break;
        }
        default:
          break;
      }
    });

    return map;
  }, [items, customWires, circuitAnalysis, running, lightBoosts, inducedPulses, magnetismData, electroscopeAngles, electrometerCharges, pithAngles, capVoltages, itemById]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return INSTRUMENT_CATALOG.filter((item) => {
      const isGrade6 = item.chapterRef.includes('السادس');
      if (gradeFilter === 'grade6' && !isGrade6) return false;
      if (gradeFilter === 'grade3' && isGrade6) return false;
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          item.shortLabel.toLowerCase().includes(q) ||
          item.categoryLabel.toLowerCase().includes(q) ||
          item.chapterRef.toLowerCase().includes(q)
        );
      }
      if (categoryFilter === 'wires') return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      return true;
    });
  }, [categoryFilter, gradeFilter, searchQuery]);

  const handleDropIntoSlot = (slot: BenchSlot) => {
    if (!armedKind) return;
    const spec = INSTRUMENT_MAP[armedKind];
    const occupied = occupiedSlots.has(slot.index);
    const offset = occupied ? (items.length % 5) * 0.25 : 0;
    const nextItem: PlacedInstrument = {
      id: `inst-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      kind: armedKind,
      slotIndex: slot.index,
      x: freeMove || occupied ? THREE.MathUtils.clamp(slot.x + offset, -5.0, 5.0) : slot.x,
      z: freeMove || occupied ? THREE.MathUtils.clamp(slot.z + offset, -2.85, 2.85) : slot.z,
      rotationY: 0,
      value: spec.defaultValue,
    };
    onChangeItems([...items, nextItem]);
    setSelectedId(nextItem.id);
    setArmedKind(null);
  };

  const handleDropKindAtPoint = (kind: InstrumentKind, x: number, z: number) => {
    const spec = INSTRUMENT_MAP[kind];
    if (!spec) return;
    const nx = THREE.MathUtils.clamp(freeMove ? x : Math.round(x * 2) / 2, -5.0, 5.0);
    const nz = THREE.MathUtils.clamp(freeMove ? z : Math.round(z * 2) / 2, -2.85, 2.85);
    const fallbackSlot = BENCH_SLOTS.findIndex((s) => !occupiedSlots.has(s.index));
    const nextItem: PlacedInstrument = {
      id: `inst-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      kind,
      slotIndex: fallbackSlot >= 0 ? fallbackSlot : 0,
      x: nx,
      z: nz,
      rotationY: 0,
      value: spec.defaultValue,
    };
    onChangeItems([...items, nextItem]);
    setSelectedId(nextItem.id);
    setArmedKind(null);
    setWireMode(false);
    setWireStartId(null);
  };

  const handlePlaceAtPoint = (x: number, z: number) => {
    if (!armedKind) return;
    handleDropKindAtPoint(armedKind, x, z);
  };

  const handleMoveItem = (id: string, x: number, z: number) => {
    onChangeItems(items.map((it) => (it.id === id ? { ...it, x, z } : it)));
  };

  const handleStartDragItem = (
    inst: PlacedInstrument,
    point: THREE.Vector3,
    clientX = 0,
    clientY = 0
  ) => {
    if (wireMode || armedKind) {
      handleInstrumentClick(inst);
      return;
    }
    if (orbitCtrlRef.current) orbitCtrlRef.current.enabled = false;
    const [ix, iz] = getItemXZ(inst);
    dragSessionRef.current = {
      id: inst.id,
      offsetX: ix - point.x,
      offsetZ: iz - point.z,
      startX: ix,
      startZ: iz,
      startClientX: clientX,
      startClientY: clientY,
      moved: false,
    };
    setIsDraggingItem(true);
    setSelectedId(inst.id);
  };

  const handleEndDragItem = (id: string, moved: boolean) => {
    if (orbitCtrlRef.current) orbitCtrlRef.current.enabled = true;
    setIsDraggingItem(false);
    if (!moved) {
      const inst = items.find((i) => i.id === id);
      if (inst && TOGGLE_KINDS.has(inst.kind)) {
        toggleItemState(inst);
      }
    }
  };

  const handleDuplicateSelected = () => {
    if (!selectedItem) return;
    const [sx, sz] = getItemXZ(selectedItem);
    const nextItem: PlacedInstrument = {
      ...selectedItem,
      id: `inst-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      x: THREE.MathUtils.clamp(sx + 0.85, -5.0, 5.0),
      z: THREE.MathUtils.clamp(sz + 0.65, -2.85, 2.85),
    };
    onChangeItems([...items, nextItem]);
    setSelectedId(nextItem.id);
  };

  const toggleItemState = (target: PlacedInstrument) => {
    onChangeItems(
      items.map((it) => {
        if (it.id !== target.id) return it;
        if (it.kind === 'switch_3way') {
          const next = it.value >= 1 ? 0 : it.value === 0 ? -1 : 1;
          return { ...it, value: next };
        }
        return { ...it, value: it.value > 0 ? 0 : 1 };
      })
    );
  };

  const handleInstrumentClick = (inst: PlacedInstrument) => {
    if (wireMode) {
      if (!wireStartId) {
        setWireStartId(inst.id);
        return;
      }
      if (wireStartId === inst.id) {
        setWireStartId(null);
        return;
      }
      const term: WireTerminal = activeWireOpt.terminal;
      // Avoid creating an identical duplicate wire on the exact same terminals
      const exists = customWires.some(
        (w) =>
          w.fromTerminal === term &&
          w.toTerminal === term &&
          ((w.fromId === wireStartId && w.toId === inst.id) ||
            (w.fromId === inst.id && w.toId === wireStartId))
      );
      if (!exists) {
        const nextWire: CustomWire = {
          id: `wire-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          fromId: wireStartId,
          toId: inst.id,
          fromTerminal: term,
          toTerminal: term,
          color: activeWireOpt.hex,
          animated: true,
        };
        setCustomWires((prev) => [...prev, nextWire]);
      }
      setWireStartId(null);
      return;
    }

    setSelectedId(inst.id);
    // Direct intuitive click toggles switches, push buttons, breaker, diode, and laser immediately
    if (TOGGLE_KINDS.has(inst.kind)) {
      toggleItemState(inst);
    }
  };

  const handleRotateSelected = () => {
    if (!selectedId) return;
    onChangeItems(
      items.map((it) =>
        it.id === selectedId ? { ...it, rotationY: it.rotationY + Math.PI / 4 } : it
      )
    );
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    onChangeItems(items.filter((it) => it.id !== selectedId));
    setCustomWires((prev) => prev.filter((w) => w.fromId !== selectedId && w.toId !== selectedId));
    setSelectedId(null);
  };

  const handleAddCompanion = (companionKind: InstrumentKind) => {
    if (!selectedItem) return;
    const spec = INSTRUMENT_MAP[companionKind];
    if (!spec) return;
    const [sx, sz] = getItemXZ(selectedItem);
    const candidateOffsets: [number, number][] = [
      [1.85, 0],
      [-1.85, 0],
      [0, 1.55],
      [0, -1.55],
      [1.75, 1.35],
      [-1.75, 1.35],
      [1.75, -1.35],
      [-1.75, -1.35],
      [2.6, 0.4],
      [-2.6, 0.4],
    ];
    let bestX = THREE.MathUtils.clamp(sx + 1.8, -4.85, 4.85);
    let bestZ = THREE.MathUtils.clamp(sz, -2.65, 2.65);
    for (const [ox, oz] of candidateOffsets) {
      const cx = THREE.MathUtils.clamp(sx + ox, -4.85, 4.85);
      const cz = THREE.MathUtils.clamp(sz + oz, -2.65, 2.65);
      const collides = items.some((it) => {
        const [ix, iz] = getItemXZ(it);
        return Math.hypot(ix - cx, iz - cz) < 1.15;
      });
      if (!collides) {
        bestX = cx;
        bestZ = cz;
        break;
      }
    }
    const fallbackSlot = BENCH_SLOTS.findIndex((s) => !occupiedSlots.has(s.index));
    const nextItem: PlacedInstrument = {
      id: `inst-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      kind: companionKind,
      slotIndex: fallbackSlot >= 0 ? fallbackSlot : 0,
      x: Number(bestX.toFixed(2)),
      z: Number(bestZ.toFixed(2)),
      rotationY: 0,
      value: spec.defaultValue,
    };
    onChangeItems([...items, nextItem]);
    setSelectedId(nextItem.id);
    setArmedKind(null);
  };

  const handleClearTable = () => {
    onChangeItems([]);
    setCustomWires([]);
    setSelectedId(null);
    setArmedKind(null);
    setWireStartId(null);
    setWireMode(false);
    setInducedPulses({});
    prevCoilFluxRef.current = {};
  };

  // Instruments that belong in an electric circuit (excludes purely optical/electrostatic/magnet items)
  const circuitItems = useMemo(
    () =>
      items.filter((it) => {
        const cat = INSTRUMENT_MAP[it.kind]?.category;
        return (
          cat === 'power' ||
          cat === 'meters' ||
          cat === 'circuit' ||
          it.kind === 'solenoid' ||
          it.kind === 'electromagnet' ||
          it.kind === 'pickup_coil' ||
          it.kind === 'earth_inductor' ||
          it.kind === 'solar_panel' ||
          it.kind === 'wind_turbine' ||
          it.kind === 'hydro_turbine'
        );
      }),
    [items]
  );

  // Live Circuit Diagnostics for the student repair panel
  const circuitDiagnostics = useMemo(() => {
    const issues: {
      id: string;
      text: string;
      fixLabel?: string;
      onFix?: () => void;
    }[] = [];

    if (circuitItems.length === 0) {
      return { issues, healthy: false, hasCircuit: false };
    }

    const sources = circuitItems.filter((it) => POWER_SOURCE_KINDS.has(it.kind));
    if (sources.length === 0) {
      issues.push({
        id: 'no-source',
        text: 'لا يوجد مصدر جهد (أضف مجهّز DC أو بطارية).',
      });
    }

    if (!running) {
      issues.push({
        id: 'paused',
        text: 'المحاكاة متوقفة مؤقتاً — اضغط تشغيل لبدء سريان التيار.',
        fixLabel: 'تشغيل',
        onFix: () => onToggleRunning?.(),
      });
    }

    circuitItems.forEach((it) => {
      if (isSwitchOpen(it)) {
        const name = INSTRUMENT_MAP[it.kind].shortLabel;
        issues.push({
          id: `sw-${it.id}`,
          text: `${name} مفصول ويمنع مرور التيار (0.00 A).`,
          fixLabel: 'تشغيل',
          onFix: () =>
            onChangeItems(
              items.map((x) => (x.id === it.id ? { ...x, value: 1 } : x))
            ),
        });
      }
    });

    circuitAnalysis.blownFuseIds.forEach((fid) => {
      const fItem = itemById.get(fid);
      if (!fItem) return;
      issues.push({
        id: `fuse-${fid}`,
        text: `انصهر فاصم الأمان لأن التيار تجاوز ${fItem.value} A.`,
        fixLabel: 'استبدال',
        onFix: () =>
          onChangeItems(
            items.map((x) => (x.id === fid ? { ...x, value: Math.max(10, x.value + 5) } : x))
          ),
      });
    });

    // Check wire count per circuit device
    const wireDegree = new Map<string, number>();
    circuitItems.forEach((it) => wireDegree.set(it.id, 0));
    customWires.forEach((w) => {
      if (wireDegree.has(w.fromId)) wireDegree.set(w.fromId, (wireDegree.get(w.fromId) ?? 0) + 1);
      if (wireDegree.has(w.toId)) wireDegree.set(w.toId, (wireDegree.get(w.toId) ?? 0) + 1);
    });

    const unwired = circuitItems.filter((it) => (wireDegree.get(it.id) ?? 0) === 0);
    if (unwired.length > 0) {
      issues.push({
        id: 'unwired',
        text: `أدوات غير موصولة بالأسلاك: ${unwired.map((u) => INSTRUMENT_MAP[u.kind].shortLabel).join('، ')}.`,
      });
    }

    const dangling = circuitItems.filter((it) => (wireDegree.get(it.id) ?? 0) === 1);
    if (dangling.length > 0 && !circuitAnalysis.primaryComp?.closed) {
      issues.push({
        id: 'dangling',
        text: `مسار مفتوح عند: ${dangling.map((d) => INSTRUMENT_MAP[d.kind].shortLabel).join('، ')} — اربط السلك الثاني لإغلاق الحلقة.`,
      });
    } else if (dangling.length > 0) {
      issues.push({
        id: 'dangling-meter',
        text: `موصول بسلك واحد فقط (لا يعمل): ${dangling.map((d) => INSTRUMENT_MAP[d.kind].shortLabel).join('، ')}.`,
      });
    }

    if (circuitAnalysis.primaryComp?.missingPolarity === 'neg') {
      issues.push({
        id: 'missing-neg',
        text: 'موصول بالسلك الموجب (+ أحمر) فقط — ناقص السلك السالب (− أزرق) ولن تعمل الدارة (0.00 A).',
      });
    } else if (circuitAnalysis.primaryComp?.missingPolarity === 'pos') {
      issues.push({
        id: 'missing-pos',
        text: 'موصول بالسلك السالب (− أزرق) فقط — ناقص السلك الموجب (+ أحمر) ولن تعمل الدارة (0.00 A).',
      });
    }

    const healthy = Boolean(circuitAnalysis.primaryComp?.closed && circuitAnalysis.primaryComp.currentA > 0.005 && issues.length === 0);
    return { issues, healthy, hasCircuit: true };
  }, [circuitItems, items, customWires, circuitAnalysis, running, itemById, onChangeItems, onToggleRunning]);

  // Identify the EXACT single missing wire to complete or repair the circuit
  const missingWireHint = useMemo((): {
    fromId: string;
    toId: string;
    fromTerminal: WireTerminal;
    toTerminal: WireTerminal;
    color: string;
    label: string;
  } | null => {
    if (circuitItems.length < 2) return null;
    if (circuitAnalysis.primaryComp?.closed && circuitDiagnostics.issues.every((i) => i.id !== 'dangling-meter' && i.id !== 'unwired')) {
      return null;
    }

    const deg = new Map<string, number>();
    circuitItems.forEach((it) => deg.set(it.id, 0));
    customWires.forEach((w) => {
      if (deg.has(w.fromId)) deg.set(w.fromId, (deg.get(w.fromId) ?? 0) + 1);
      if (deg.has(w.toId)) deg.set(w.toId, (deg.get(w.toId) ?? 0) + 1);
    });

    const isAlreadyDirectlyLinked = (aId: string, bId: string, term: WireTerminal) =>
      customWires.some(
        (w) =>
          w.fromTerminal === term &&
          w.toTerminal === term &&
          ((w.fromId === aId && w.toId === bId) || (w.fromId === bId && w.toId === aId))
      );

    const sources = circuitItems.filter((it) => POWER_SOURCE_KINDS.has(it.kind));
    const dangling = circuitItems.filter((it) => (deg.get(it.id) ?? 0) === 1);
    const unwired = circuitItems.filter((it) => (deg.get(it.id) ?? 0) === 0);

    // Case 0: Loop is wired with ONLY ONE polarity (all red + OR all blue −) -> guide the exact missing opposite wire!
    const missingPol = circuitAnalysis.primaryComp?.missingPolarity;
    if (missingPol && sources.length > 0 && unwired.length === 0) {
      const src = sources[0];
      const other = circuitItems.find((it) => it.id !== src.id && !POWER_SOURCE_KINDS.has(it.kind)) || circuitItems.find((it) => it.id !== src.id);
      if (other && !isAlreadyDirectlyLinked(other.id, src.id, missingPol)) {
        const isBlue = missingPol === 'neg';
        return {
          fromId: other.id,
          toId: src.id,
          fromTerminal: missingPol,
          toTerminal: missingPol,
          color: isBlue ? '#2563eb' : '#ef4444',
          label: `السلك الناقص: (${INSTRUMENT_MAP[other.kind].shortLabel}) ← (${INSTRUMENT_MAP[src.kind].shortLabel}) ${isBlue ? 'أزرق (−)' : 'أحمر (+)'}`,
        };
      }
    }

    // Case 1: Two open ends in an open chain (e.g., PSU -> Switch -> Ammeter -> Bulb) -> ONE opposite-polarity return wire closes the entire circuit!
    if (dangling.length >= 2) {
      const a = dangling.find((d) => !POWER_SOURCE_KINDS.has(d.kind)) || dangling[dangling.length - 1];
      const b = dangling.find((d) => d.id !== a.id && POWER_SOURCE_KINDS.has(d.kind)) || dangling.find((d) => d.id !== a.id)!;
      const srcHasPos = customWires.some(
        (w) => (w.fromId === b.id && w.fromTerminal === 'pos') || (w.toId === b.id && w.toTerminal === 'pos')
      );
      const srcHasNeg = customWires.some(
        (w) => (w.fromId === b.id && w.fromTerminal === 'neg') || (w.toId === b.id && w.toTerminal === 'neg')
      );
      const term: WireTerminal = srcHasPos && !srcHasNeg ? 'neg' : !srcHasPos && srcHasNeg ? 'pos' : 'neg';
      const useBlue = term === 'neg';
      if (!isAlreadyDirectlyLinked(a.id, b.id, term)) {
        return {
          fromId: a.id,
          toId: b.id,
          fromTerminal: term,
          toTerminal: term,
          color: useBlue ? '#2563eb' : '#ef4444',
          label: `السلك الناقص: (${INSTRUMENT_MAP[a.kind].shortLabel}) ← (${INSTRUMENT_MAP[b.kind].shortLabel}) ${useBlue ? 'أزرق (−)' : 'أحمر (+)'}`,
        };
      }
    }

    // Case 2: One dangling node + at least one unwired node -> connect them next!
    if (dangling.length >= 1 && unwired.length >= 1) {
      const a = dangling[0];
      const b = unwired[0];
      return {
        fromId: a.id,
        toId: b.id,
        fromTerminal: 'pos',
        toTerminal: 'pos',
        color: '#ef4444',
        label: `السلك الناقص: (${INSTRUMENT_MAP[a.kind].shortLabel}) ← (${INSTRUMENT_MAP[b.kind].shortLabel}) أحمر (+)`,
      };
    }

    // Case 3: Fresh unwired instruments -> start from power source (+) to the next item
    if (unwired.length >= 2) {
      const a = sources.find((s) => (deg.get(s.id) ?? 0) === 0) || unwired[0];
      const b = unwired.find((u) => u.id !== a.id)!;
      return {
        fromId: a.id,
        toId: b.id,
        fromTerminal: 'pos',
        toTerminal: 'pos',
        color: '#ef4444',
        label: `ابدأ بربط: (${INSTRUMENT_MAP[a.kind].shortLabel}) ← (${INSTRUMENT_MAP[b.kind].shortLabel}) أحمر (+)`,
      };
    }

    // Case 4: Single leftover unwired device alongside an already wired source/loop
    if (unwired.length === 1 && circuitItems.length >= 2) {
      const a = unwired[0];
      const b = sources[0] || circuitItems.find((it) => it.id !== a.id)!;
      return {
        fromId: b.id,
        toId: a.id,
        fromTerminal: 'pos',
        toTerminal: 'pos',
        color: '#ef4444',
        label: `أضف سلكاً لـ: (${INSTRUMENT_MAP[b.kind].shortLabel}) ← (${INSTRUMENT_MAP[a.kind].shortLabel}) أحمر (+)`,
      };
    }

    // Case 5: Single dangling device -> close back to the power source with blue (−)
    if (dangling.length === 1) {
      const a = dangling[0];
      const b = sources.find((s) => s.id !== a.id) || circuitItems.find((it) => it.id !== a.id)!;
      const term: WireTerminal = 'neg';
      if (!isAlreadyDirectlyLinked(a.id, b.id, term)) {
        return {
          fromId: a.id,
          toId: b.id,
          fromTerminal: term,
          toTerminal: term,
          color: '#2563eb',
          label: `أغلق المسار: (${INSTRUMENT_MAP[a.kind].shortLabel}) ← (${INSTRUMENT_MAP[b.kind].shortLabel}) أزرق (−)`,
        };
      }
    }

    return null;
  }, [circuitItems, customWires, circuitAnalysis.primaryComp?.closed, circuitAnalysis.primaryComp?.missingPolarity, circuitDiagnostics.issues]);

  // Connect ONLY the single missing wire (preserving every other wire the student already placed!)
  const handleConnectSingleMissingWire = () => {
    if (!missingWireHint) return;
    const nextWire: CustomWire = {
      id: `fix-wire-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      fromId: missingWireHint.fromId,
      toId: missingWireHint.toId,
      fromTerminal: missingWireHint.fromTerminal,
      toTerminal: missingWireHint.toTerminal,
      color: missingWireHint.color,
      animated: true,
    };
    setCustomWires((prev) => [...prev, nextWire]);
    setWireStartId(null);
  };

  // One-tap Auto-Repair: closes open switches, unpauses, lifts blown fuse, and wires placed circuit items into a proper red (+)/blue (−) closed loop
  const handleAutoRepairCircuit = () => {
    if (circuitItems.length < 2) return;
    const fixedItems = items.map((it) => {
      if (isSwitchOpen(it)) return { ...it, value: 1 };
      if (circuitAnalysis.blownFuseIds.has(it.id)) return { ...it, value: Math.max(10, it.value + 5) };
      return it;
    });
    onChangeItems(fixedItems);
    if (!running && onToggleRunning) onToggleRunning();

    // Order loop starting from a power source
    const ordered = [...circuitItems].sort((a, b) => {
      const aSrc = POWER_SOURCE_KINDS.has(a.kind) ? 0 : 1;
      const bSrc = POWER_SOURCE_KINDS.has(b.kind) ? 0 : 1;
      return aSrc - bSrc;
    });

    const newWires: CustomWire[] = [];
    const now = Date.now();
    for (let i = 0; i < ordered.length; i++) {
      const from = ordered[i];
      const to = ordered[(i + 1) % ordered.length];
      const isReturn = i === ordered.length - 1;
      newWires.push({
        id: `auto-wire-${now}-${i}`,
        fromId: from.id,
        toId: to.id,
        fromTerminal: isReturn ? 'neg' : 'pos',
        toTerminal: isReturn ? 'neg' : 'pos',
        color: isReturn ? '#2563eb' : '#ef4444',
        animated: true,
      });
    }
    setCustomWires(newWires);
    setWireMode(false);
    setWireStartId(null);
  };

  // Optional Broken-Circuit Repair Challenges (only loaded when student clicks!)
  const loadRepairChallenge = (challenge: 'switch_wire' | 'unwired_ohm' | 'blown_fuse') => {
    const t = Date.now();
    setSelectedId(null);
    setArmedKind(null);
    setWireStartId(null);
    setWireMode(true);
    setSelectedWireOptIdx(1); // Start on blue (−) return wire for quick intuitive repair!

    if (challenge === 'switch_wire') {
      const psu: PlacedInstrument = { id: `c-psu-${t}`, kind: 'psu', slotIndex: 5, rotationY: 0, value: 12 };
      const sw: PlacedInstrument = { id: `c-sw-${t}`, kind: 'knife_switch', slotIndex: 6, rotationY: 0, value: 0 };
      const amm: PlacedInstrument = { id: `c-amm-${t}`, kind: 'ammeter', slotIndex: 7, rotationY: 0, value: 0 };
      const bulb: PlacedInstrument = { id: `c-bulb-${t}`, kind: 'bulb', slotIndex: 8, rotationY: 0, value: 6 };
      onChangeItems([psu, sw, amm, bulb]);
      setCustomWires([
        { id: `cw-1-${t}`, fromId: psu.id, toId: sw.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `cw-2-${t}`, fromId: sw.id, toId: amm.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `cw-3-${t}`, fromId: amm.id, toId: bulb.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
      ]);
      // Missing: turn ON switch + connect blue (−) wire from Bulb to PSU!
    } else if (challenge === 'unwired_ohm') {
      const psu: PlacedInstrument = { id: `c-psu-${t}`, kind: 'psu', slotIndex: 6, rotationY: 0, value: 10 };
      const amm: PlacedInstrument = { id: `c-amm-${t}`, kind: 'ammeter', slotIndex: 7, rotationY: 0, value: 0 };
      const res: PlacedInstrument = { id: `c-res-${t}`, kind: 'resistor_box', slotIndex: 8, rotationY: 0, value: 10 };
      onChangeItems([psu, amm, res]);
      setCustomWires([]);
      setSelectedWireOptIdx(0); // Start on red (+) wire
    } else {
      const bat: PlacedInstrument = { id: `c-bat-${t}`, kind: 'car_battery', slotIndex: 5, rotationY: 0, value: 12 };
      const fuse: PlacedInstrument = { id: `c-fuse-${t}`, kind: 'fuse_holder', slotIndex: 6, rotationY: 0, value: 1 };
      const amm: PlacedInstrument = { id: `c-amm-${t}`, kind: 'ammeter', slotIndex: 7, rotationY: 0, value: 0 };
      const heat: PlacedInstrument = { id: `c-heat-${t}`, kind: 'heater_coil', slotIndex: 8, rotationY: 0, value: 8 };
      onChangeItems([bat, fuse, amm, heat]);
      setCustomWires([
        { id: `cw-1-${t}`, fromId: bat.id, toId: fuse.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `cw-2-${t}`, fromId: fuse.id, toId: amm.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `cw-3-${t}`, fromId: amm.id, toId: heat.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `cw-4-${t}`, fromId: heat.id, toId: bat.id, fromTerminal: 'neg', toTerminal: 'neg', color: '#2563eb', animated: true },
      ]);
      setWireMode(false);
    }
    setRepairOpen(true);
  };

  // Ready-wired Teacher Demo Presets — one click loads a live working showcase circuit!
  const loadDemoPreset = (preset: 'ohm_live' | 'series_lamps' | 'parallel_lamps' | 'capacitor_rc' | 'magnet_coil') => {
    const t = Date.now();
    setSelectedId(null);
    setArmedKind(null);
    setWireMode(false);
    setWireStartId(null);
    setRepairOpen(false);
    setPresetsOpen(false);

    if (preset === 'ohm_live') {
      const psu: PlacedInstrument = { id: `p-psu-${t}`, kind: 'psu', slotIndex: 5, rotationY: 0, value: 12, x: -3.2, z: 0.7 };
      const sw: PlacedInstrument = { id: `p-sw-${t}`, kind: 'knife_switch', slotIndex: 6, rotationY: 0, value: 1, x: -1.35, z: 1.45 };
      const amm: PlacedInstrument = { id: `p-amm-${t}`, kind: 'ammeter', slotIndex: 7, rotationY: 0, value: 0, x: 0.4, z: -0.95 };
      const res: PlacedInstrument = { id: `p-res-${t}`, kind: 'resistor_box', slotIndex: 8, rotationY: 0, value: 12, x: 2.35, z: 0.35 };
      const volt: PlacedInstrument = { id: `p-volt-${t}`, kind: 'voltmeter', slotIndex: 4, rotationY: 0, value: 0, x: 2.35, z: -1.65 };
      onChangeItems([psu, sw, amm, res, volt]);
      setCustomWires([
        { id: `pw-1-${t}`, fromId: psu.id, toId: sw.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-2-${t}`, fromId: sw.id, toId: amm.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-3-${t}`, fromId: amm.id, toId: res.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-4-${t}`, fromId: res.id, toId: psu.id, fromTerminal: 'neg', toTerminal: 'neg', color: '#2563eb', animated: true },
        { id: `pw-5-${t}`, fromId: res.id, toId: volt.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-6-${t}`, fromId: volt.id, toId: res.id, fromTerminal: 'neg', toTerminal: 'neg', color: '#2563eb', animated: true },
      ]);
      if (!running && onToggleRunning) onToggleRunning();
    } else if (preset === 'series_lamps') {
      const bat: PlacedInstrument = { id: `p-bat-${t}`, kind: 'car_battery', slotIndex: 5, rotationY: 0, value: 12, x: -3.2, z: 0.3 };
      const sw: PlacedInstrument = { id: `p-sw-${t}`, kind: 'knife_switch', slotIndex: 6, rotationY: 0, value: 1, x: -1.35, z: 1.55 };
      const amm: PlacedInstrument = { id: `p-amm-${t}`, kind: 'ammeter', slotIndex: 7, rotationY: 0, value: 0, x: -0.95, z: -1.1 };
      const b1: PlacedInstrument = { id: `p-b1-${t}`, kind: 'bulb', slotIndex: 8, rotationY: 0, value: 6, x: 1.15, z: -0.8 };
      const b2: PlacedInstrument = { id: `p-b2-${t}`, kind: 'bulb', slotIndex: 9, rotationY: 0, value: 6, x: 2.95, z: 0.75 };
      onChangeItems([bat, sw, amm, b1, b2]);
      setCustomWires([
        { id: `pw-1-${t}`, fromId: bat.id, toId: sw.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-2-${t}`, fromId: sw.id, toId: amm.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-3-${t}`, fromId: amm.id, toId: b1.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-4-${t}`, fromId: b1.id, toId: b2.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-5-${t}`, fromId: b2.id, toId: bat.id, fromTerminal: 'neg', toTerminal: 'neg', color: '#2563eb', animated: true },
      ]);
      if (!running && onToggleRunning) onToggleRunning();
    } else if (preset === 'parallel_lamps') {
      const bat: PlacedInstrument = { id: `p-bat-${t}`, kind: 'car_battery', slotIndex: 5, rotationY: 0, value: 12, x: -3.0, z: 0.1 };
      const b1: PlacedInstrument = { id: `p-b1-${t}`, kind: 'bulb', slotIndex: 6, rotationY: 0, value: 6, x: 0.55, z: -1.35 };
      const b2: PlacedInstrument = { id: `p-b2-${t}`, kind: 'bulb', slotIndex: 7, rotationY: 0, value: 6, x: 0.55, z: 1.45 };
      const volt: PlacedInstrument = { id: `p-volt-${t}`, kind: 'voltmeter', slotIndex: 8, rotationY: 0, value: 0, x: 3.1, z: 0.1 };
      onChangeItems([bat, b1, b2, volt]);
      setCustomWires([
        { id: `pw-1-${t}`, fromId: bat.id, toId: b1.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-2-${t}`, fromId: b1.id, toId: bat.id, fromTerminal: 'neg', toTerminal: 'neg', color: '#2563eb', animated: true },
        { id: `pw-3-${t}`, fromId: bat.id, toId: b2.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-4-${t}`, fromId: b2.id, toId: bat.id, fromTerminal: 'neg', toTerminal: 'neg', color: '#2563eb', animated: true },
        { id: `pw-5-${t}`, fromId: b1.id, toId: volt.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-6-${t}`, fromId: volt.id, toId: b1.id, fromTerminal: 'neg', toTerminal: 'neg', color: '#2563eb', animated: true },
      ]);
      if (!running && onToggleRunning) onToggleRunning();
    } else if (preset === 'capacitor_rc') {
      const psu: PlacedInstrument = { id: `p-psu-${t}`, kind: 'psu', slotIndex: 5, rotationY: 0, value: 12, x: -3.2, z: 0.35 };
      const sw3: PlacedInstrument = { id: `p-sw3-${t}`, kind: 'switch_3way', slotIndex: 6, rotationY: 0, value: 1, x: -0.95, z: 1.2 };
      const cap: PlacedInstrument = { id: `p-cap-${t}`, kind: 'capacitor', slotIndex: 7, rotationY: 0, value: 47, x: 0.9, z: -0.95 };
      const res: PlacedInstrument = { id: `p-res-${t}`, kind: 'resistor_box', slotIndex: 8, rotationY: 0, value: 10, x: 2.85, z: 0.55 };
      const bulb: PlacedInstrument = { id: `p-bulb-${t}`, kind: 'bulb', slotIndex: 9, rotationY: 0, value: 6, x: 0.9, z: 1.4 };
      onChangeItems([psu, sw3, cap, res, bulb]);
      setCustomWires([
        { id: `pw-1-${t}`, fromId: psu.id, toId: sw3.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-2-${t}`, fromId: sw3.id, toId: cap.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-3-${t}`, fromId: cap.id, toId: res.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-4-${t}`, fromId: res.id, toId: bulb.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-5-${t}`, fromId: bulb.id, toId: psu.id, fromTerminal: 'neg', toTerminal: 'neg', color: '#2563eb', animated: true },
      ]);
      if (!running && onToggleRunning) onToggleRunning();
    } else {
      const mag: PlacedInstrument = { id: `p-mag-${t}`, kind: 'bar_magnet', slotIndex: 5, rotationY: 0, value: 1, x: -2.05, z: 0.1 };
      const sol: PlacedInstrument = { id: `p-sol-${t}`, kind: 'solenoid', slotIndex: 6, rotationY: 0, value: 120, x: 0.25, z: 0.1 };
      const galv: PlacedInstrument = { id: `p-galv-${t}`, kind: 'galvanometer', slotIndex: 7, rotationY: 0, value: 0, x: 2.7, z: 0.1 };
      onChangeItems([mag, sol, galv]);
      setCustomWires([
        { id: `pw-1-${t}`, fromId: sol.id, toId: galv.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `pw-2-${t}`, fromId: galv.id, toId: sol.id, fromTerminal: 'neg', toTerminal: 'neg', color: '#2563eb', animated: true },
      ]);
      if (!running && onToggleRunning) onToggleRunning();
    }
  };

  const selectedSpec = selectedItem ? INSTRUMENT_MAP[selectedItem.kind] : null;

  // Smart Arabic circuit & physics status summary pill
  const statusPill = useMemo(() => {
    if (items.length === 0) {
      return { text: 'الطاولة فارغة', cls: 'border-sky-500/35 bg-[#0b1930] text-sky-200' };
    }
    const comp = circuitAnalysis.primaryComp;
    if (comp?.blownFuse) {
      return { text: 'انصهر الفاصم! (0.00 A)', cls: 'border-red-400/60 bg-red-500/20 text-red-200' };
    }
    if (comp?.transformerBlocked) {
      return {
        text: 'المحولة لا تعمل بالتيار المستمر DC (0.00 V)',
        cls: 'border-red-400/60 bg-red-500/20 text-red-200',
      };
    }
    if (comp?.closed && comp.currentA > 0.005) {
      return {
        text: comp.isAc
          ? `${comp.effectiveV.toFixed(1)}V~ · ${comp.currentA.toFixed(2)}A · Z=${comp.impedanceZ.toFixed(1)}Ω`
          : `${comp.effectiveV.toFixed(1)}V · ${comp.currentA.toFixed(2)}A · ${comp.totalR.toFixed(0)}Ω`,
        cls: 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200',
      };
    }
    if (coulombSummary) {
      return {
        text: `قوة كولوم: ${coulombSummary.forceN.toFixed(2)} N (${coulombSummary.repulsive ? 'تنافر' : 'تجاذب'} · ${coulombSummary.distCm} cm)`,
        cls: 'border-sky-400/60 bg-sky-500/20 text-sky-200',
      };
    }
    if (circuitAnalysis.anyOpenSwitch) {
      return { text: 'المفتاح مفصول (0.00 A)', cls: 'border-red-400/50 bg-red-500/20 text-red-200' };
    }
    if (comp?.missingPolarity === 'neg') {
      return {
        text: 'ناقص السلك السالب (− أزرق) — 0.00 A',
        cls: 'border-amber-400/55 bg-amber-500/20 text-amber-200',
      };
    }
    if (comp?.missingPolarity === 'pos') {
      return {
        text: 'ناقص السلك الموجب (+ أحمر) — 0.00 A',
        cls: 'border-amber-400/55 bg-amber-500/20 text-amber-200',
      };
    }
    if (comp?.hasOpenLoop) {
      return {
        text: 'دارة مفتوحة — وصّل سلك راجع لإغلاقها',
        cls: 'border-amber-400/55 bg-amber-500/20 text-amber-200',
      };
    }
    if (circuitAnalysis.anySource && customWires.length === 0) {
      return {
        text: 'اربط الأسلاك (+ أحمر و − أزرق)',
        cls: 'border-sky-400/45 bg-blue-500/20 text-sky-200',
      };
    }
    if (!running) {
      return { text: 'متوقف (0.00 A)', cls: 'border-slate-500/50 bg-slate-800/80 text-slate-200' };
    }
    return null;
  }, [items.length, circuitAnalysis, coulombSummary, customWires.length, running]);

  // Live Ohm's Law calculation strip driven by the real closed-loop circuit solver + kernel
  const liveOhmReadout = useMemo(() => {
    const comp = circuitAnalysis.primaryComp;
    if (comp) {
      const voltageV = comp.closed ? comp.effectiveV : comp.sourceV;
      const reqOhm = comp.isAc ? comp.impedanceZ : comp.totalR;
      const closed = Boolean(comp.closed && running && !comp.blownFuse && !comp.transformerBlocked);
      const result = simulateOhmsLawCircuit(
        'single',
        voltageV,
        Math.max(0.2, reqOhm || 1),
        1,
        closed
      );
      return {
        voltageV,
        resistanceOhm: reqOhm > 0 ? reqOhm : 0,
        currentA: closed ? comp.currentA : 0,
        powerW: closed ? comp.powerW : result.totalPowerW,
        closed,
        isAc: comp.isAc,
        topology: comp.topology,
      };
    }
    const sources = items.filter((it) => POWER_SOURCE_KINDS.has(it.kind));
    const loads = items.filter((it) => it.kind in LOAD_RESISTANCE_MAP);
    if (sources.length === 0 && loads.length === 0) return null;
    const voltageV = sources.reduce((sum, s) => sum + Math.max(0, s.value), 0);
    const reqOhm = loads.reduce(
      (sum, l) => sum + Math.max(0.5, l.value || LOAD_RESISTANCE_MAP[l.kind] || 10),
      0
    );
    const result = simulateOhmsLawCircuit('single', voltageV, Math.max(0.2, reqOhm || 1), 1, false);
    return {
      voltageV,
      resistanceOhm: reqOhm,
      currentA: 0,
      powerW: result.totalPowerW,
      closed: false,
      isAc: false,
      topology: 'single' as const,
    };
  }, [circuitAnalysis.primaryComp, items, running]);

  if (webglFailed) {
    return (
      <div className="flex h-full min-h-[360px] flex-col items-center justify-center rounded-2xl border border-sky-500/35 bg-[#061020] p-6 text-center">
        <p className="text-base font-bold text-sky-300">تعذّر تهيئة طاولة المختبر ثلاثية الأبعاد</p>
        <p className="mt-2 max-w-md text-xs text-slate-300">
          يمكنك التبديل إلى «محاكاة 3D» أو «المخطط» من الأعلى لمتابعة التجارب.
        </p>
      </div>
    );
  }

  const surfacePanel = isLight
    ? 'border-slate-300/85 bg-white/95 text-slate-900'
    : 'border-sky-500/45 bg-[#09162b]/95 text-sky-50';
  const surfaceBtn = isLight
    ? 'border-slate-300/80 bg-[#eff4fb] text-slate-800 hover:border-blue-400 hover:bg-blue-50'
    : 'border-sky-500/30 bg-[#0e203d] text-sky-100 hover:border-sky-400 hover:bg-[#142d54]';
  const subtleBtn = isLight
    ? 'bg-[#eff4fb] text-slate-700 hover:bg-blue-100 hover:text-slate-900'
    : 'bg-[#0e203d] text-sky-200 hover:bg-[#163461] hover:text-white';

  return (
    <div
      className={`relative flex min-h-0 w-full max-w-full min-w-0 flex-1 flex-col overflow-hidden ${
        isLight ? 'bg-[#edf3fb]' : 'bg-[#061020]'
      }`}
    >
      {/* Top Toolbar */}
      <div
        className={`relative z-20 flex shrink-0 items-center justify-between gap-1 border-b px-2 py-1.5 sm:gap-2 sm:px-3 sm:py-2 ${
          isLight ? 'border-slate-200 bg-white/95' : 'border-sky-500/25 bg-[#09162b]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => {
              setWireMode((v) => !v);
              setWireStartId(null);
              setArmedKind(null);
              setMoreMenuOpen(false);
              setPresetsOpen(false);
            }}
            className={`flex shrink-0 items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition sm:px-2.5 sm:text-xs whitespace-nowrap ${
              wireMode ? 'border-blue-500 bg-[#2563eb] text-white shadow-sm' : surfaceBtn
            }`}
          >
            <Cable className="h-3.5 w-3.5" />
            <span className="sm:hidden">{wireMode ? 'إنهاء' : 'سلك'}</span>
            <span className="hidden sm:inline">{wireMode ? 'إيقاف السلك' : 'ربط سلك'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPresetsOpen((v) => !v);
              setRepairOpen(false);
              setMoreMenuOpen(false);
            }}
            className={`flex shrink-0 items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition sm:px-2.5 sm:text-xs whitespace-nowrap ${
              presetsOpen ? 'border-blue-500 bg-[#2563eb] text-white shadow-sm' : surfaceBtn
            }`}
            title="دوائر جاهزة لعرضها فوراً أمام الأستاذ"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="sm:hidden">جاهز</span>
            <span className="hidden sm:inline">دوائر جاهزة</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRepairOpen((v) => !v);
              setPresetsOpen(false);
              setMoreMenuOpen(false);
              setHudHidden(false);
            }}
            className={`flex shrink-0 items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-bold transition sm:px-2.5 sm:text-xs whitespace-nowrap ${
              repairOpen
                ? 'border-emerald-400 bg-emerald-500 text-[#061020]'
                : circuitDiagnostics.healthy
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                  : circuitDiagnostics.issues.length > 0
                    ? 'border-amber-400/55 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    : 'border-sky-500/30 bg-[#0e203d] text-sky-100 hover:bg-[#142d54]'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            <span className="sm:hidden">إصلاح</span>
            <span className="hidden sm:inline">إصلاح الدائرة</span>
            {circuitDiagnostics.issues.length > 0 && !circuitDiagnostics.healthy && (
              <span className="rounded-full bg-[#38bdf8] px-1.5 text-[10px] font-extrabold text-[#061020]">
                {circuitDiagnostics.issues.length}
              </span>
            )}
          </button>

          {presetsOpen && (
            <div
              className={`animate-hud-drop absolute right-2 top-full z-40 mt-1.5 flex w-64 flex-col gap-1 rounded-2xl border p-2 text-xs shadow-2xl ${surfacePanel}`}
            >
              <div
                className={`px-2 py-1 text-[10px] font-bold ${
                  isLight ? 'text-slate-500' : 'text-sky-300/80'
                }`}
              >
                اختر تجربة جاهزة وموصولة للعرض المباشر:
              </div>
              {[
                { id: 'ohm_live' as const, title: 'دارة قانون أوم (12V)', desc: 'بطارية · أميتر · مقاومة · فولتميتر' },
                { id: 'series_lamps' as const, title: 'مصباحان على التوالي', desc: 'توزيع الجهد وتوهج متماثل (R₁+R₂)' },
                { id: 'parallel_lamps' as const, title: 'مصباحان على التوازي', desc: 'نفس الجهد وتيار مضاعف (1/Req)' },
                { id: 'capacitor_rc' as const, title: 'شحن وتفريغ متسعة (RC)', desc: 'مفتاح ثلاثي · متسعة · مقاومة' },
                { id: 'magnet_coil' as const, title: 'الحث الكهرومغناطيسي (فاراداي)', desc: 'مغناطيس · ملف حلزوني · كلفانومتر' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => loadDemoPreset(p.id)}
                  className={`flex flex-col items-start rounded-xl px-2.5 py-2 text-right transition ${
                    isLight ? 'hover:bg-blue-50' : 'hover:bg-[#142d54]'
                  }`}
                >
                  <span className={`font-extrabold ${isLight ? 'text-slate-900' : 'text-sky-50'}`}>
                    {p.title}
                  </span>
                  <span className={`text-[10px] ${isLight ? 'text-slate-500' : 'text-sky-300/75'}`}>
                    {p.desc}
                  </span>
                </button>
              ))}
            </div>
          )}

          {statusPill && (
            <span
              className={`hidden md:inline-block rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-bold whitespace-nowrap ${statusPill.cls}`}
            >
              {statusPill.text}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {/* Primary Top-Down View Switcher */}
          <button
            type="button"
            onClick={cycleCameraView}
            className={`flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-extrabold sm:px-2.5 whitespace-nowrap ${surfaceBtn}`}
            title="تبديل زاوية رؤية الطاولة"
          >
            <span className="sm:hidden">
              {activeCameraView === 'top' ? '90°' : activeCameraView === 'overhead' ? 'علوي' : '3D'}
            </span>
            <span className="hidden sm:inline">
              {activeCameraView === 'top' ? 'عمودي 90°' : activeCameraView === 'overhead' ? 'من الأعلى' : 'مائل 3D'}
            </span>
          </button>

          {/* One-tap Hide / Show All Menus & Overlays */}
          <button
            type="button"
            onClick={() => {
              setHudHidden((v) => {
                const next = !v;
                if (next) {
                  setTrayOpen(false);
                  setMoreMenuOpen(false);
                  setPresetsOpen(false);
                  setRepairOpen(false);
                }
                return next;
              });
            }}
            className={`flex items-center justify-center rounded-lg border p-1.5 transition ${
              hudHidden
                ? 'border-blue-500 bg-[#2563eb] text-white'
                : surfaceBtn
            }`}
            title={hudHidden ? 'إظهار القوائم والأدوات' : 'إخفاء القوائم للتركيز على الطاولة'}
            aria-label={hudHidden ? 'إظهار القوائم' : 'إخفاء القوائم'}
          >
            {hudHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          </button>

          {/* Desktop Quick Controls */}
          <div className="hidden md:flex items-center gap-1">
            {onToggleRunning && (
              <button
                type="button"
                onClick={onToggleRunning}
                className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold ${
                  running ? 'bg-[#38bdf8] text-[#061020]' : 'bg-emerald-500 text-[#061020]'
                }`}
                title="تشغيل / إيقاف"
              >
                {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={`rounded-lg p-1.5 transition ${
                showLabels ? 'bg-blue-500/30 text-sky-300' : 'text-slate-400 hover:text-sky-200'
              }`}
              title="إظهار / إخفاء أسماء الأدوات"
            >
              <Tag className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setFreeMove((v) => !v)}
              className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition whitespace-nowrap ${
                freeMove
                  ? 'border-sky-400/45 bg-[#10254a] text-sky-200'
                  : 'border-slate-600/60 bg-[#0d1c36] text-slate-300'
              }`}
              title="التبديل بين التحريك الحر والمحاذاة للشبكة"
            >
              {freeMove ? <Move className="h-3.5 w-3.5" /> : <Grid3X3 className="h-3.5 w-3.5" />}
              {freeMove ? 'حر' : 'شبكة'}
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              className={`rounded-lg p-1.5 transition ${
                showGrid ? 'bg-blue-500/30 text-sky-300' : 'text-slate-400 hover:text-sky-200'
              }`}
              title="إظهار / إخفاء شبكة التثبيت"
            >
              <Grid3X3 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleClearTable}
              className="flex items-center gap-1 rounded-lg border border-red-400/40 bg-red-500/15 px-2 py-1.5 text-[11px] font-bold text-red-200 hover:bg-red-500/25 whitespace-nowrap"
              title="تفريغ الطاولة"
            >
              <Trash2 className="h-3.5 w-3.5" />
              تفريغ
            </button>
          </div>

          {/* Mobile Compact "المزيد" Menu Trigger */}
          <button
            type="button"
            onClick={() => setMoreMenuOpen((v) => !v)}
            className={`md:hidden rounded-lg border px-2 py-1.5 text-[11px] font-bold whitespace-nowrap ${
              moreMenuOpen
                ? 'border-blue-500 bg-[#2563eb] text-white'
                : surfaceBtn
            }`}
          >
            المزيد ▾
          </button>
        </div>

        {/* Clean Dropdown Menu for Secondary Mobile Controls */}
        {moreMenuOpen && (
          <div
            className={`animate-hud-drop absolute left-2 top-full z-40 mt-1 grid w-52 grid-cols-2 gap-1.5 rounded-xl border p-2 text-[11px] font-bold shadow-2xl md:hidden ${surfacePanel}`}
          >
            {onToggleRunning && (
              <button
                type="button"
                onClick={() => {
                  onToggleRunning();
                  setMoreMenuOpen(false);
                }}
                className={`flex items-center justify-center gap-1 rounded-lg py-1.5 ${
                  running ? 'bg-[#38bdf8] text-[#061020]' : 'bg-emerald-500 text-[#061020]'
                }`}
              >
                {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {running ? 'إيقاف' : 'تشغيل'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={`rounded-lg py-1.5 ${showLabels ? 'bg-blue-500/35 text-sky-100' : 'bg-[#0e203d] text-slate-300'}`}
            >
              {showLabels ? 'إخفاء الأسماء' : 'إظهار الأسماء'}
            </button>
            <button
              type="button"
              onClick={() => setFreeMove((v) => !v)}
              className={`rounded-lg py-1.5 ${freeMove ? 'bg-blue-500/35 text-sky-100' : 'bg-[#0e203d] text-slate-300'}`}
            >
              {freeMove ? 'تحريك: حر' : 'تحريك: شبكة'}
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              className={`rounded-lg py-1.5 ${showGrid ? 'bg-blue-500/35 text-sky-100' : 'bg-[#0e203d] text-slate-300'}`}
            >
              {showGrid ? 'إخفاء الشبكة' : 'إظهار الشبكة'}
            </button>
            <button
              type="button"
              onClick={() => {
                handleClearTable();
                setMoreMenuOpen(false);
              }}
              className="flex items-center justify-center gap-1 rounded-lg bg-red-500/20 py-1.5 text-red-200"
            >
              <Trash2 className="h-3.5 w-3.5" />
              تفريغ الطاولة
            </button>
          </div>
        )}
      </div>

      {/* Dedicated Wire Color Strip (Row 2) */}
      {wireMode && (
        <div className="z-10 flex shrink-0 items-center justify-between gap-2 border-b border-sky-500/30 bg-[#0b1f3d] px-2.5 py-1.5 text-[11px]">
          <span className="shrink-0 font-bold text-sky-200">اختر لون السلك:</span>
          <div className="flex items-center gap-1.5">
            {WIRE_COLORS.map((wc, idx) => (
              <button
                key={wc.id}
                type="button"
                onClick={() => setSelectedWireOptIdx(idx)}
                className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold transition whitespace-nowrap ${
                  selectedWireOptIdx === idx
                    ? 'border-sky-300 bg-[#2563eb] text-white shadow-sm'
                    : 'border-sky-500/35 bg-[#09162b] text-sky-100 hover:border-sky-400'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full ring-1 ring-white/60"
                  style={{ backgroundColor: wc.hex }}
                />
                {wc.terminal === 'pos' ? '+ أحمر' : wc.terminal === 'neg' ? '− أزرق' : 'E أخضر'}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main R3F 3D Canvas — supports HTML5 drag-and-drop directly from the bottom tray */}
      <div
        className="relative min-h-[175px] w-full flex-1 sm:min-h-[260px] md:min-h-[280px]"
        onDragOver={(e) => {
          const kind = externalDragKindRef.current;
          if (!kind) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          const pt = projectToBenchRef.current?.(e.clientX, e.clientY) ?? null;
          setDropPreviewPoint(pt);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setDropPreviewPoint(null);
          }
        }}
        onDrop={(e) => {
          const rawKind = (e.dataTransfer.getData('text/plain') || externalDragKindRef.current || '') as InstrumentKind;
          externalDragKindRef.current = null;
          setDropPreviewPoint(null);
          if (!rawKind || !INSTRUMENT_MAP[rawKind]) return;
          e.preventDefault();
          const pt = projectToBenchRef.current?.(e.clientX, e.clientY);
          if (pt) {
            handleDropKindAtPoint(rawKind, pt[0], pt[1]);
          } else {
            handleDropKindAtPoint(rawKind, 0, 0);
          }
        }}
      >
        {/* Compact Single-Row Floating Inspector (no overlap with zoom dock or center canvas!) */}
        {!hudHidden && selectedItem && selectedSpec && (
          <div className="animate-hud-drop pointer-events-none absolute right-2 top-11 z-20 flex max-w-[calc(100%-16px)] flex-col items-end gap-1 sm:top-2">
            <div
              className={`pointer-events-auto flex items-center gap-1.5 rounded-xl border px-2 py-1 text-xs shadow-lg ${surfacePanel}`}
            >
              <span
                className="h-3.5 w-1 shrink-0 rounded-full"
                style={{ backgroundColor: selectedSpec.accent }}
              />
              <span className="max-w-[110px] truncate text-[11px] font-extrabold sm:max-w-[180px] sm:text-xs">
                {selectedSpec.shortLabel}
              </span>
              <span
                className={`hidden shrink-0 font-mono-num text-[10px] font-semibold sm:inline ${
                  isLight ? 'text-blue-700' : 'text-sky-300'
                }`}
              >
                {typeof selectedItem.x === 'number' && typeof selectedItem.z === 'number'
                  ? `(${selectedItem.x.toFixed(1)}, ${selectedItem.z.toFixed(1)})`
                  : BENCH_SLOTS[selectedItem.slotIndex]?.label}
              </span>

              <span className={`mx-0.5 h-4 w-px ${isLight ? 'bg-slate-200' : 'bg-sky-500/25'}`} />

              <button
                type="button"
                onClick={() => {
                  setWireMode(true);
                  setWireStartId(selectedItem.id);
                  setArmedKind(null);
                }}
                className="flex items-center gap-1 rounded-md bg-[#2563eb] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#1d4ed8] whitespace-nowrap"
                title="ربط سلك من هذه الأداة"
              >
                <Cable className="h-3 w-3" />
                <span>سلك</span>
              </button>
              {!wireMode && !repairOpen && getCompatibleAdditions(selectedItem.kind).length > 0 && (
                <button
                  type="button"
                  onClick={() => setCompanionsOpen((v) => !v)}
                  className={`flex items-center gap-0.5 rounded-md px-1.5 py-1 text-[10px] font-bold transition whitespace-nowrap ${
                    companionsOpen ? 'bg-emerald-500 text-white' : subtleBtn
                  }`}
                  title="إظهار أو إخفاء الأدوات المتوافقة للإضافة"
                >
                  <Plus className="h-3 w-3" />
                  <span className="hidden sm:inline">إضافة</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleRotateSelected}
                className={`rounded-md p-1 transition ${subtleBtn}`}
                title="تدوير 45°"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleDuplicateSelected}
                className={`rounded-md p-1 transition ${subtleBtn}`}
                title="نسخ الأداة"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleDeleteSelected}
                className="rounded-md bg-red-500/15 p-1 text-red-500 hover:bg-red-500/25"
                title="حذف الأداة"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setCompanionsOpen(false);
                }}
                className={`rounded-md p-1 transition ${subtleBtn}`}
                title="إخفاء التعديل"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Expandable Compatible Additions Strip (hidden by default to keep the canvas clean) */}
            {companionsOpen && !wireMode && !repairOpen && (
              <div
                className={`pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border px-2 py-1 text-[10px] shadow-md touch-pan-x ${surfacePanel}`}
              >
                {getCompatibleAdditions(selectedItem.kind).map((compKind) => {
                  const compSpec = INSTRUMENT_MAP[compKind];
                  if (!compSpec) return null;
                  return (
                    <button
                      key={compKind}
                      type="button"
                      onClick={() => handleAddCompanion(compKind)}
                      className={`flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 font-bold transition whitespace-nowrap ${surfaceBtn}`}
                    >
                      <Plus className="h-2.5 w-2.5 text-[#2563eb]" />
                      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: compSpec.accent }} />
                      {compSpec.shortLabel}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
        <Canvas
          style={{ touchAction: 'none' }}
          shadows={!isSoftwareGl}
          dpr={isSoftwareGl ? 1 : [1, 1.75]}
          camera={{ position: [0, 11.4, 2.35], fov: 38, near: 0.1, far: 80 }}
          gl={{
            antialias: !isSoftwareGl,
            alpha: false,
            powerPreference: 'default',
            preserveDrawingBuffer: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
          }}
          onCreated={({ gl }) => {
            canvasRef.current = gl.domElement;
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              setWebglFailed(true);
            });
          }}
          onPointerMissed={() => {
            setSelectedId(null);
            if (wireMode) setWireStartId(null);
          }}
        >
          <LabLightingR3F isSoftwareGl={isSoftwareGl} theme={theme} />
          <LabWorkbenchMeshR3F
            showDropSlots={showGrid || Boolean(armedKind) || Boolean(dropPreviewPoint)}
            armedToPlace={Boolean(armedKind)}
            occupiedSlots={occupiedSlots}
            dropPreviewPoint={dropPreviewPoint}
            theme={theme}
            onSelectSlot={handleDropIntoSlot}
            onClickMatPoint={handlePlaceAtPoint}
            onClearSelection={() => {
              setSelectedId(null);
              setCompanionsOpen(false);
              if (wireMode) setWireStartId(null);
            }}
          />

          {/* Exact terminal-to-terminal wires with staggered arcs & polarity colors */}
          {customWires.map((cw, idx) => {
            const a = itemById.get(cw.fromId);
            const b = itemById.get(cw.toId);
            if (!a || !b) return null;
            const start = getTerminalWorldPos(a, cw.fromTerminal);
            const end = getTerminalWorldPos(b, cw.toTerminal);
            const flow = circuitAnalysis.wireFlowMap.get(cw.id);
            const arcHeight = 0.56 + (idx % 4) * 0.15;
            const lateralOffset = ((idx % 3) - 1) * 0.14;
            return (
              <TerminalWireMesh
                key={cw.id}
                start={start}
                end={end}
                color={cw.color}
                arcHeight={arcHeight}
                lateralOffset={lateralOffset}
                animated={cw.animated}
                running={running}
                flowSpeed={(flow?.speed ?? 0) * flowSpeedMult}
                flowDirection={flow?.dir ?? 1}
                onRemove={() =>
                  setCustomWires((prev) => prev.filter((item) => item.id !== cw.id))
                }
              />
            );
          })}

          {/* Live rubber-band wire arc preview while wiring from a selected terminal */}
          {wireMode && wireStartId && (() => {
            const startInst = itemById.get(wireStartId);
            if (!startInst) return null;
            return (
              <LiveWirePreview
                start={getTerminalWorldPos(startInst, activeWireOpt.terminal)}
                color={activeWireOpt.hex}
              />
            );
          })()}

          {/* Interactive dashed pulsing guide showing the EXACT single missing wire to repair */}
          {repairOpen && missingWireHint && (() => {
            const a = itemById.get(missingWireHint.fromId);
            const b = itemById.get(missingWireHint.toId);
            if (!a || !b) return null;
            return (
              <MissingWireGuideMesh
                start={getTerminalWorldPos(a, missingWireHint.fromTerminal)}
                end={getTerminalWorldPos(b, missingWireHint.toTerminal)}
                color={missingWireHint.color}
                onConnect={handleConnectSingleMissingWire}
              />
            );
          })()}

          {/* Placed 3D Instruments */}
          {items.map((item) => {
            const [ix, iz] = getItemXZ(item);
            const spec = INSTRUMENT_MAP[item.kind];
            if (!spec) return null;
            return (
              <group key={item.id} position={[ix, 0, iz]} rotation={[0, item.rotationY, 0]}>
                <InstrumentModelR3F
                  kind={item.kind}
                  value={item.value}
                  selected={selectedId === item.id}
                  wireHighlight={wireMode && wireStartId === item.id}
                  showTerminals={wireMode}
                  activeTerminal={activeWireOpt.terminal}
                  running={running}
                  liveState={liveStateById[item.id]}
                  onClick={() => handleInstrumentClick(item)}
                  onAdjustValue={(nextVal) =>
                    onChangeItems(
                      items.map((it) => (it.id === item.id ? { ...it, value: nextVal } : it))
                    )
                  }
                  onStartDrag={(point, _pointerId, clientX, clientY) =>
                    handleStartDragItem(item, point, clientX, clientY)
                  }
                />
                {showLabels && (
                  <InstrumentLabelSprite
                    text={spec.shortLabel}
                    selected={selectedId === item.id}
                  />
                )}
              </group>
            );
          })}

          <FreeDragController
            dragSessionRef={dragSessionRef}
            freeMove={freeMove}
            onMoveItem={handleMoveItem}
            onEndDrag={handleEndDragItem}
          />

          <ExternalDropBridge projectRef={projectToBenchRef} />

          <CameraRig
            resetSignal={cameraResetSignal}
            cameraView={activeCameraView}
            zoomSignal={zoomSignal}
            isSoftwareGl={isSoftwareGl}
            orbitEnabled={!isDraggingItem}
            orbitCtrlRef={orbitCtrlRef}
          />
        </Canvas>

        {/* Compact Horizontal 3D Camera Controls Dock at Top-Left (never blocks the bench or inspector!) */}
        {(onZoomIn || onZoomOut || onResetCamera) && (
          <div
            className={`pointer-events-auto absolute left-2 top-2 z-20 flex flex-row items-center gap-0.5 rounded-xl border p-0.5 shadow-lg ${surfacePanel}`}
          >
            {onZoomIn && (
              <button
                type="button"
                onClick={onZoomIn}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition active:scale-95 sm:h-8 sm:w-8 ${
                  isLight ? 'text-slate-700 hover:bg-blue-50' : 'text-sky-200 hover:bg-[#142d54] hover:text-white'
                }`}
                title="تكبير (تقريب الكاميرا)"
                aria-label="تكبير"
              >
                <ZoomIn className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            )}
            {onZoomOut && (
              <button
                type="button"
                onClick={onZoomOut}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition active:scale-95 sm:h-8 sm:w-8 ${
                  isLight ? 'text-slate-700 hover:bg-blue-50' : 'text-sky-200 hover:bg-[#142d54] hover:text-white'
                }`}
                title="تصغير (إبعاد الكاميرا)"
                aria-label="تصغير"
              >
                <ZoomOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            )}
            {onResetCamera && (
              <>
                <div className={`h-4 w-px ${isLight ? 'bg-slate-200' : 'bg-sky-500/25'}`} />
                <button
                  type="button"
                  onClick={onResetCamera}
                  className={`flex h-7 w-7 items-center justify-center rounded-lg transition active:scale-95 sm:h-8 sm:w-8 ${
                    isLight ? 'text-slate-700 hover:bg-blue-50' : 'text-sky-200 hover:bg-[#142d54] hover:text-white'
                  }`}
                  title="إعادة توسيط الكاميرا"
                  aria-label="توسيط الكاميرا"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        )}

        {/* Floating Circuit Repair & Diagnostics Overlay — solid dark navy, no backdrop-blur over WebGL */}
        {repairOpen && (
          <div className="animate-hud-pop absolute inset-x-2 top-2 z-30 max-h-[48%] overflow-y-auto rounded-xl border border-emerald-400/45 bg-[#09162b]/95 p-2.5 text-xs shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5 font-extrabold text-sky-50">
                {circuitDiagnostics.healthy ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span className="truncate text-emerald-300">الدائرة مغلقة وتعمل!</span>
                  </>
                ) : (
                  <>
                    <Wrench className="h-4 w-4 shrink-0 text-sky-300" />
                    <span className="truncate">إصلاح الدائرة</span>
                  </>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {circuitItems.length >= 2 && !circuitDiagnostics.healthy && (
                  <button
                    type="button"
                    onClick={handleAutoRepairCircuit}
                    className="flex items-center gap-1 rounded-lg bg-emerald-500 px-2 py-1 text-[10px] font-extrabold text-[#061020] hover:bg-emerald-400 whitespace-nowrap"
                  >
                    <Zap className="h-3 w-3" />
                    إصلاح تلقائي
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRepairOpen(false)}
                  className="rounded-md bg-[#142d54] p-1 text-sky-100 hover:bg-[#1e3f73]"
                  title="إغلاق"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {missingWireHint && (
              <div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-sky-400/45 bg-[#0e2242] px-2 py-1 text-[11px] font-bold text-sky-100">
                <span className="truncate">⚡ {missingWireHint.label}</span>
                <button
                  type="button"
                  onClick={handleConnectSingleMissingWire}
                  className="shrink-0 rounded-md bg-sky-400 px-2 py-0.5 text-[10px] font-extrabold text-[#061020] whitespace-nowrap"
                >
                  وصّل
                </button>
              </div>
            )}

            {circuitDiagnostics.issues.length > 0 && (
              <div className="mt-1.5 flex flex-col gap-1">
                {circuitDiagnostics.issues.map((issue) => (
                  <div
                    key={issue.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-sky-500/25 bg-amber-500/10 px-2 py-1 text-[10px] text-amber-100"
                  >
                    <span>• {issue.text}</span>
                    {issue.fixLabel && issue.onFix && (
                      <button
                        type="button"
                        onClick={issue.onFix}
                        className="shrink-0 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-[#061020] whitespace-nowrap"
                      >
                        {issue.fixLabel}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-1.5 flex items-center gap-1 overflow-x-auto border-t border-sky-500/25 pt-1.5">
              <button
                type="button"
                onClick={() => loadRepairChallenge('switch_wire')}
                className="shrink-0 rounded-md border border-sky-500/35 bg-[#0e203d] px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-[#142d54] whitespace-nowrap"
              >
                1. مفتاح + سلك
              </button>
              <button
                type="button"
                onClick={() => loadRepairChallenge('unwired_ohm')}
                className="shrink-0 rounded-md border border-sky-500/35 bg-[#0e203d] px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-[#142d54] whitespace-nowrap"
              >
                2. دارة أوم
              </button>
              <button
                type="button"
                onClick={() => loadRepairChallenge('blown_fuse')}
                className="shrink-0 rounded-md border border-sky-500/35 bg-[#0e203d] px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-[#142d54] whitespace-nowrap"
              >
                3. فاصم محترق
              </button>
            </div>
          </div>
        )}

        {/* Real-time Ohm's Law Calculation HUD (V, R, I = V / R, P = V · I, topology) */}
        {!hudHidden && liveOhmReadout && !repairOpen && (
          <div
            className={`pointer-events-none absolute bottom-2 right-2 z-10 flex items-center gap-2 rounded-xl border px-2.5 py-1.5 font-mono-num text-[11px] shadow-lg sm:gap-3 sm:px-3 ${surfacePanel}`}
          >
            <div className="flex flex-col leading-tight">
              <span className={`text-[9px] font-bold ${isLight ? 'text-blue-600' : 'text-sky-400'}`}>V</span>
              <span className="font-extrabold">{liveOhmReadout.voltageV.toFixed(1)}V</span>
            </div>
            <span className={`h-5 w-px ${isLight ? 'bg-slate-200' : 'bg-sky-500/30'}`} />
            <div className="flex flex-col leading-tight">
              <span className={`text-[9px] font-bold ${isLight ? 'text-blue-600' : 'text-sky-400'}`}>
                {liveOhmReadout.isAc ? 'Z' : 'R'}
              </span>
              <span className={`font-extrabold ${isLight ? 'text-amber-600' : 'text-amber-300'}`}>
                {liveOhmReadout.resistanceOhm > 0 ? `${liveOhmReadout.resistanceOhm.toFixed(1)}Ω` : '—'}
              </span>
            </div>
            <span className={`h-5 w-px ${isLight ? 'bg-slate-200' : 'bg-sky-500/30'}`} />
            <div className="flex flex-col leading-tight">
              <span className={`text-[9px] font-bold ${isLight ? 'text-blue-600' : 'text-sky-400'}`}>
                I = V/{liveOhmReadout.isAc ? 'Z' : 'R'}
              </span>
              <span
                className={`font-extrabold ${
                  liveOhmReadout.closed
                    ? isLight
                      ? 'text-emerald-600'
                      : 'text-emerald-300'
                    : 'text-slate-400'
                }`}
              >
                {liveOhmReadout.currentA.toFixed(2)}A
              </span>
            </div>
            <span className={`hidden sm:inline-block h-5 w-px ${isLight ? 'bg-slate-200' : 'bg-sky-500/30'}`} />
            <div className="hidden sm:flex flex-col leading-tight">
              <span className={`text-[9px] font-bold ${isLight ? 'text-blue-600' : 'text-sky-400'}`}>P = V·I</span>
              <span className={`font-extrabold ${isLight ? 'text-blue-700' : 'text-sky-300'}`}>
                {liveOhmReadout.powerW.toFixed(1)}W
              </span>
            </div>
            {liveOhmReadout.closed && (
              <>
                <span className={`hidden md:inline-block h-5 w-px ${isLight ? 'bg-slate-200' : 'bg-sky-500/30'}`} />
                <div className="hidden md:flex flex-col leading-tight">
                  <span className={`text-[9px] font-bold ${isLight ? 'text-blue-600' : 'text-sky-400'}`}>الربط</span>
                  <span className="font-sans text-[11px] font-extrabold">
                    {liveOhmReadout.topology === 'parallel'
                      ? 'توازي'
                      : liveOhmReadout.topology === 'series'
                        ? 'توالي'
                        : liveOhmReadout.topology === 'mixed'
                          ? 'مركّب'
                          : 'مفرد'}
                  </span>
                </div>
              </>
            )}
          </div>
        )}

        {/* Quick Restore Chip when UI Overlays Are Hidden */}
        {hudHidden && (
          <button
            type="button"
            onClick={() => setHudHidden(false)}
            className={`animate-hud-pop pointer-events-auto absolute bottom-2 right-2 z-20 flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold shadow-lg ${surfacePanel}`}
          >
            <Eye className="h-3.5 w-3.5 text-[#2563eb]" />
            إظهار القوائم
          </button>
        )}

        {/* Contextual Hint Badges */}
        {!hudHidden && armedKind && !repairOpen && (
          <div
            className={`pointer-events-none absolute top-11 left-1/2 z-10 -translate-x-1/2 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-lg whitespace-nowrap sm:top-3 ${surfacePanel}`}
          >
            انقر في أي مكان على الطاولة لوضع «{INSTRUMENT_MAP[armedKind].shortLabel}»
          </div>
        )}
        {!hudHidden && wireMode && !repairOpen && (
          <div
            className={`pointer-events-none absolute top-11 left-1/2 z-10 -translate-x-1/2 rounded-xl border px-3 py-1.5 text-xs font-bold shadow-lg whitespace-nowrap sm:top-3 ${surfacePanel}`}
          >
            {wireStartId
              ? 'الآن انقر على الجهاز الثاني لإتمام الربط'
              : `انقر على الجهاز الأول (${activeWireOpt.terminal === 'pos' ? 'موجب + أحمر' : activeWireOpt.terminal === 'neg' ? 'سالب − أزرق' : 'تأريض E'})`}
          </div>
        )}
        {!hudHidden && !armedKind && !wireMode && items.length === 0 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center gap-2 px-3">
            <div
              className={`pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border px-3 py-2 text-center text-[11px] font-bold shadow-lg ${surfacePanel}`}
            >
              <span className="w-full sm:w-auto">اختر دائرة سريعة أو أضف أدوات من الأسفل:</span>
              <button
                type="button"
                onClick={() => loadDemoPreset('ohm_live')}
                className="rounded-full bg-[#2563eb] px-2.5 py-0.5 text-[10px] font-extrabold text-white hover:bg-[#1d4ed8] whitespace-nowrap"
              >
                دارة أوم
              </button>
              <button
                type="button"
                onClick={() => loadDemoPreset('series_lamps')}
                className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-extrabold text-white hover:bg-emerald-500 whitespace-nowrap"
              >
                توالي
              </button>
              <button
                type="button"
                onClick={() => loadDemoPreset('parallel_lamps')}
                className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-extrabold text-[#0f172a] hover:bg-amber-400 whitespace-nowrap"
              >
                توازي
              </button>
            </div>
          </div>
        )}
        {!hudHidden && customWires.length > 0 && !armedKind && !wireMode && (
          <div
            className={`hidden sm:block pointer-events-none absolute bottom-2 left-3 z-10 rounded-lg border px-2 py-0.5 text-[10px] font-medium ${surfacePanel}`}
          >
            انقر على أي سلك لحذفه · {customWires.length} أسلاك موصولة
          </div>
        )}
      </div>

      {/* Collapsible Draggable Instrument & Wire Tray */}
      {!hudHidden && (
      <div
        className={`z-20 shrink-0 border-t pb-1 ${
          isLight ? 'border-slate-200 bg-white' : 'border-sky-500/30 bg-[#09162b]'
        }`}
      >
        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto px-2.5 py-1.5 md:flex-wrap md:overflow-x-visible">
          <button
            type="button"
            onClick={() => setTrayOpen((v) => !v)}
            className={`shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap ${surfaceBtn}`}
          >
            {trayOpen ? 'إخفاء الأدوات ▾' : `الأدوات (${INSTRUMENT_CATALOG.length}) ▴`}
          </button>

          {trayOpen && categoryFilter !== 'wires' && (
            <div className="relative flex shrink-0 items-center">
              <Search
                className={`pointer-events-none absolute right-2 h-3 w-3 ${
                  isLight ? 'text-slate-400' : 'text-sky-400/70'
                }`}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث..."
                className={`w-24 rounded-lg border py-1 pr-6 pl-5 text-[11px] outline-none focus:border-blue-500 sm:w-36 md:w-40 ${
                  isLight
                    ? 'border-slate-300 bg-[#f8fafc] text-slate-900 placeholder-slate-400'
                    : 'border-sky-500/30 bg-[#061020] text-sky-50 placeholder-sky-300/45'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className={`absolute left-1.5 rounded p-0.5 ${
                    isLight ? 'text-slate-400 hover:text-slate-900' : 'text-sky-300/70 hover:text-white'
                  }`}
                  title="مسح البحث"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          )}

          {trayOpen && (
            <div
              className={`flex shrink-0 items-center gap-1 border-l pl-1.5 ${
                isLight ? 'border-slate-200' : 'border-sky-500/25'
              }`}
            >
              {(
                [
                  ['all', 'كل المناهج'],
                  ['grade3', 'الثالث'],
                  ['grade6', 'السادس'],
                ] as const
              ).map(([gf, glbl]) => (
                <button
                  key={gf}
                  type="button"
                  onClick={() => setGradeFilter(gf)}
                  className={`shrink-0 rounded-lg px-2 py-1 text-[10px] font-extrabold transition whitespace-nowrap ${
                    gradeFilter === gf ? 'bg-[#2563eb] text-white shadow-sm' : subtleBtn
                  }`}
                >
                  {glbl}
                </button>
              ))}
            </div>
          )}

          {trayOpen &&
            CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition whitespace-nowrap ${
                  categoryFilter === tab.id ? 'bg-[#2563eb] text-white shadow-sm' : subtleBtn
                }`}
              >
                {tab.label}
              </button>
            ))}
        </div>

        {trayOpen && (
          <div className="flex min-h-[86px] w-full shrink-0 items-stretch gap-2 overflow-x-auto px-2.5 pb-3 pt-1 touch-pan-x">
            {categoryFilter === 'wires' ? (
              <div className="flex flex-wrap items-center gap-2 py-1">
                {WIRE_COLORS.map((wc, idx) => {
                  const active = wireMode && selectedWireOptIdx === idx;
                  return (
                    <button
                      key={wc.id}
                      type="button"
                      onClick={() => {
                        setSelectedWireOptIdx(idx);
                        setWireMode(true);
                        setWireStartId(null);
                        setArmedKind(null);
                      }}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition whitespace-nowrap ${
                        active ? 'border-blue-500 bg-[#2563eb] text-white' : surfaceBtn
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full ring-2 ring-white/25"
                        style={{ backgroundColor: wc.hex }}
                      />
                      {wc.label}
                    </button>
                  );
                })}
                {customWires.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCustomWires([])}
                    className="rounded-xl border border-red-400/45 bg-red-500/20 px-3 py-2 text-xs font-bold text-red-500 hover:bg-red-500/30 whitespace-nowrap"
                  >
                    حذف جميع الأسلاك ({customWires.length})
                  </button>
                )}
              </div>
            ) : filteredCatalog.length === 0 ? (
              <p className={`py-2 text-xs ${isLight ? 'text-slate-500' : 'text-sky-300/70'}`}>
                لا توجد أداة مطابقة للبحث.
              </p>
            ) : (
              filteredCatalog.map((tool) => {
                const isArmed = armedKind === tool.kind;
                return (
                  <button
                    key={tool.kind}
                    type="button"
                    draggable
                    onDragStart={(e) => {
                      externalDragKindRef.current = tool.kind;
                      e.dataTransfer.setData('text/plain', tool.kind);
                      e.dataTransfer.effectAllowed = 'copy';
                      setWireMode(false);
                      setWireStartId(null);
                    }}
                    onDragEnd={() => {
                      externalDragKindRef.current = null;
                      setDropPreviewPoint(null);
                    }}
                    onClick={() => {
                      setWireMode(false);
                      setWireStartId(null);
                      setArmedKind(isArmed ? null : tool.kind);
                    }}
                    className={`relative flex min-h-[60px] shrink-0 cursor-grab active:cursor-grabbing flex-col items-start justify-between gap-1 overflow-hidden rounded-xl border px-3 py-2 text-right transition hover:-translate-y-0.5 ${
                      isArmed
                        ? 'border-blue-500 bg-[#2563eb] text-white shadow-[0_6px_18px_-6px_rgba(37,99,235,0.55)]'
                        : isLight
                          ? 'border-slate-200 bg-[#f8fbff] text-slate-900 hover:border-blue-400'
                          : 'border-sky-500/30 bg-[#0d1d38] text-sky-50 hover:border-sky-400'
                    } ${isSmartBoard ? 'min-w-[134px] py-2.5' : 'min-w-[116px]'}`}
                  >
                    <span
                      className="absolute inset-x-0 top-0 h-[3px] opacity-90"
                      style={{ backgroundColor: tool.accent }}
                    />
                    <div className="flex w-full items-center justify-between gap-2 pt-0.5">
                      <span className="text-[11px] font-bold leading-tight whitespace-nowrap">
                        {tool.shortLabel}
                      </span>
                      <Plus className={`h-3.5 w-3.5 shrink-0 ${isArmed ? 'text-white' : 'text-sky-400'}`} />
                    </div>
                    <span className={`text-[9px] font-medium whitespace-nowrap ${isArmed ? 'text-sky-100' : 'text-sky-300/70'}`}>
                      {tool.categoryLabel}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
      )}
    </div>
  );
};
