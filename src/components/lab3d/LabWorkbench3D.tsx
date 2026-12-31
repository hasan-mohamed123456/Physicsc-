import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SimulationMode } from '../../data/experiments';
import {
  createBrushedMetalTexture,
  createCapacitorLabelTexture,
  createChargeBadgeTexture,
  createContactShadowTexture,
  createDigitalScreenCanvas,
  createLabMatTexture,
  createLabelPlateTexture,
  createOakWoodTexture,
  createStudioFloorTexture,
  drawDigitalScreen,
} from './labTextures';
import {
  EXTRA_INSTRUMENT_LIST,
  ExtraLabItem,
  buildExtraInstrumentMesh,
  buildRealisticBulbUnit,
  buildRealisticChargingRod,
  buildRealisticKnifeSwitch,
  createBeakerGeometry,
  createBellJarGeometry,
  createBeveledChassisGeometry,
  createCompassRoseTexture,
  createFilamentCoilGeometry,
  createPearBulbGeometry,
  createSolarCellTexture,
  createTurnedHandleGeometry,
} from './realisticModels';
import {
  calculateAcImpedance,
  calculateCoulombForce,
  calculateFaradayInduction,
  calculatePhotoelectricRealtime,
  calculateTransformerRealtime,
  simulateOhmsLawCircuit,
} from '../../engine/physicsEngine';

export interface ExtraLabWire {
  id: string;
  fromId: string;
  toId: string;
  color: string;
}

const RAIL_POST_POSITIONS: Record<string, { x: number; y: number; z: number; color: number }> = {
  __exp_pos: { x: -1.45, y: 0.24, z: 2.55, color: 0xef4444 },
  __exp_neg: { x: 0, y: 0.24, z: 2.55, color: 0x2563eb },
  __exp_gnd: { x: 1.45, y: 0.24, z: 2.55, color: 0x10b981 },
};

export interface LabSimState {
  // RC Capacitor (visual reference)
  rcVoltage: number; // V source
  rcResistanceKOhm: number; // kΩ
  rcCapacitanceUf: number; // µF
  rcSwitch: 'charge' | 'off' | 'discharge';
  rcVc: number; // live capacitor voltage
  rcCurrentMa: number; // live current in mA
  rcTime: number;

  // Electrostatics & Electroscope & Coulomb
  chargeMethod: 'friction' | 'contact' | 'induction';
  chargeProgress: number; // 0 to 1
  grounded: boolean;
  rodPolarity: 'positive' | 'negative';
  electroscopeBaseCharge: 'neutral' | 'positive' | 'negative';
  q1Uc: number;
  q2Uc: number;
  distanceCm: number;
  showFieldLines: boolean;

  // Magnetism
  magnetStrength: number; // 0.3 to 1.5
  showIronFilings: boolean;
  barrierType: 'none' | 'hand' | 'cardboard' | 'water';

  // Ohm's Law & Circuits
  circuitMode: 'single' | 'series' | 'parallel' | 'short';
  circuitVoltage: number;
  r1Ohm: number;
  r2Ohm: number;
  switchClosed: boolean;
  wrongAmmeterParallel: boolean;

  // Battery / Lemon cell
  cellType: 'lemon' | 'voltaic';
  acidConcentration: number; // 0.3 to 1.0

  // Power & Safety
  mainsAppliances: { heater: boolean; iron: boolean; washer: boolean; lamp: boolean; fan: boolean };
  fuseLimitA: number;
  fuseBlown: boolean;

  // Electromagnetism / Oersted / Induction / Transformer
  emCurrentA: number;
  emTurns: number;
  emReversed: boolean;
  genType: 'ac' | 'dc';
  genSpeedRpm: number;
  trSourceType: 'ac' | 'dc';
  trN1: number;
  trN2: number;
  trV1: number;
  trEfficiency: number;

  // Energy & Atmosphere
  energySource: 'solar' | 'wind' | 'hydro';
  sunIntensity: number; // 0..100
  windSpeedMs: number; // 0..15
  waterHeadM: number; // 10..100
  altitudeKm: number; // 0..600
  waveType: 'ground' | 'sky' | 'microwave';
  isRunning: boolean;

  // Grade 6 Physics extensions (Ch 2..9)
  eddyPlateType: 'solid' | 'slotted';
  acFreqHz: number;
  inductorCoreIn: boolean;
  opticsSlitMm: number;
  opticsAngleDeg: number;
  opticsWavelengthNm: number;
  stoppingVoltage: number;
  diodeBias: 'forward' | 'reverse';
  transistorIbUa: number;
  laserPumpPct: number;
  radiationShield: 'none' | 'paper' | 'aluminum' | 'lead';
}

interface LabWorkbench3DProps {
  simMode: SimulationMode;
  experimentId?: string;
  simState: LabSimState;
  cameraResetSignal: number;
  cameraView?: 'overhead' | 'top' | 'angle';
  zoomSignal: { delta: number; seq: number };
  dragEnabled: boolean;
  isSmartBoard?: boolean;
  onDirectStateChange?: (patch: Partial<LabSimState>) => void;
  extraItems?: ExtraLabItem[];
  selectedExtraId?: string | null;
  extraWires?: ExtraLabWire[];
  wireMode?: boolean;
  wireStartId?: string | null;
  onSelectExtra?: (id: string | null) => void;
  onUpdateExtra?: (id: string, patch: Partial<ExtraLabItem>) => void;
  onWireAnchorClick?: (anchorId: string) => void;
  onRemoveWire?: (wireId: string) => void;
  onInspectApparatus?: (tag: string | null) => void;
  theme?: 'light' | 'dark';
}

function createCurvedWire(
  points: THREE.Vector3[],
  color: number,
  radius = 0.045
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 40, radius, 12, false);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.42,
    metalness: 0.08,
    emissive: color,
    emissiveIntensity: 0.14,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.userData.isWire = true;
  return mesh;
}

function addBananaJack(parent: THREE.Object3D, x: number, y: number, z: number, color: number) {
  const grp = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.095, 0.085, 18),
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.24, metalness: 0.2, clearcoat: 0.65 })
  );
  base.rotation.x = Math.PI / 2;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.058, 0.015, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16 })
  );
  ring.position.z = 0.044;
  const pin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.032, 12),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.96, roughness: 0.14 })
  );
  pin.rotation.x = Math.PI / 2;
  pin.position.z = 0.046;
  grp.add(base, ring, pin);
  grp.position.set(x, y, z);
  parent.add(grp);
}

function buildBoxUnit(
  w: number,
  h: number,
  d: number,
  bodyColor: number,
  accentColor = 0x1e293b
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    createBeveledChassisGeometry(w, h, d, 0.045),
    new THREE.MeshPhysicalMaterial({
      color: bodyColor,
      roughness: 0.26,
      metalness: 0.48,
      clearcoat: 0.68,
      clearcoatRoughness: 0.14,
    })
  );
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Machined metallic top bezel trim
  const trim = new THREE.Mesh(
    createBeveledChassisGeometry(w * 0.92, 0.042, d * 0.92, 0.012),
    new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.22, metalness: 0.82 })
  );
  trim.position.y = h - 0.004;
  g.add(trim);

  // Sleek front golden anodized accent trim line
  const frontAccent = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.86, 0.024, 0.016),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.38, roughness: 0.24, metalness: 0.72 })
  );
  frontAccent.position.set(0, h * 0.22, d / 2 + 0.004);
  g.add(frontAccent);

  // Chrome corner hex fasteners on front panel
  const boltGeo = new THREE.CylinderGeometry(0.026, 0.026, 0.03, 6);
  const boltMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.18 });
  [
    [-w / 2 + 0.1, h - 0.1],
    [w / 2 - 0.1, h - 0.1],
    [-w / 2 + 0.1, 0.14],
    [w / 2 - 0.1, 0.14],
  ].forEach(([bx, by]) => {
    const bolt = new THREE.Mesh(boltGeo, boltMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(bx, by, d / 2 + 0.006);
    g.add(bolt);
  });

  // Side cooling ventilation louvers
  const finMat = new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.65, metalness: 0.3 });
  for (let i = 0; i < 3; i++) {
    const fy = h * (0.34 + i * 0.16);
    [-w / 2 - 0.004, w / 2 + 0.004].forEach((fx) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.032, d * 0.56), finMat);
      fin.position.set(fx, fy, 0);
      g.add(fin);
    });
  }

  // Rubber feet so unit sits grounded
  const footGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.06, 12);
  const footMat = new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.9 });
  [
    [-w / 2 + 0.2, -d / 2 + 0.2],
    [w / 2 - 0.2, -d / 2 + 0.2],
    [-w / 2 + 0.2, d / 2 - 0.2],
    [w / 2 - 0.2, d / 2 - 0.2],
  ].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(footGeo, footMat);
    foot.position.set(fx, 0.02, fz);
    g.add(foot);
  });

  return g;
}

function buildPocketCompass(radius = 0.52): { group: THREE.Group; needle: THREE.Group } {
  const group = new THREE.Group();
  const housing = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 1.05, 0.14, 32),
    new THREE.MeshStandardMaterial({ color: 0xd4a020, metalness: 0.92, roughness: 0.2 })
  );
  housing.position.y = 0.07;
  housing.castShadow = true;

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.94, 0.038, 12, 36),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.94, roughness: 0.18 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.145;

  const dial = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 0.9, 32),
    new THREE.MeshBasicMaterial({ map: createCompassRoseTexture() })
  );
  dial.rotation.x = -Math.PI / 2;
  dial.position.y = 0.146;

  const needle = new THREE.Group();
  needle.position.y = 0.175;
  const nTip = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.15, radius * 0.68, 4),
    new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.22, clearcoat: 0.7 })
  );
  nTip.rotation.z = -Math.PI / 2;
  nTip.scale.set(0.45, 1, 1);
  nTip.position.x = radius * 0.34;
  const sTip = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.15, radius * 0.68, 4),
    new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.24, clearcoat: 0.6 })
  );
  sTip.rotation.z = Math.PI / 2;
  sTip.scale.set(0.45, 1, 1);
  sTip.position.x = -radius * 0.34;
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.11, radius * 0.11, 0.045, 16),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.95, roughness: 0.15 })
  );
  needle.add(nTip, sTip, cap);

  const glassCover = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.92, radius * 0.92, 0.025, 32),
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.22,
      roughness: 0.05,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );
  glassCover.position.y = 0.21;

  group.add(housing, rim, dial, needle, glassCover);
  return { group, needle };
}

function createFloatingLabelSprite(
  text: string,
  options?: { bg?: string; border?: string; fg?: string; scale?: number }
): THREE.Sprite {
  const bg = options?.bg ?? 'rgba(6, 15, 29, 0.88)';
  const border = options?.border ?? 'rgba(56, 189, 248, 0.56)';
  const fg = options?.fg ?? '#f8fafc';
  const scaleFactor = options?.scale ?? 1;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const fontSize = 31;
  ctx.font = `bold ${fontSize}px "Cairo", "Tajawal", system-ui, -apple-system, sans-serif`;
  const metrics = ctx.measureText(text);
  const padX = 24;
  const padY = 12;
  const w = Math.max(128, Math.ceil(metrics.width + padX * 2));
  const h = fontSize + padY * 2;
  canvas.width = w;
  canvas.height = h;

  const r = 18;
  ctx.beginPath();
  ctx.moveTo(r, 3);
  ctx.lineTo(w - r, 3);
  ctx.quadraticCurveTo(w - 3, 3, w - 3, r);
  ctx.quadraticCurveTo(w - 3, h - 3, w - r, h - 3);
  ctx.lineTo(r, h - 3);
  ctx.quadraticCurveTo(3, h - 3, 3, r);
  ctx.quadraticCurveTo(3, 3, r, 3);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = border;
  ctx.stroke();

  ctx.font = `bold ${fontSize}px "Cairo", "Tajawal", system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.fillText(text, w / 2, h / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  const worldH = 0.34 * scaleFactor;
  const worldW = worldH * (w / h);
  sprite.scale.set(worldW, worldH, 1);
  sprite.renderOrder = 20;
  return sprite;
}

function addToolLabel(
  parent: THREE.Object3D,
  text: string,
  x: number,
  y: number,
  z: number,
  options?: { bg?: string; border?: string; fg?: string; scale?: number }
): THREE.Sprite {
  const s = createFloatingLabelSprite(text, options);
  s.position.set(x, y, z);
  parent.add(s);
  return s;
}

function createLemonPeelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#eab308');
  grad.addColorStop(0.18, '#facc15');
  grad.addColorStop(0.5, '#fde047');
  grad.addColorStop(0.82, '#facc15');
  grad.addColorStop(1, '#ca8a04');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle citrus dimples/pores
  for (let i = 0; i < 650; i++) {
    const px = Math.random() * 256;
    const py = Math.random() * 256;
    const rad = 0.8 + Math.random() * 1.8;
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(202, 138, 4, 0.24)' : 'rgba(254, 249, 195, 0.35)';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPaperclipMesh(material: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const pts: THREE.Vector3[] = [];
  // Elongated double-loop bent paperclip wire
  const addArc = (cx: number, cy: number, r: number, a0: number, a1: number, segs = 10) => {
    for (let i = 0; i <= segs; i++) {
      const a = a0 + ((a1 - a0) * i) / segs;
      pts.push(new THREE.Vector3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0));
    }
  };
  pts.push(new THREE.Vector3(-0.075, -0.05, 0));
  pts.push(new THREE.Vector3(-0.075, 0.16, 0));
  addArc(0, 0.16, 0.075, Math.PI, 0, 10);
  pts.push(new THREE.Vector3(0.075, -0.17, 0));
  addArc(0.01, -0.17, 0.065, 0, -Math.PI, 10);
  pts.push(new THREE.Vector3(-0.055, 0.09, 0));
  addArc(0, 0.09, 0.055, Math.PI, 0, 8);
  pts.push(new THREE.Vector3(0.055, -0.09, 0));

  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 36, 0.014, 6, false);
  const mesh = new THREE.Mesh(geo, material);
  g.add(mesh);
  return g;
}

export const LabWorkbench3D: React.FC<LabWorkbench3DProps> = ({
  simMode,
  experimentId = '',
  simState,
  cameraResetSignal,
  cameraView = 'overhead',
  zoomSignal,
  dragEnabled,
  isSmartBoard = false,
  onDirectStateChange,
  extraItems = [],
  selectedExtraId = null,
  extraWires = [],
  wireMode = false,
  wireStartId = null,
  onSelectExtra,
  onUpdateExtra,
  onWireAnchorClick,
  onRemoveWire,
  onInspectApparatus,
  theme = 'dark',
}) => {
  const isLight = theme === 'light';
  const mountRef = useRef<HTMLDivElement | null>(null);
  const simStateRef = useRef<LabSimState>(simState);
  const simModeRef = useRef<SimulationMode>(simMode);
  const experimentIdRef = useRef<string>(experimentId);
  const dragEnabledRef = useRef<boolean>(dragEnabled);
  const themeRef = useRef<'light' | 'dark'>(theme);
  const activeCtrlIdRef = useRef<string | null>(null);
  const [activeCtrlId, setActiveCtrlId] = useState<string | null>(null);
  const themeRefsRef = useRef<{
    scene: THREE.Scene;
    hemiLight: THREE.HemisphereLight;
    keyLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    fillLight: THREE.DirectionalLight;
    tableSlabMat: THREE.MeshStandardMaterial;
    subChassisMat: THREE.MeshStandardMaterial;
    bevelMat: THREE.MeshStandardMaterial;
    matPlaneMat: THREE.MeshStandardMaterial;
    railMat: THREE.MeshStandardMaterial;
    cornerPlateMat: THREE.MeshStandardMaterial;
    boltMat: THREE.MeshStandardMaterial;
    floorMat: THREE.MeshStandardMaterial;
    collarMat: THREE.MeshStandardMaterial;
    legMat: THREE.MeshStandardMaterial;
    footMat: THREE.MeshStandardMaterial;
    maxAniso: number;
  } | null>(null);
  const onDirectStateChangeRef = useRef(onDirectStateChange);
  const extraItemsRef = useRef<ExtraLabItem[]>(extraItems);
  const selectedExtraIdRef = useRef<string | null>(selectedExtraId);
  const extraWiresRef = useRef<ExtraLabWire[]>(extraWires);
  const wireModeRef = useRef<boolean>(wireMode);
  const wireStartIdRef = useRef<string | null>(wireStartId);
  const onSelectExtraRef = useRef(onSelectExtra);
  const onUpdateExtraRef = useRef(onUpdateExtra);
  const onWireAnchorClickRef = useRef(onWireAnchorClick);
  const onRemoveWireRef = useRef(onRemoveWire);
  const onInspectApparatusRef = useRef(onInspectApparatus);
  const rebuildExtrasRef = useRef<(() => void) | null>(null);
  const [webglError, setWebglError] = useState(false);

  interface AnchoredControlSpec {
    id: string;
    anchor: THREE.Vector3;
    targetObj?: THREE.Object3D;
    kind: 'stepper' | 'toggle';
    title: string;
    getValueLabel: (st: LabSimState) => string;
    isActive?: (st: LabSimState) => boolean;
    onDec?: (st: LabSimState) => Partial<LabSimState>;
    onInc?: (st: LabSimState) => Partial<LabSimState>;
    onToggle?: (st: LabSimState) => Partial<LabSimState>;
  }

  const anchoredControlsRef = useRef<AnchoredControlSpec[]>([]);
  const [anchoredSpecs, setAnchoredSpecs] = useState<AnchoredControlSpec[]>([]);
  const ctrlElRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const ctrlValRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const ctrlBtnRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const applyDirectPatch = (patch: Partial<LabSimState>) => {
    simStateRef.current = { ...simStateRef.current, ...patch };
    onDirectStateChangeRef.current?.(patch);
  };

  useEffect(() => {
    simStateRef.current = simState;
  }, [simState]);

  useEffect(() => {
    simModeRef.current = simMode;
  }, [simMode]);

  useEffect(() => {
    experimentIdRef.current = experimentId;
  }, [experimentId]);

  useEffect(() => {
    dragEnabledRef.current = dragEnabled;
  }, [dragEnabled]);

  useEffect(() => {
    onDirectStateChangeRef.current = onDirectStateChange;
  }, [onDirectStateChange]);

  useEffect(() => {
    extraItemsRef.current = extraItems;
    selectedExtraIdRef.current = selectedExtraId;
    extraWiresRef.current = extraWires;
    wireModeRef.current = wireMode;
    wireStartIdRef.current = wireStartId;
    rebuildExtrasRef.current?.();
  }, [extraItems, selectedExtraId, extraWires, wireMode, wireStartId]);

  useEffect(() => {
    onSelectExtraRef.current = onSelectExtra;
    onUpdateExtraRef.current = onUpdateExtra;
    onWireAnchorClickRef.current = onWireAnchorClick;
    onRemoveWireRef.current = onRemoveWire;
    onInspectApparatusRef.current = onInspectApparatus;
  }, [onSelectExtra, onUpdateExtra, onWireAnchorClick, onRemoveWire, onInspectApparatus]);

  useEffect(() => {
    activeCtrlIdRef.current = activeCtrlId;
  }, [activeCtrlId]);

  useEffect(() => {
    setActiveCtrlId(null);
    activeCtrlIdRef.current = null;
  }, [simMode, experimentId]);

  useEffect(() => {
    themeRef.current = theme;
    const refs = themeRefsRef.current;
    if (!refs) return;
    const lt = theme === 'light';
    const bgHex = lt ? 0xedf3fb : 0x061020;
    refs.scene.background = new THREE.Color(bgHex);
    if (refs.scene.fog instanceof THREE.FogExp2) {
      refs.scene.fog.color.setHex(bgHex);
      refs.scene.fog.density = lt ? 0.011 : 0.015;
    }
    refs.hemiLight.color.setHex(lt ? 0xffffff : 0x93c5fd);
    refs.hemiLight.groundColor.setHex(lt ? 0xcbd5e1 : 0x0a1628);
    refs.hemiLight.intensity = lt ? 1.5 : 1.35;
    refs.keyLight.intensity = lt ? 1.9 : 1.75;
    refs.rimLight.color.setHex(lt ? 0xbfdbfe : 0x38bdf8);
    refs.rimLight.intensity = lt ? 0.75 : 0.95;
    refs.fillLight.color.setHex(lt ? 0xf8fafc : 0xe0f2fe);
    refs.fillLight.intensity = lt ? 0.9 : 0.68;

    const oldOak = refs.tableSlabMat.map;
    const nextOak = createOakWoodTexture(theme);
    nextOak.anisotropy = refs.maxAniso;
    refs.tableSlabMat.map = nextOak;
    refs.tableSlabMat.needsUpdate = true;
    oldOak?.dispose();

    const oldMat = refs.matPlaneMat.map;
    const nextMat = createLabMatTexture(theme);
    nextMat.anisotropy = refs.maxAniso;
    refs.matPlaneMat.map = nextMat;
    refs.matPlaneMat.needsUpdate = true;
    oldMat?.dispose();

    const oldFloor = refs.floorMat.map;
    const nextFloor = createStudioFloorTexture(theme);
    nextFloor.anisotropy = refs.maxAniso;
    refs.floorMat.map = nextFloor;
    refs.floorMat.needsUpdate = true;
    oldFloor?.dispose();

    refs.subChassisMat.color.setHex(lt ? 0xb8c7dc : 0x060f1e);
    refs.bevelMat.color.setHex(lt ? 0x2563eb : 0x38bdf8);
    refs.bevelMat.emissive.setHex(lt ? 0x1d4ed8 : 0x0284c7);
    refs.bevelMat.emissiveIntensity = lt ? 0.18 : 0.42;
    refs.railMat.color.setHex(lt ? 0x64748b : 0x0f203c);
    refs.cornerPlateMat.color.setHex(lt ? 0x475569 : 0x09162b);
    refs.boltMat.color.setHex(lt ? 0x2563eb : 0x38bdf8);
    refs.collarMat.color.setHex(lt ? 0x2563eb : 0x2563eb);
    refs.legMat.color.setHex(lt ? 0x94a3b8 : 0x0f1f3d);
    refs.footMat.color.setHex(lt ? 0x334155 : 0x061020);
  }, [theme]);

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rebuildSceneRef = useRef<((mode: SimulationMode, expId?: string) => void) | null>(null);

  // Apply overhead top-down / pure top / angled 3D view & reset smoothly
  useEffect(() => {
    if (cameraRef.current && controlsRef.current) {
      const aspect = cameraRef.current.aspect || 1.4;
      const scale = aspect < 1.35 ? Math.min(1.58, 1.35 / Math.max(0.65, aspect)) : 1;
      if (cameraView === 'top') {
        cameraRef.current.position.set(0, 12.2 * scale, 0.04);
        controlsRef.current.target.set(0, 0.0, 0);
      } else if (cameraView === 'angle') {
        cameraRef.current.position.set(0, 5.2 * scale, 8.8 * scale);
        controlsRef.current.target.set(0, 0.45, 0);
      } else {
        cameraRef.current.position.set(0, 10.2 * scale, 2.75 * scale);
        controlsRef.current.target.set(0, 0.15, 0);
      }
      controlsRef.current.update();
    }
  }, [cameraResetSignal, cameraView]);

  // Zoom button actions
  useEffect(() => {
    if (!zoomSignal.seq || !cameraRef.current || !controlsRef.current) return;
    const cam = cameraRef.current;
    const dir = new THREE.Vector3().subVectors(cam.position, controlsRef.current.target);
    const len = dir.length();
    const nextLen = THREE.MathUtils.clamp(len + zoomSignal.delta, 3.8, 16);
    dir.normalize().multiplyScalar(nextLen);
    cam.position.copy(controlsRef.current.target).add(dir);
    controlsRef.current.update();
  }, [zoomSignal]);

  // Rebuild apparatus when simulation mode or activity id changes
  useEffect(() => {
    if (rebuildSceneRef.current) {
      rebuildSceneRef.current(simMode, experimentId);
    }
  }, [simMode, experimentId]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL cleanly
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    const initLight = themeRef.current === 'light';
    scene.background = new THREE.Color(initLight ? 0xedf3fb : 0x061020);
    scene.fog = new THREE.FogExp2(initLight ? 0xedf3fb : 0x061020, initLight ? 0.011 : 0.015);

    // Studio environment reflection via PMREM RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const initW = Math.max(1, container.clientWidth);
    const initH = Math.max(1, container.clientHeight);
    const initAspect = initW / initH;
    const initScale = initAspect < 1.35 ? Math.min(1.58, 1.35 / Math.max(0.65, initAspect)) : 1;
    const camera = new THREE.PerspectiveCamera(40, initAspect, 0.1, 100);
    camera.position.set(0, 10.2 * initScale, 2.75 * initScale);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.08;
    controls.minPolarAngle = 0.03;
    controls.minDistance = 3.8;
    controls.maxDistance = 20;
    controls.target.set(0, 0.15, 0);
    controls.update();
    controlsRef.current = controls;

    // Dark-Navy & Electric-Blue Lab Studio 3-Point Lighting
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0a1628, 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.75);
    keyLight.position.set(5.5, 13.5, 6.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.left = -7;
      keyLight.shadow.camera.right = 7;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-7.5, 7.2, -6.2);
    scene.add(rimLight);
    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.68);
    fillLight.position.set(0, 6.4, 8.2);
    scene.add(fillLight);

    // Dark-Navy Anodized Lab Workbench Table & Electric-Blue ESD Grid Mat
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const tableGroup = new THREE.Group();
    const oakTex = createOakWoodTexture(themeRef.current);
    oakTex.anisotropy = maxAniso;
    const tableSlabMat = new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.44, metalness: 0.24 });
    const tableSlab = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 0.42, 6.8),
      tableSlabMat
    );
    tableSlab.position.y = -0.22;
    tableSlab.receiveShadow = true;
    tableSlab.castShadow = true;
    tableGroup.add(tableSlab);

    const subChassisMat = new THREE.MeshStandardMaterial({ color: initLight ? 0xb8c7dc : 0x060f1e, roughness: 0.48, metalness: 0.72 });
    const subChassis = new THREE.Mesh(
      new THREE.BoxGeometry(10.8, 0.12, 6.2),
      subChassisMat
    );
    subChassis.position.y = -0.49;
    tableGroup.add(subChassis);

    const bevelMat = new THREE.MeshStandardMaterial({
      color: initLight ? 0x2563eb : 0x38bdf8,
      emissive: initLight ? 0x1d4ed8 : 0x0284c7,
      emissiveIntensity: initLight ? 0.18 : 0.42,
      roughness: 0.26,
      metalness: 0.48,
    });
    const bevelTrim = new THREE.Mesh(
      new THREE.BoxGeometry(11.18, 0.04, 6.58),
      bevelMat
    );
    bevelTrim.position.y = -0.435;
    tableGroup.add(bevelTrim);

    const matTex = createLabMatTexture(themeRef.current);
    matTex.anisotropy = maxAniso;
    const matPlaneMat = new THREE.MeshStandardMaterial({
      map: matTex,
      roughness: 0.78,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const matPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(10.6, 6.0),
      matPlaneMat
    );
    matPlane.rotation.x = -Math.PI / 2;
    matPlane.position.y = 0.002;
    matPlane.receiveShadow = true;
    tableGroup.add(matPlane);

    // Perimeter rails & hex corner bolts
    const railMat = new THREE.MeshStandardMaterial({ color: initLight ? 0x64748b : 0x0f203c, metalness: 0.76, roughness: 0.28 });
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(11.54, 0.1, 0.11), railMat);
    frontRail.position.set(0, -0.012, 3.4);
    const backRail = frontRail.clone();
    backRail.position.z = -3.4;
    const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 6.91), railMat);
    leftRail.position.set(-5.72, -0.012, 0);
    const rightRail = leftRail.clone();
    rightRail.position.x = 5.72;
    tableGroup.add(frontRail, backRail, leftRail, rightRail);

    const cornerPlateMat = new THREE.MeshStandardMaterial({ color: initLight ? 0x475569 : 0x09162b, metalness: 0.75, roughness: 0.26 });
    const brassBoltMat = new THREE.MeshStandardMaterial({ color: initLight ? 0x2563eb : 0x38bdf8, emissive: 0x0369a1, emissiveIntensity: 0.35, metalness: 0.86, roughness: 0.2 });
    [
      [-5.65, 0.036, -3.33],
      [5.65, 0.036, -3.33],
      [-5.65, 0.036, 3.33],
      [5.65, 0.036, 3.33],
    ].forEach(([cx, cy, cz]) => {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.026, 0.3), cornerPlateMat);
      plate.position.set(cx, cy, cz);
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.024, 6), brassBoltMat);
      bolt.position.set(cx, cy + 0.022, cz);
      tableGroup.add(plate, bolt);
    });

    // Studio floor
    const studioFloorTex = createStudioFloorTexture(themeRef.current);
    studioFloorTex.anisotropy = maxAniso;
    const floorMat = new THREE.MeshStandardMaterial({ map: studioFloorTex, roughness: 0.92, metalness: 0.04 });
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(72, 72),
      floorMat
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.75;
    floor.receiveShadow = true;
    scene.add(floor);

    // Table pedestal legs with collars
    const collarGeo = new THREE.CylinderGeometry(0.19, 0.17, 0.12, 20);
    const collarMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x0284c7, emissiveIntensity: 0.25, metalness: 0.82, roughness: 0.26 });
    const legGeo = new THREE.CylinderGeometry(0.14, 0.125, 1.36, 20);
    const legMat = new THREE.MeshStandardMaterial({ color: initLight ? 0x94a3b8 : 0x0f1f3d, metalness: 0.72, roughness: 0.36 });
    const footGeo = new THREE.CylinderGeometry(0.22, 0.25, 0.09, 20);
    const footMat = new THREE.MeshStandardMaterial({ color: initLight ? 0x334155 : 0x061020, roughness: 0.86 });
    themeRefsRef.current = {
      scene,
      hemiLight,
      keyLight,
      rimLight,
      fillLight,
      tableSlabMat,
      subChassisMat,
      bevelMat,
      matPlaneMat,
      railMat,
      cornerPlateMat,
      boltMat: brassBoltMat,
      floorMat,
      collarMat,
      legMat,
      footMat,
      maxAniso,
    };
    [
      [-5.05, -2.75],
      [5.05, -2.75],
      [-5.05, 2.75],
      [5.05, 2.75],
    ].forEach(([lx, lz]) => {
      const collar = new THREE.Mesh(collarGeo, collarMat);
      collar.position.set(lx, -0.56, lz);
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, -1.04, lz);
      const foot = new THREE.Mesh(footGeo, footMat);
      foot.position.set(lx, -1.72, lz);
      tableGroup.add(collar, leg, foot);
    });
    scene.add(tableGroup);

    const shadowTex = createContactShadowTexture();

    // Dynamic apparatus group rebuilt per experiment
    const appGroup = new THREE.Group();
    scene.add(appGroup);

    // Persistent user-spawned free instruments, custom live wires, and experiment rail terminals
    const extraGroup = new THREE.Group();
    const extraWireGroup = new THREE.Group();
    const extraRailGroup = new THREE.Group();
    scene.add(extraGroup);
    scene.add(extraWireGroup);
    scene.add(extraRailGroup);
    let extraRoots: THREE.Group[] = [];
    let extraWireMeshes: THREE.Mesh[] = [];
    let extraRailMeshes: THREE.Object3D[] = [];
    let extraWirePulses: { mesh: THREE.Mesh; curve: THREE.CatmullRomCurve3; phase: number }[] = [];

    // References to live-animated objects inside the active apparatus
    let draggableObjects: THREE.Object3D[] = [];
    let interactiveHandles: THREE.Object3D[] = [];
    const screens: {
      ctx: CanvasRenderingContext2D;
      texture: THREE.CanvasTexture;
      kind:
        | 'psu'
        | 'voltmeter'
        | 'ammeter'
        | 'galv'
        | 'resistor'
        | 'power'
        | 'tr_in'
        | 'tr_out'
        | 'energy_out'
        | 'self_ind'
        | 'ac_ammeter'
        | 'ac_voltmeter'
        | 'photo_ammeter'
        | 'diode_ammeter'
        | 'transistor_meter'
        | 'geiger';
    }[] = [];
    const dynamicRefs: {
      switchLever?: THREE.Object3D;
      ohmSwitchLever?: THREE.Object3D;
      oerstedSwitchLever?: THREE.Object3D;
      chargeDots?: {
        mesh: THREE.Sprite;
        dot: THREE.Mesh;
        type: 'e' | 'p';
        restDir: THREE.Vector3;
        poleLeftDir: THREE.Vector3;
        poleRightDir: THREE.Vector3;
      }[];
      electronFlow?: {
        mesh: THREE.Mesh;
        curve: THREE.CatmullRomCurve3;
        offset: number;
        speed: number;
        cellTag?: 'lemon' | 'voltaic';
        flowTag?:
          | 'lemon'
          | 'voltaic'
          | 'single'
          | 'series'
          | 'parallel'
          | 'short'
          | 'rc_charge'
          | 'rc_discharge'
          | 'rc_loop'
          | 'oersted'
          | 'gen'
          | 'tr_pri'
          | 'tr_sec'
          | 'solar'
          | 'wind'
          | 'hydro'
          | 'power'
          | 'g6_pri'
          | 'g6_sec'
          | 'g6_diode'
          | 'g6_base'
          | 'g6_coll';
        direction?: 1 | -1;
      }[];
      wiresSingle?: THREE.Group;
      wiresSeries?: THREE.Group;
      wiresParallel?: THREE.Group;
      wiresShort?: THREE.Group;
      wrongAmmJumper?: THREE.Group;
      slipRingsGrp?: THREE.Group;
      commutatorGrp?: THREE.Group;
      leafLeft?: THREE.Object3D;
      leafRight?: THREE.Object3D;
      rodObj?: THREE.Object3D;
      rodMat?: THREE.MeshPhysicalMaterial;
      rodChargeRingMat?: THREE.MeshStandardMaterial;
      rodClothMat?: THREE.MeshStandardMaterial;
      switchHandleMat?: THREE.MeshStandardMaterial;
      switchLedMat?: THREE.MeshStandardMaterial;
      oerstedHandleMat?: THREE.MeshStandardMaterial;
      oerstedLedMat?: THREE.MeshStandardMaterial;
      bulbGlass1?: THREE.MeshPhysicalMaterial;
      bulbGlass2?: THREE.MeshPhysicalMaterial;
      bulbHalo1?: THREE.Sprite;
      bulbHaloMat1?: THREE.SpriteMaterial;
      bulbPool1?: THREE.Mesh;
      bulbPoolMat1?: THREE.MeshBasicMaterial;
      bulbRingMat1?: THREE.MeshBasicMaterial;
      bulbHalo2?: THREE.Sprite;
      bulbHaloMat2?: THREE.SpriteMaterial;
      bulbPool2?: THREE.Mesh;
      bulbPoolMat2?: THREE.MeshBasicMaterial;
      bulbRingMat2?: THREE.MeshBasicMaterial;
      sphereObj?: THREE.Object3D;
      groundWire?: THREE.Object3D;
      hangingPivot?: THREE.Group;
      hangingRodMat?: THREE.MeshPhysicalMaterial;
      hangingRingMat?: THREE.MeshStandardMaterial;
      hangingClothMat?: THREE.MeshStandardMaterial;
      hangingBadges?: THREE.Sprite[];
      rightBadges?: THREE.Sprite[];
      rodPosTex?: THREE.CanvasTexture;
      rodNegTex?: THREE.CanvasTexture;
      q1Obj?: THREE.Object3D;
      q2Obj?: THREE.Object3D;
      forceArrow1?: THREE.ArrowHelper;
      forceArrow2?: THREE.ArrowHelper;
      fieldLinesGrp?: THREE.Group;
      compassNeedle?: THREE.Object3D;
      filingsGroup?: THREE.Group;
      filingsLabel?: THREE.Sprite;
      magGrp?: THREE.Group;
      magShadowDisc?: THREE.Mesh;
      trayGrp?: THREE.Group;
      handBarrierGrp?: THREE.Group;
      paperclipsGrp?: THREE.Group;
      handFieldLoops?: THREE.Group;
      barrierMesh?: THREE.Mesh;
      cardboardLabel?: THREE.Sprite;
      waterLabel?: THREE.Sprite;
      lemonGrp?: THREE.Group;
      voltaicGrp?: THREE.Group;
      bulbGlow1?: THREE.MeshStandardMaterial;
      bulbLight1?: THREE.PointLight;
      bulbGlow2?: THREE.MeshStandardMaterial;
      bulbLight2?: THREE.PointLight;
      shortWire?: THREE.Object3D;
      shortLabel?: THREE.Sprite;
      fuseWire?: THREE.Mesh;
      rotorCoil?: THREE.Object3D;
      fluxRing?: THREE.Mesh;
      turbineBlades?: THREE.Object3D;
      hydroWheel?: THREE.Object3D;
      solarMat?: THREE.MeshStandardMaterial;
      probeMesh?: THREE.Object3D;
      waveArc?: THREE.Line;
      oscCanvas?: { ctx: CanvasRenderingContext2D; texture: THREE.CanvasTexture };
      capLabelTex?: THREE.CanvasTexture;
      // Grade 6 refs
      eddyPendulum?: THREE.Group;
      eddyPlateSolid?: THREE.Group;
      eddyPlateSlotted?: THREE.Group;
      eddyGlowRings?: THREE.Mesh[];
      neonGlowMat?: THREE.MeshStandardMaterial;
      selfIndSpike?: number;
      lastSwitchFlag?: boolean;
      acCoreObj?: THREE.Object3D;
      acCoreLabel?: THREE.Sprite;
      hertzRxRing?: THREE.Group;
      hertzTxSpark?: THREE.Mesh;
      hertzRxSpark?: THREE.Mesh;
      hertzWaveRings?: THREE.Mesh[];
      opticsCanvas?: { ctx: CanvasRenderingContext2D; texture: THREE.CanvasTexture };
      opticsAnalyzerGrp?: THREE.Group;
      opticsSlitGap?: THREE.Group;
      photoElectrons?: THREE.Mesh[];
      diodeDepletion?: THREE.Mesh;
      diodeGlowMat?: THREE.MeshStandardMaterial;
      transistorLoadGlow?: THREE.MeshStandardMaterial;
      laserBeam?: THREE.Mesh;
      spectraCanvas?: { ctx: CanvasRenderingContext2D; texture: THREE.CanvasTexture };
      nuclearParticles?: { mesh: THREE.Mesh; kind: 'alpha' | 'beta' | 'gamma'; phase: number }[];
      radiationShieldObj?: THREE.Mesh;
      wavePulseMesh?: THREE.Mesh;
    } = {};

    // Pre-allocated scratch vectors for tick() — zero GC churn
    const _clipTarget = new THREE.Vector3();
    const _p0 = new THREE.Vector3();
    const _p1 = new THREE.Vector3();
    const _p2 = new THREE.Vector3();
    const _projVec = new THREE.Vector3();
    const _worldTmp = new THREE.Vector3();

    const addShadowDisc = (parent: THREE.Object3D, sx: number, sz: number) => {
      const disc = new THREE.Mesh(
        new THREE.PlaneGeometry(sx, sz),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.55, depthWrite: false })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.01;
      parent.add(disc);
      return disc;
    };

    const disposeGroupMeshes = (group: THREE.Group) => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => {
              const std = mat as THREE.MeshStandardMaterial;
              std.map?.dispose();
              mat.dispose();
            });
          } else if (m.material) {
            const std = m.material as THREE.MeshStandardMaterial;
            std.map?.dispose();
            m.material.dispose();
          }
        } else if ((obj as THREE.Sprite).isSprite) {
          const sp = obj as THREE.Sprite;
          sp.material?.map?.dispose();
          sp.material?.dispose();
        }
      });
      group.clear();
    };

    const disposeGroup = (group: THREE.Group) => {
      screens.forEach((s) => s.texture.dispose());
      screens.length = 0;
      dynamicRefs.oscCanvas?.texture.dispose();
      dynamicRefs.opticsCanvas?.texture.dispose();
      dynamicRefs.spectraCanvas?.texture.dispose();
      dynamicRefs.capLabelTex?.dispose();
      dynamicRefs.rodPosTex?.dispose();
      dynamicRefs.rodNegTex?.dispose();

      disposeGroupMeshes(group);
      draggableObjects = [];
      interactiveHandles = [];
      Object.keys(dynamicRefs).forEach((k) => {
        delete dynamicRefs[k as keyof typeof dynamicRefs];
      });
    };

    const buildFlowParticles = (
      curve: THREE.CatmullRomCurve3,
      count = 6,
      color = 0xfef08a,
      tag?:
        | 'lemon'
        | 'voltaic'
        | 'single'
        | 'series'
        | 'parallel'
        | 'short'
        | 'rc_charge'
        | 'rc_discharge'
        | 'rc_loop'
        | 'oersted'
        | 'gen'
        | 'tr_pri'
        | 'tr_sec'
        | 'solar'
        | 'wind'
        | 'hydro'
        | 'power'
        | 'g6_pri'
        | 'g6_sec'
        | 'g6_diode'
        | 'g6_base'
        | 'g6_coll',
      parentGroup: THREE.Group = appGroup
    ) => {
      if (!dynamicRefs.electronFlow) dynamicRefs.electronFlow = [];
      const geo = new THREE.SphereGeometry(0.065, 10, 10);
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      });
      const cellTag = tag === 'lemon' || tag === 'voltaic' ? tag : undefined;
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(geo, mat);
        parentGroup.add(mesh);
        dynamicRefs.electronFlow.push({
          mesh,
          curve,
          offset: i / count,
          speed: 0.35,
          cellTag,
          flowTag: tag,
          direction: 1,
        });
      }
    };

    const buildApparatus = (mode: SimulationMode, expIdArg?: string) => {
      const expId = expIdArg ?? experimentIdRef.current;
      disposeGroup(appGroup);
      const st = simStateRef.current;

      // ────────────────────────────────────────────────
      // 1. RC CAPACITOR (Inspired directly by attached Smartboard photo!)
      // ────────────────────────────────────────────────
      if (mode === 'circuit_rc_visual') {
        // DC Power Supply (back left)
        const psu = buildBoxUnit(2.3, 1.45, 1.35, 0x1f2d42, 0x0f172a);
        psu.position.set(-2.9, 0, -1.25);
        addShadowDisc(psu, 2.8, 1.8);
        const psuScr = createDigitalScreenCanvas();
        const psuScrMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(1.75, 0.72),
          new THREE.MeshBasicMaterial({ map: psuScr.texture })
        );
        psuScrMesh.position.set(0, 0.92, 0.69);
        psu.add(psuScrMesh);
        screens.push({ ctx: psuScr.ctx, texture: psuScr.texture, kind: 'psu' });
        addBananaJack(psu, -0.6, 0.3, 0.69, 0xef4444);
        addBananaJack(psu, 0.6, 0.3, 0.69, 0x2563eb);
        addToolLabel(psu, 'مجهّز جهد مستمر', 0, 1.88, 0);
        appGroup.add(psu);
        draggableObjects.push(psu);

        // Decade Resistor Box (back center)
        const resBox = buildBoxUnit(1.9, 0.95, 1.15, 0x94a3b8, 0x334155);
        resBox.position.set(-0.2, 0, -1.35);
        addShadowDisc(resBox, 2.3, 1.5);
        const resScr = createDigitalScreenCanvas(320, 120);
        const resScrMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(1.3, 0.45),
          new THREE.MeshBasicMaterial({ map: resScr.texture })
        );
        resScrMesh.position.set(0, 0.62, 0.59);
        resBox.add(resScrMesh);
        screens.push({ ctx: resScr.ctx, texture: resScr.texture, kind: 'resistor' });
        const knob = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.21, 0.16, 20),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
        );
        knob.position.set(0, 1.04, 0);
        resBox.add(knob);
        addBananaJack(resBox, -0.58, 0.25, 0.59, 0xef4444);
        addBananaJack(resBox, 0.58, 0.25, 0.59, 0x2563eb);
        addToolLabel(resBox, 'صندوق مقاومة', 0, 1.5, 0);
        appGroup.add(resBox);
        draggableObjects.push(resBox);

        // Digital Voltmeter (right)
        const vm = buildBoxUnit(2.35, 1.48, 1.35, 0x26354d, 0x0f172a);
        vm.position.set(2.9, 0, -0.95);
        vm.rotation.y = -0.18;
        addShadowDisc(vm, 2.8, 1.8);
        const vmScr = createDigitalScreenCanvas();
        const vmScrMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(1.85, 0.78),
          new THREE.MeshBasicMaterial({ map: vmScr.texture })
        );
        vmScrMesh.position.set(0, 0.92, 0.69);
        vm.add(vmScrMesh);
        screens.push({ ctx: vmScr.ctx, texture: vmScr.texture, kind: 'voltmeter' });
        addBananaJack(vm, -0.62, 0.28, 0.69, 0xef4444);
        addBananaJack(vm, 0.62, 0.28, 0.69, 0x2563eb);
        addToolLabel(vm, 'فولتميتر رقمي', 0, 1.9, 0);
        appGroup.add(vm);
        draggableObjects.push(vm);

        // 3-Way Knife Switch (front left): شحن | فصل | تفريغ
        const swBase = buildBoxUnit(2.35, 0.34, 1.1, 0x3f4e63, 0x1e293b);
        swBase.position.set(-1.3, 0, 1.35);
        addShadowDisc(swBase, 2.6, 1.4);
        [-0.75, 0, 0.75].forEach((px, idx) => {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.08, 0.28, 16),
            new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.2 })
          );
          post.position.set(px, 0.45, 0);
          swBase.add(post);
          const lbl = new THREE.Mesh(
            new THREE.PlaneGeometry(0.65, 0.22),
            new THREE.MeshBasicMaterial({
              map: createLabelPlateTexture(idx === 0 ? 'شحن' : idx === 1 ? 'فصل' : 'تفريغ', '#0b1d35', '#7dd3fc'),
            })
          );
          lbl.position.set(px, 0.37, 0.4);
          lbl.rotation.x = -Math.PI / 2.2;
          swBase.add(lbl);
        });
        const leverPivot = new THREE.Group();
        leverPivot.position.set(0, 0.5, 0);
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.62, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.92, roughness: 0.18 })
        );
        blade.position.y = 0.28;
        const handle = new THREE.Mesh(
          createTurnedHandleGeometry(0.38, 0.098),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.28, metalness: 0.12 })
        );
        handle.rotation.z = Math.PI / 2;
        handle.position.y = 0.62;
        const grabRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.125, 0.016, 10, 20),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 })
        );
        grabRing.rotation.y = Math.PI / 2;
        grabRing.position.y = 0.62;
        const swHit = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, 1.05, 1.05),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
        );
        swHit.position.y = 0.45;
        swHit.userData.interactiveType = 'rc_switch';
        leverPivot.add(blade, handle, grabRing, swHit);
        interactiveHandles.push(swHit);
        swBase.add(leverPivot);
        dynamicRefs.switchLever = leverPivot;
        addToolLabel(swBase, 'مفتاح ثلاثي (اسحب)', 0, 1.48, 0, { scale: 0.9 });
        appGroup.add(swBase);
        draggableObjects.push(swBase);

        // Large Teal Electrolytic Capacitor (front center-right) with front terminal block (+ / -)
        const capGrp = new THREE.Group();
        capGrp.position.set(1.05, 0, 1.05);
        addShadowDisc(capGrp, 1.75, 1.75);
        const capLabelTex = createCapacitorLabelTexture(`${st.rcCapacitanceUf} µF`);
        dynamicRefs.capLabelTex = capLabelTex;
        const capBody = new THREE.Mesh(
          new THREE.CylinderGeometry(0.68, 0.68, 1.62, 36),
          new THREE.MeshStandardMaterial({ map: capLabelTex, roughness: 0.36, metalness: 0.15 })
        );
        capBody.position.y = 0.85;
        capBody.castShadow = true;
        capGrp.add(capBody);
        const capTop = new THREE.Mesh(
          new THREE.CylinderGeometry(0.64, 0.66, 0.08, 36),
          new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.92, roughness: 0.18 })
        );
        capTop.position.y = 1.68;
        capGrp.add(capTop);
        const capTermBlock = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.24, 0.38),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.3 })
        );
        capTermBlock.position.set(0, 0.12, 0.68);
        capGrp.add(capTermBlock);
        addBananaJack(capGrp, -0.32, 0.15, 0.88, 0xef4444);
        addBananaJack(capGrp, 0.32, 0.15, 0.88, 0x2563eb);
        // Scored aluminum vent X
        const vent1 = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.02, 0.04),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 })
        );
        vent1.position.y = 1.725;
        const vent2 = vent1.clone();
        vent2.rotation.y = Math.PI / 2;
        capGrp.add(vent1, vent2);
        capGrp.userData.inspectTag = 'capacitor';
        addToolLabel(capGrp, 'متسعة كهربائية', 0, 2.15, 0);
        appGroup.add(capGrp);
        draggableObjects.push(capGrp);

        // Exact world terminal positions
        const psuPosWorld = new THREE.Vector3(-3.5, 0.3, -0.56);
        const psuNegWorld = new THREE.Vector3(-2.3, 0.3, -0.56);
        const swLeftWorld = new THREE.Vector3(-2.05, 0.54, 1.35);
        const swMidWorld = new THREE.Vector3(-1.3, 0.54, 1.35);
        const swRightWorld = new THREE.Vector3(-0.55, 0.54, 1.35);
        const resPosWorld = new THREE.Vector3(-0.78, 0.25, -0.76);
        const resNegWorld = new THREE.Vector3(0.38, 0.25, -0.76);
        const capPosWorld = new THREE.Vector3(0.73, 0.15, 1.93);
        const capNegWorld = new THREE.Vector3(1.37, 0.15, 1.93);
        const vmPosWorld = new THREE.Vector3(-0.62, 0.28, 0.69).applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.18).add(vm.position);
        const vmNegWorld = new THREE.Vector3(0.62, 0.28, 0.69).applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.18).add(vm.position);

        // Both (+) and (-) complete loops plugged into banana jacks
        const w1 = [psuPosWorld, new THREE.Vector3(-3.15, 0.72, 0.45), swLeftWorld]; // PSU+ -> Switch Charge
        const w2 = [swMidWorld, new THREE.Vector3(-1.05, 0.65, 0.2), resPosWorld]; // Switch Common -> Resistor+
        const w3 = [resNegWorld, new THREE.Vector3(0.55, 0.85, 0.35), capPosWorld]; // Resistor- -> Cap+
        const w4 = [capPosWorld, new THREE.Vector3(1.65, 0.68, 0.9), vmPosWorld]; // Cap+ -> VM+
        const w5 = [capNegWorld, new THREE.Vector3(0.2, 0.32, 2.35), new THREE.Vector3(-1.85, 0.45, 0.65), psuNegWorld]; // Cap- -> PSU-
        const w6 = [swRightWorld, new THREE.Vector3(0.2, 0.42, 1.98), capNegWorld]; // Switch Discharge -> Cap-
        const w7 = [capNegWorld, new THREE.Vector3(2.65, 0.48, 1.2), vmNegWorld]; // Cap- -> VM-

        appGroup.add(createCurvedWire(w1, 0xef4444, 0.048));
        buildFlowParticles(new THREE.CatmullRomCurve3(w1), 4, 0xfde047, 'rc_charge');

        [w2, w3].forEach((pts) => {
          appGroup.add(createCurvedWire(pts, 0xef4444, 0.048));
          buildFlowParticles(new THREE.CatmullRomCurve3(pts), 4, 0xfde047, 'rc_loop');
        });
        appGroup.add(createCurvedWire(w4, 0xef4444, 0.044));

        appGroup.add(createCurvedWire(w5, 0x2563eb, 0.046));
        buildFlowParticles(new THREE.CatmullRomCurve3(w5), 5, 0x93c5fd, 'rc_charge');

        appGroup.add(createCurvedWire(w6, 0x2563eb, 0.046));
        buildFlowParticles(new THREE.CatmullRomCurve3(w6), 4, 0x93c5fd, 'rc_discharge');

        appGroup.add(createCurvedWire(w7, 0x2563eb, 0.044));
      }

      // ────────────────────────────────────────────────
      // 2. ELECTROSTATICS CHARGING (Hanging Rods Activity p.11-12 OR Sphere Induction)
      // ────────────────────────────────────────────────
      else if (mode === 'electrostatics_charging' && expId === 'ch1_charges_attraction_repulsion') {
        const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a020, metalness: 0.92, roughness: 0.2 });
        const darkMetalMat = new THREE.MeshPhysicalMaterial({
          color: 0x1e293b,
          roughness: 0.3,
          metalness: 0.68,
          clearcoat: 0.4,
        });
        const chromeMat = new THREE.MeshPhysicalMaterial({
          color: 0xe2e8f0,
          metalness: 0.9,
          roughness: 0.14,
          clearcoat: 0.7,
        });

        // Support Stand on left-center holding hanging charged rod
        const stand = new THREE.Group();
        const base = new THREE.Mesh(createBeveledChassisGeometry(1.7, 0.16, 1.3, 0.03), darkMetalMat);
        base.position.set(-2.05, 0.08, 0);
        base.castShadow = true;
        base.receiveShadow = true;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 3.55, 24), chromeMat);
        post.position.set(-2.35, 1.85, 0);
        post.castShadow = true;
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 20), brassMat);
        collar.position.set(-2.35, 3.52, 0);
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.45, 18), chromeMat);
        arm.rotation.z = Math.PI / 2;
        arm.position.set(-1.68, 3.52, 0);
        arm.castShadow = true;
        const tipRing = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 10, 20), brassMat);
        tipRing.position.set(-1.05, 3.47, 0);
        stand.add(base, post, collar, arm, tipRing);
        stand.userData.inspectTag = 'rod1';
        addShadowDisc(stand, 2.1, 1.7);
        appGroup.add(stand);

        // Sliding track pad on right for second rod
        const railTrack = new THREE.Mesh(
          createBeveledChassisGeometry(3.2, 0.1, 0.72, 0.02),
          darkMetalMat
        );
        railTrack.position.set(1.9, 0.05, 0);
        railTrack.receiveShadow = true;
        appGroup.add(railTrack);

        const posTex = createChargeBadgeTexture('+');
        const negTex = createChargeBadgeTexture('−');
        dynamicRefs.rodPosTex = posTex;
        dynamicRefs.rodNegTex = negTex;

        // Pendulum pivot suspended from top boom at (-1.05, 3.47, 0)
        const pivot = new THREE.Group();
        pivot.position.set(-1.05, 3.47, 0);
        pivot.userData.inspectTag = 'rod1';

        const thread = new THREE.Mesh(
          new THREE.CylinderGeometry(0.016, 0.016, 1.24, 10),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 })
        );
        thread.position.set(0, -0.62, 0);
        const stirrup = new THREE.Mesh(
          new THREE.TorusGeometry(0.14, 0.022, 10, 24),
          brassMat
        );
        stirrup.position.set(0, -1.25, 0);
        pivot.add(thread, stirrup);

        // Hanging Rod 1 inside pivot (horizontal along X so right tip faces Rod 2)
        const r1Positive = st.q1Uc > 0;
        const rod1Built = buildRealisticChargingRod(r1Positive ? 'positive' : 'negative');
        rod1Built.group.position.set(0, -1.25, 0);
        rod1Built.group.userData.inspectTag = 'rod1';
        rod1Built.hitMesh.userData.interactiveType = '';
        pivot.add(rod1Built.group);

        const rod1Badges: THREE.Sprite[] = [];
        [-0.45, 0, 0.55].forEach((bx) => {
          const sp = new THREE.Sprite(
            new THREE.SpriteMaterial({ map: r1Positive ? posTex : negTex, transparent: true })
          );
          sp.scale.set(0.24, 0.24, 1);
          sp.position.set(bx, -1.03, 0.14);
          pivot.add(sp);
          rod1Badges.push(sp);
        });

        addToolLabel(pivot, 'ساق معلّقة بخيط حرير', 0, -0.78, -0.55, {
          border: 'rgba(56, 189, 248, 0.85)',
          scale: 0.82,
        });
        appGroup.add(pivot);
        dynamicRefs.hangingPivot = pivot;
        dynamicRefs.hangingRodMat = rod1Built.rodMat;
        dynamicRefs.hangingRingMat = rod1Built.chargeRingMat;
        dynamicRefs.hangingClothMat = rod1Built.clothMat;
        dynamicRefs.hangingBadges = rod1Badges;

        // Approached Rod 2 on right (flipped so charged tip points left toward Hanging Rod 1)
        const r2Positive = st.q2Uc > 0;
        const rod2Built = buildRealisticChargingRod(r2Positive ? 'positive' : 'negative');
        rod2Built.group.rotation.y = Math.PI;
        const initX2 = 2.75 - st.chargeProgress * 1.45;
        rod2Built.group.position.set(initX2, 2.22, 0);
        rod2Built.group.userData.inspectTag = 'rod2';

        // Support sleeve & pedestal post connecting Rod 2 cleanly to the sliding track
        const rod2Pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.15, 18), chromeMat);
        rod2Pedestal.position.set(-0.35, -1.1, 0);
        const rod2Foot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.12, 24), darkMetalMat);
        rod2Foot.position.set(-0.35, -2.14, 0);
        const rod2Clamp = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.028, 10, 22), brassMat);
        rod2Clamp.rotation.y = Math.PI / 2;
        rod2Clamp.position.set(-0.35, 0, 0);
        rod2Built.group.add(rod2Pedestal, rod2Foot, rod2Clamp);

        const rod2Badges: THREE.Sprite[] = [];
        [0.55, 0.1, -0.35].forEach((bx) => {
          const sp = new THREE.Sprite(
            new THREE.SpriteMaterial({ map: r2Positive ? posTex : negTex, transparent: true })
          );
          sp.scale.set(0.24, 0.24, 1);
          sp.position.set(bx, 0.22, 0.14);
          rod2Built.group.add(sp);
          rod2Badges.push(sp);
        });

        addToolLabel(rod2Built.group, 'ساق مقربة باليد (اسحب)', 0, 0.72, 0.55, {
          border: 'rgba(250, 204, 21, 0.85)',
          scale: 0.82,
        });
        appGroup.add(rod2Built.group);
        interactiveHandles.push(rod2Built.hitMesh);
        dynamicRefs.rodObj = rod2Built.group;
        dynamicRefs.rodMat = rod2Built.rodMat;
        dynamicRefs.rodChargeRingMat = rod2Built.chargeRingMat;
        dynamicRefs.rodClothMat = rod2Built.clothMat;
        dynamicRefs.rightBadges = rod2Badges;

        // Clear Force Arrows illustrating Attraction vs Repulsion
        const f1 = new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(-0.3, 2.22, 0), 0.85, 0xfacc15, 0.22, 0.15);
        const f2 = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(1.1, 2.22, 0), 0.85, 0xfacc15, 0.22, 0.15);
        appGroup.add(f1, f2);
        dynamicRefs.forceArrow1 = f1;
        dynamicRefs.forceArrow2 = f2;
      } else if (mode === 'electrostatics_charging') {
        const SPHERE_CX = 0.9;
        const SPHERE_CY = 2.16;
        const SPHERE_CZ = 0;
        const SPHERE_R = 0.9;
        const SURFACE_DOT_R = SPHERE_R + 0.012;
        const SURFACE_BADGE_R = SPHERE_R + 0.095;

        const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a020, metalness: 0.94, roughness: 0.18 });
        const darkMetalMat = new THREE.MeshPhysicalMaterial({
          color: 0x1e293b,
          roughness: 0.32,
          metalness: 0.62,
          clearcoat: 0.45,
        });
        const chromeTex = createBrushedMetalTexture('#e5ecf4', 0.05);

        const stand = new THREE.Group();
        // Heavy cast-iron stepped base with brass chamfer ring + 4 rubber leveling feet
        const baseBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.9, 0.12, 40), darkMetalMat);
        baseBottom.position.y = 0.08;
        baseBottom.castShadow = true;
        baseBottom.receiveShadow = true;
        const baseTop = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.76, 0.12, 36), darkMetalMat);
        baseTop.position.y = 0.19;
        baseTop.castShadow = true;
        const baseTrim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.022, 10, 40), brassMat);
        baseTrim.rotation.x = Math.PI / 2;
        baseTrim.position.y = 0.145;
        stand.add(baseBottom, baseTop, baseTrim);

        for (let fi = 0; fi < 4; fi++) {
          const fa = (fi / 4) * Math.PI * 2 + Math.PI / 4;
          const foot = new THREE.Mesh(
            new THREE.CylinderGeometry(0.085, 0.095, 0.05, 16),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 })
          );
          foot.position.set(Math.cos(fa) * 0.72, 0.025, Math.sin(fa) * 0.72);
          stand.add(foot);
        }

        // Knurled lower brass collar + ribbed amber borosilicate dielectric insulator column
        const lowerCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.16, 28), brassMat);
        lowerCollar.position.y = 0.31;
        const insMat = new THREE.MeshPhysicalMaterial({
          color: 0xfde68a,
          roughness: 0.16,
          metalness: 0.04,
          transparent: true,
          opacity: 0.84,
          clearcoat: 0.95,
          clearcoatRoughness: 0.1,
        });
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, 1.05, 28), insMat);
        post.position.y = 0.88;
        stand.add(lowerCollar, post);
        for (let ri = 0; ri < 4; ri++) {
          const rib = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.032, 12, 28), insMat);
          rib.rotation.x = Math.PI / 2;
          rib.position.y = 0.54 + ri * 0.21;
          stand.add(rib);
        }
        // Upper brass cradle socket gripping the metal sphere cleanly
        const upperCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.15, 0.16, 28), brassMat);
        upperCollar.position.y = 1.32;
        stand.add(upperCollar);

        // Mirror-chrome hollow conducting sphere with subtle brushed sheen
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(SPHERE_R, 48, 48),
          new THREE.MeshPhysicalMaterial({
            color: 0xe6edf5,
            map: chromeTex,
            metalness: 0.9,
            roughness: 0.11,
            clearcoat: 1.0,
            clearcoatRoughness: 0.06,
          })
        );
        sphere.position.y = SPHERE_CY;
        sphere.castShadow = true;
        stand.add(sphere);

        stand.position.set(SPHERE_CX, 0, SPHERE_CZ);
        stand.userData.inspectTag = 'sphere';
        addShadowDisc(stand, 2.35, 2.35);
        addToolLabel(stand, 'كرة معدنية معزولة', 0, 3.25, -0.95, { scale: 0.9 });
        appGroup.add(stand);
        dynamicRefs.sphereObj = stand;

        // 12 non-overlapping glossy '+' and '−' charges locked STRICTLY onto the sphere surface!
        const plusTex = createChargeBadgeTexture('+');
        const minusTex = createChargeBadgeTexture('−');
        const posMat = new THREE.SpriteMaterial({ map: plusTex, transparent: true, depthTest: true });
        const negMat = new THREE.SpriteMaterial({ map: minusTex, transparent: true, depthTest: true });
        const posDotMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.65, roughness: 0.2 });
        const negDotMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.65, roughness: 0.2 });

        // Distinct interleaved resting directions (6 '+', 6 '−') — visible from BOTH 3D angle & 90° top-down!
        const restSpecs: { type: 'p' | 'e'; lat: number; lon: number; poleIdx: number }[] = [
          // Upper crown ring (clearly visible overhead!)
          { type: 'p', lat: 0.88, lon: 0.35, poleIdx: 0 },
          { type: 'e', lat: 0.88, lon: 1.4, poleIdx: 0 },
          { type: 'p', lat: 0.88, lon: 2.45, poleIdx: 1 },
          { type: 'e', lat: 0.88, lon: 3.5, poleIdx: 1 },
          { type: 'p', lat: 0.88, lon: 4.55, poleIdx: 2 },
          { type: 'e', lat: 0.88, lon: 5.6, poleIdx: 2 },
          // Equator ring (shifted by 0.52 rad so ZERO overlap!)
          { type: 'p', lat: 0.2, lon: 0.85, poleIdx: 3 },
          { type: 'e', lat: 0.2, lon: 1.9, poleIdx: 3 },
          { type: 'p', lat: 0.2, lon: 2.95, poleIdx: 4 },
          { type: 'e', lat: 0.2, lon: 4.0, poleIdx: 4 },
          { type: 'p', lat: 0.2, lon: 5.05, poleIdx: 5 },
          { type: 'e', lat: 0.2, lon: 6.1, poleIdx: 5 },
        ];

        // Clean separated arc positions on the left (−X) and right (+X) hemispheres during induction
        const poleOffsets: [number, number][] = [
          [0.58, 0.42],   // top front
          [0.58, -0.42],  // top back
          [0.24, 0.68],   // mid front
          [0.24, -0.68],  // mid back
          [0.05, 0.26],   // outer front
          [0.05, -0.26],  // outer back
        ];

        dynamicRefs.chargeDots = [];
        restSpecs.forEach((spec) => {
          const isP = spec.type === 'p';
          const restDir = new THREE.Vector3(
            Math.cos(spec.lat) * Math.cos(spec.lon),
            Math.sin(spec.lat),
            Math.cos(spec.lat) * Math.sin(spec.lon)
          ).normalize();

          const [py, pz] = poleOffsets[spec.poleIdx];
          const poleLeftDir = new THREE.Vector3(-0.78, py, pz).normalize();
          const poleRightDir = new THREE.Vector3(0.78, py, pz).normalize();

          // Small metallic anchor dot flush on sphere shell
          const dot = new THREE.Mesh(
            new THREE.SphereGeometry(0.055, 14, 14),
            isP ? posDotMat : negDotMat
          );
          dot.position.set(
            SPHERE_CX + restDir.x * SURFACE_DOT_R,
            SPHERE_CY + restDir.y * SURFACE_DOT_R,
            SPHERE_CZ + restDir.z * SURFACE_DOT_R
          );

          // Glossy '+' or '−' badge sprite tightly hugging the surface normal
          const badge = new THREE.Sprite(isP ? posMat : negMat);
          badge.scale.set(0.25, 0.25, 1);
          badge.renderOrder = 6;
          badge.position.set(
            SPHERE_CX + restDir.x * SURFACE_BADGE_R,
            SPHERE_CY + restDir.y * SURFACE_BADGE_R,
            SPHERE_CZ + restDir.z * SURFACE_BADGE_R
          );

          appGroup.add(dot, badge);
          dynamicRefs.chargeDots!.push({
            mesh: badge,
            dot,
            type: spec.type,
            restDir,
            poleLeftDir,
            poleRightDir,
          });
        });

        // Realistic charging rod (glass + silk or ebonite + wool) draggable directly by hand
        const builtRod = buildRealisticChargingRod(st.rodPolarity);
        builtRod.group.position.set(-2.3 + st.chargeProgress * 1.15, SPHERE_CY, 0);
        addToolLabel(builtRod.group, 'ساق زجاجية / مطاطية (اسحب)', 0, 0.68, -0.58, {
          border: 'rgba(250, 204, 21, 0.85)',
          scale: 0.86,
        });
        appGroup.add(builtRod.group);
        interactiveHandles.push(builtRod.hitMesh);
        dynamicRefs.rodObj = builtRod.group;
        dynamicRefs.rodMat = builtRod.rodMat;
        dynamicRefs.rodChargeRingMat = builtRod.chargeRingMat;
        dynamicRefs.rodClothMat = builtRod.clothMat;

        // Ground wire (shown when grounded) with metallic alligator clamp on sphere edge
        const gwPts = [
          new THREE.Vector3(SPHERE_CX + SPHERE_R, SPHERE_CY - 0.02, 0.04),
          new THREE.Vector3(2.95, 1.35, 0.16),
          new THREE.Vector3(3.6, 0.22, 0.2),
        ];
        const gw = createCurvedWire(gwPts, 0x10b981, 0.045);
        appGroup.add(gw);
        dynamicRefs.groundWire = gw;

        // Detailed earthing plate: copper ring + green insulated housing + brass binding terminal
        const gndGroup = new THREE.Group();
        const copperPlate = new THREE.Mesh(
          new THREE.CylinderGeometry(0.62, 0.66, 0.08, 32),
          new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.85, roughness: 0.28 })
        );
        copperPlate.position.y = 0.04;
        const gndCap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.46, 0.5, 0.1, 32),
          new THREE.MeshStandardMaterial({ color: 0x10b981, metalness: 0.35, roughness: 0.3 })
        );
        gndCap.position.y = 0.12;
        const gndPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.22, 16), brassMat);
        gndPost.position.y = 0.24;
        const gndNut = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 6), brassMat);
        gndNut.position.y = 0.34;
        gndGroup.add(copperPlate, gndCap, gndPost, gndNut);
        gndGroup.position.set(3.6, 0, 0.2);
        addShadowDisc(gndGroup, 1.55, 1.55);

        const gndHit = new THREE.Mesh(
          new THREE.CylinderGeometry(0.85, 0.85, 1.1, 16),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
        );
        gndHit.position.set(3.6, 0.45, 0.2);
        gndHit.userData.interactiveType = 'ground_toggle';
        appGroup.add(gndGroup, gndHit);
        interactiveHandles.push(gndHit);
        addToolLabel(appGroup, 'تأريض (انقر)', 3.6, 0.55, 0.86, {
          border: 'rgba(16, 185, 129, 0.88)',
          scale: 0.84,
        });
      }

      // ────────────────────────────────────────────────
      // 3. ELECTROSCOPE (Gold-Leaf Jar)
      // ────────────────────────────────────────────────
      else if (mode === 'electroscope_lab') {
        const esGrp = new THREE.Group();
        addShadowDisc(esGrp, 2.6, 2.6);
        // Walnut stepped base + brass trim
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(1.18, 1.28, 0.26, 36),
          new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.58, metalness: 0.08 })
        );
        base.position.y = 0.13;
        base.castShadow = true;
        esGrp.add(base);
        const baseTrim = new THREE.Mesh(
          new THREE.TorusGeometry(1.16, 0.032, 10, 36),
          new THREE.MeshStandardMaterial({ color: 0xd4a020, metalness: 0.92, roughness: 0.22 })
        );
        baseTrim.rotation.x = Math.PI / 2;
        baseTrim.position.y = 0.26;
        esGrp.add(baseTrim);
        // Realistic curved borosilicate bell jar (transparent, depthWrite: false)
        const glass = new THREE.Mesh(
          createBellJarGeometry(1.02, 2.2),
          new THREE.MeshPhysicalMaterial({
            color: 0xe0f2fe,
            transparent: true,
            opacity: 0.25,
            roughness: 0.06,
            metalness: 0.04,
            clearcoat: 1.0,
            depthWrite: false,
          })
        );
        glass.position.y = 0.24;
        glass.renderOrder = 2;
        esGrp.add(glass);
        // Cork stopper
        const cork = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.39, 0.36, 24),
          new THREE.MeshStandardMaterial({ color: 0x9c6234, roughness: 0.94 })
        );
        cork.position.y = 2.48;
        esGrp.add(cork);
        // Brass stem
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 2.15, 16),
          new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.94, roughness: 0.18 })
        );
        stem.position.y = 2.05;
        esGrp.add(stem);
        // Top convex brass collector disc
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.86, 0.82, 0.12, 36),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.95, roughness: 0.14 })
        );
        disc.position.y = 3.12;
        disc.castShadow = true;
        esGrp.add(disc);
        const discRim = new THREE.Mesh(
          new THREE.TorusGeometry(0.84, 0.045, 12, 36),
          new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.96, roughness: 0.16 })
        );
        discRim.rotation.x = Math.PI / 2;
        discRim.position.y = 3.12;
        esGrp.add(discRim);
        // Gold leaves
        const leafMat = new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.95, roughness: 0.14, side: THREE.DoubleSide });
        const leafL = new THREE.Group();
        leafL.position.set(-0.04, 1.48, 0);
        const lmL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.95, 0.24), leafMat);
        lmL.position.y = -0.46;
        leafL.add(lmL);
        const leafR = new THREE.Group();
        leafR.position.set(0.04, 1.48, 0);
        const lmR = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.95, 0.24), leafMat);
        lmR.position.y = -0.46;
        leafR.add(lmR);
        esGrp.add(leafL, leafR);
        // Internal graduated brass protractor arc inside jar
        const degreeArc = new THREE.Mesh(
          new THREE.RingGeometry(0.62, 0.72, 24, 1, -Math.PI * 0.85, Math.PI * 0.7),
          new THREE.MeshStandardMaterial({ color: 0xd4a020, metalness: 0.88, roughness: 0.25, side: THREE.DoubleSide })
        );
        degreeArc.position.set(0, 1.48, -0.06);
        esGrp.add(degreeArc);
        dynamicRefs.leafLeft = leafL;
        dynamicRefs.leafRight = leafR;
        esGrp.userData.inspectTag = 'electroscope';
        addToolLabel(esGrp, 'كشاف كهربائي', 0, 3.62, 0);
        addToolLabel(esGrp, 'ورقتا ذهب', 1.55, 1.15, 0.2, { border: 'rgba(250, 204, 21, 0.8)', scale: 0.85 });
        appGroup.add(esGrp);

        // Realistic draggable approach rod
        const builtRod = buildRealisticChargingRod(st.rodPolarity);
        addToolLabel(builtRod.group, 'ساق زجاجية (اسحب للقرص)', 0, 0.65, 0, { scale: 0.88, border: 'rgba(56, 189, 248, 0.85)' });
        builtRod.group.position.set(-2.2 + st.chargeProgress * 2.05, 4.2 - st.chargeProgress * 0.85, 0);
        appGroup.add(builtRod.group);
        interactiveHandles.push(builtRod.hitMesh);
        dynamicRefs.rodObj = builtRod.group;
        dynamicRefs.rodMat = builtRod.rodMat;
        dynamicRefs.rodChargeRingMat = builtRod.chargeRingMat;
        dynamicRefs.rodClothMat = builtRod.clothMat;

        // Ground wire + clickable grounding pad
        const gw = createCurvedWire(
          [new THREE.Vector3(0.8, 3.12, 0), new THREE.Vector3(2.4, 2.2, 0), new THREE.Vector3(2.9, 0.08, 0)],
          0x10b981,
          0.042
        );
        appGroup.add(gw);
        dynamicRefs.groundWire = gw;
        const esGndPad = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.48, 0.1, 24),
          new THREE.MeshStandardMaterial({ color: 0x059669, metalness: 0.72, roughness: 0.26 })
        );
        esGndPad.position.set(2.9, 0.05, 0);
        const esGndHit = new THREE.Mesh(
          new THREE.CylinderGeometry(0.75, 0.75, 1.0, 14),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
        );
        esGndHit.position.set(2.9, 0.4, 0);
        esGndHit.userData.interactiveType = 'ground_toggle';
        appGroup.add(esGndPad, esGndHit);
        interactiveHandles.push(esGndHit);
        addToolLabel(appGroup, 'تأريض (انقر)', 2.9, 0.65, 0, { border: 'rgba(16, 185, 129, 0.85)', scale: 0.85 });
      }

      // ────────────────────────────────────────────────
      // 4. COULOMB'S LAW & ELECTRIC FIELD
      // ────────────────────────────────────────────────
      else if (mode === 'coulomb_lab') {
        const rail = new THREE.Mesh(
          createBeveledChassisGeometry(8.5, 0.14, 0.66, 0.025),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.26 })
        );
        rail.position.y = 0.0;
        appGroup.add(rail);
        // Brass cm graduation ticks along the Coulomb rail
        const tickMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.25 });
        for (let tx = -3.6; tx <= 3.61; tx += 0.6) {
          const tick = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.015, tx % 1.2 === 0 ? 0.42 : 0.24), tickMat);
          tick.position.set(tx, 0.078, 0.12);
          appGroup.add(tick);
        }

        const makeCharge = (color: number) => {
          const g = new THREE.Group();
          const collar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.22, 0.14, 20),
            new THREE.MeshStandardMaterial({ color: 0xd4a020, metalness: 0.92, roughness: 0.2 })
          );
          collar.position.y = 0.18;
          const stP = new THREE.Mesh(
            new THREE.CylinderGeometry(0.085, 0.085, 1.5, 18),
            new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.18, clearcoat: 0.6 })
          );
          stP.position.y = 0.88;
          const sp = new THREE.Mesh(
            new THREE.SphereGeometry(0.56, 36, 36),
            new THREE.MeshPhysicalMaterial({
              color,
              emissive: color,
              emissiveIntensity: 0.22,
              roughness: 0.14,
              metalness: 0.35,
              clearcoat: 0.9,
              clearcoatRoughness: 0.08,
            })
          );
          sp.position.y = 1.78;
          sp.castShadow = true;
          const eqRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.62, 0.022, 10, 32),
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75 })
          );
          eqRing.rotation.x = Math.PI / 2;
          eqRing.position.y = 1.78;
          g.add(collar, stP, sp, eqRing);
          g.userData.inspectTag = 'coulomb';
          return g;
        };

        const q1 = makeCharge(0xef4444);
        const q1Hit = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 12), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
        q1Hit.position.y = 1.75;
        q1Hit.userData.interactiveType = 'coulomb_charge';
        q1.add(q1Hit);
        interactiveHandles.push(q1Hit);
        addToolLabel(q1, 'الشحنة q₁ (اسحب)', 0, 2.7, 0, { border: 'rgba(239, 68, 68, 0.85)' });
        const q2 = makeCharge(0x0ea5e9);
        const q2Hit = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 12), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
        q2Hit.position.y = 1.75;
        q2Hit.userData.interactiveType = 'coulomb_charge';
        q2.add(q2Hit);
        interactiveHandles.push(q2Hit);
        addToolLabel(q2, 'الشحنة q₂ (اسحب)', 0, 2.7, 0, { border: 'rgba(14, 165, 233, 0.85)' });
        appGroup.add(q1, q2);
        dynamicRefs.q1Obj = q1;
        dynamicRefs.q2Obj = q2;

        const a1 = new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(-1.5, 1.75, 0), 1.2, 0xfacc15, 0.25, 0.18);
        const a2 = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(1.5, 1.75, 0), 1.2, 0xfacc15, 0.25, 0.18);
        appGroup.add(a1, a2);
        dynamicRefs.forceArrow1 = a1;
        dynamicRefs.forceArrow2 = a2;

        const flGrp = new THREE.Group();
        appGroup.add(flGrp);
        dynamicRefs.fieldLinesGrp = flGrp;
      }

      // ────────────────────────────────────────────────
      // 5. MAGNETISM FIELD & IRON FILINGS
      // ────────────────────────────────────────────────
      else if (mode === 'magnetism_field') {
        const magGrp = new THREE.Group();
        const north = new THREE.Mesh(
          createBeveledChassisGeometry(1.66, 0.56, 0.86, 0.055),
          new THREE.MeshPhysicalMaterial({
            color: 0xdc2626,
            roughness: 0.22,
            metalness: 0.28,
            clearcoat: 0.85,
            clearcoatRoughness: 0.12,
          })
        );
        north.position.set(-0.9, 0.08, 0);
        north.castShadow = true;
        const south = new THREE.Mesh(
          createBeveledChassisGeometry(1.66, 0.56, 0.86, 0.055),
          new THREE.MeshPhysicalMaterial({
            color: 0x1d4ed8,
            roughness: 0.22,
            metalness: 0.28,
            clearcoat: 0.85,
            clearcoatRoughness: 0.12,
          })
        );
        south.position.set(0.9, 0.08, 0);
        south.castShadow = true;
        const centerBand = new THREE.Mesh(
          createBeveledChassisGeometry(0.16, 0.58, 0.88, 0.025),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18 })
        );
        centerBand.position.set(0, 0.07, 0);
        centerBand.castShadow = true;
        const nLbl = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52), new THREE.MeshBasicMaterial({ map: createLabelPlateTexture('N', '#b91c1c', '#fff') }));
        nLbl.position.set(-1.32, 0.65, 0);
        nLbl.rotation.x = -Math.PI / 2;
        const sLbl = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.52), new THREE.MeshBasicMaterial({ map: createLabelPlateTexture('S', '#1e40af', '#fff') }));
        sLbl.position.set(1.32, 0.65, 0);
        sLbl.rotation.x = -Math.PI / 2;
        magGrp.add(north, south, centerBand, nLbl, sLbl);
        magGrp.userData.inspectTag = 'magnet';
        dynamicRefs.magShadowDisc = addShadowDisc(magGrp, 4.4, 1.8);
        addToolLabel(magGrp, 'مغناطيس ساق', 0, 1.12, 0);
        appGroup.add(magGrp);
        dynamicRefs.magGrp = magGrp;

        // Luminous 3D Dipole magnetic field tube arcs
        const loops = new THREE.Group();
        const tubeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.56 });
        for (let i = 1; i <= 4; i++) {
          const r = 0.8 + i * 0.52;
          const pts: THREE.Vector3[] = [];
          for (let a = 0; a <= 32; a++) {
            const ang = (a / 32) * Math.PI;
            pts.push(new THREE.Vector3(Math.cos(ang) * (1.25 + r * 0.8), 0.36, Math.sin(ang) * r));
          }
          const curve = new THREE.CatmullRomCurve3(pts);
          const l1 = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.016, 6, false), tubeMat);
          const l2 = l1.clone();
          l2.scale.z = -1;
          loops.add(l1, l2);
        }
        appGroup.add(loops);
        dynamicRefs.fieldLinesGrp = loops;

        // Vertical magnetic field loops penetrating through the human hand down to paperclips (for ch2_field_through_body)
        const handLoops = new THREE.Group();
        for (let i = -2; i <= 2; i++) {
          const pts: THREE.Vector3[] = [];
          for (let s = 0; s <= 24; s++) {
            const t = s / 24;
            const y = 2.4 - t * 2.24;
            const bulge = Math.sin(t * Math.PI) * 0.38;
            pts.push(new THREE.Vector3(i * 0.62 + (i >= 0 ? bulge : -bulge), y, Math.sin(t * Math.PI) * 0.2));
          }
          const g = new THREE.BufferGeometry().setFromPoints(pts);
          const mat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 });
          handLoops.add(new THREE.Line(g, mat));
        }
        handLoops.visible = false;
        appGroup.add(handLoops);
        dynamicRefs.handFieldLoops = handLoops;

        // Realistic 3D Human Hand Barrier (palm + wrist + cuff + 4 curved fingers + thumb)
        const handGrp = new THREE.Group();
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b593, roughness: 0.68, metalness: 0.02 });
        const nailMat = new THREE.MeshStandardMaterial({ color: 0xfde8dc, roughness: 0.38, metalness: 0.05 });
        const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.86, metalness: 0.05 });

        const palm = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.36, 1.95), skinMat);
        palm.position.set(0.1, 1.62, 0);
        palm.castShadow = true;
        palm.receiveShadow = true;
        handGrp.add(palm);

        const palmFront = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.48, 16), skinMat);
        palmFront.rotation.z = Math.PI / 2;
        palmFront.position.set(0.1, 1.62, 0.96);
        const palmBack = palmFront.clone();
        palmBack.position.z = -0.96;
        handGrp.add(palmFront, palmBack);

        const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.62, 1.45, 20), skinMat);
        wrist.rotation.z = Math.PI / 2;
        wrist.scale.set(0.58, 1, 1.15);
        wrist.position.set(1.9, 1.68, 0);
        wrist.castShadow = true;
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 1.05, 20), sleeveMat);
        cuff.rotation.z = Math.PI / 2;
        cuff.scale.set(0.65, 1, 1.2);
        cuff.position.set(2.95, 1.72, 0);
        cuff.castShadow = true;
        handGrp.add(wrist, cuff);

        const fingerSpecs = [
          { z: -0.68, len: 1.05, r: 0.155 },
          { z: -0.24, len: 1.32, r: 0.17 },
          { z: 0.22, len: 1.42, r: 0.175 },
          { z: 0.68, len: 1.26, r: 0.17 },
        ];
        fingerSpecs.forEach((fs) => {
          const f1 = new THREE.Mesh(new THREE.CapsuleGeometry(fs.r, fs.len * 0.56, 6, 12), skinMat);
          f1.rotation.z = Math.PI / 2 + 0.08;
          f1.position.set(-1.12 - fs.len * 0.24, 1.6, fs.z);
          f1.castShadow = true;
          const f2 = new THREE.Mesh(new THREE.CapsuleGeometry(fs.r * 0.88, fs.len * 0.4, 6, 12), skinMat);
          f2.rotation.z = Math.PI / 2 + 0.24;
          f2.position.set(-1.12 - fs.len * 0.68, 1.48, fs.z);
          f2.castShadow = true;
          const nail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, fs.r * 1.1), nailMat);
          nail.position.set(-1.12 - fs.len * 0.82, 1.56, fs.z);
          handGrp.add(f1, f2, nail);
        });

        const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.85, 6, 12), skinMat);
        thumb.rotation.set(0.32, 0.45, Math.PI / 2 + 0.14);
        thumb.position.set(-0.35, 1.54, 1.32);
        thumb.castShadow = true;
        handGrp.add(thumb);

        addToolLabel(handGrp, 'يد الإنسان (حاجز)', 2.35, 2.42, 0, {
          bg: 'rgba(120, 53, 15, 0.9)',
          border: 'rgba(251, 191, 36, 0.85)',
        });
        handGrp.visible = false;
        appGroup.add(handGrp);
        dynamicRefs.handBarrierGrp = handGrp;

        // Metallic Petri tray grounded on the workbench for unattracted / resting clips
        const trayGrp = new THREE.Group();
        const trayBase = new THREE.Mesh(
          new THREE.CylinderGeometry(1.55, 1.48, 0.08, 36),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.3 })
        );
        trayBase.position.y = 0.04;
        const trayRim = new THREE.Mesh(
          new THREE.TorusGeometry(1.52, 0.045, 12, 36),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.24 })
        );
        trayRim.rotation.x = Math.PI / 2;
        trayRim.position.y = 0.08;
        trayGrp.add(trayBase, trayRim);
        addShadowDisc(trayGrp, 3.3, 3.3);
        addToolLabel(trayGrp, 'طبق معدني', 0, 0.28, 1.65, { scale: 0.82 });
        trayGrp.visible = false;
        appGroup.add(trayGrp);
        dynamicRefs.trayGrp = trayGrp;

        // Steel paperclips dynamically jumping between tray and palm (Figure 18, p40)
        const clipsGrp = new THREE.Group();
        const clipMat = new THREE.MeshStandardMaterial({
          color: 0xdbeafe,
          metalness: 0.94,
          roughness: 0.18,
        });
        const clipPositions: [number, number, number, number, number][] = [
          [-1.05, 1.24, -0.15, 0.1, 0.4],
          [-0.85, 1.26, 0.12, -0.2, -0.6],
          [-0.65, 1.25, 0.35, 0.25, 0.9],
          [-0.55, 1.28, -0.08, -0.1, 0.2],
          [-0.35, 1.24, -0.32, 0.15, 1.1],
          [-0.15, 1.29, 0.05, -0.15, -0.4],
          [0.05, 1.25, 0.28, 0.2, 0.7],
          [0.12, 1.32, -0.18, 0.08, 1.5],
          [0.28, 1.26, -0.25, -0.2, 0.3],
          [0.48, 1.30, 0.15, 0.18, -0.8],
          [0.65, 1.24, 0.02, -0.12, 0.5],
          [0.85, 1.26, -0.32, 0.22, 1.2],
          [0.75, 1.31, 0.22, -0.14, -0.5],
          [-0.25, 1.34, 0.04, 0.15, 0.8],
          [0.32, 1.35, -0.05, -0.12, -0.3],
          [1.02, 1.24, 0.2, 0.16, 0.6],
        ];
        clipPositions.forEach(([x, y, z, rz, ry], idx) => {
          const cp = createPaperclipMesh(clipMat);
          cp.position.set(x, y, z);
          cp.rotation.set(0.12, ry, rz);
          cp.scale.setScalar(1.18);
          cp.userData.trayPos = new THREE.Vector3(x * 0.85, 0.11 + (idx % 2) * 0.025, z * 0.85);
          cp.userData.palmPos = new THREE.Vector3(x, THREE.MathUtils.clamp(y, 1.24, 1.38), z);
          cp.userData.baseRz = rz;
          clipsGrp.add(cp);
        });
        addToolLabel(clipsGrp, 'مثبتات ورق فولاذية', -1.65, 0.45, 1.15, {
          border: 'rgba(148, 163, 184, 0.85)',
          scale: 0.9,
        });
        clipsGrp.visible = false;
        appGroup.add(clipsGrp);
        dynamicRefs.paperclipsGrp = clipsGrp;

        // Iron filings particles
        const fGrp = new THREE.Group();
        const filingGeo = new THREE.BoxGeometry(0.18, 0.025, 0.03);
        const filingMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.35 });
        for (let x = -3.8; x <= 3.8; x += 0.58) {
          for (let z = -2.2; z <= 2.2; z += 0.58) {
            if (Math.abs(x) < 1.8 && Math.abs(z) < 0.6) continue;
            const m = new THREE.Mesh(filingGeo, filingMat);
            const dx1 = x + 1.4, dz1 = z;
            const r1 = Math.pow(dx1 * dx1 + dz1 * dz1 + 0.15, 1.5);
            const dx2 = x - 1.4, dz2 = z;
            const r2 = Math.pow(dx2 * dx2 + dz2 * dz2 + 0.15, 1.5);
            const bx = dx1 / r1 - dx2 / r2;
            const bz = dz1 / r1 - dz2 / r2;
            m.position.set(x, 0.05, z);
            m.rotation.y = -Math.atan2(bz, bx);
            fGrp.add(m);
          }
        }
        const filingsLbl = addToolLabel(fGrp, 'برادة حديد', -3.0, 0.52, -1.6, {
          border: 'rgba(148, 163, 184, 0.8)',
          scale: 0.85,
        });
        dynamicRefs.filingsLabel = filingsLbl;
        appGroup.add(fGrp);
        dynamicRefs.filingsGroup = fGrp;

        // Realistic Brass-Bezel Pocket Compass
        const { group: compassGrp, needle } = buildPocketCompass(0.5);
        compassGrp.position.set(0, 0, 1.9);
        compassGrp.userData.inspectTag = 'compass';
        addShadowDisc(compassGrp, 1.3, 1.3);
        appGroup.add(compassGrp);
        addToolLabel(appGroup, 'بوصلة', 0, 0.65, 1.9, { scale: 0.82 });
        dynamicRefs.compassNeedle = needle;

        // Optional barrier (cardboard or water tank)
        const barrier = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 1.6, 3.2),
          new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85, transparent: true, opacity: 0.8 })
        );
        barrier.position.set(0, 0.82, 0.9);
        barrier.visible = false;
        appGroup.add(barrier);
        dynamicRefs.barrierMesh = barrier;

        const cbLbl = addToolLabel(appGroup, 'حاجز: كارتون', 0, 2.02, 0.9, {
          bg: 'rgba(120, 53, 15, 0.9)',
          border: 'rgba(245, 158, 11, 0.85)',
        });
        cbLbl.visible = false;
        dynamicRefs.cardboardLabel = cbLbl;

        const wLbl = addToolLabel(appGroup, 'حاجز: ماء', 0, 2.02, 0.9, {
          bg: 'rgba(12, 74, 110, 0.9)',
          border: 'rgba(56, 189, 248, 0.85)',
        });
        wLbl.visible = false;
        dynamicRefs.waterLabel = wLbl;
      }

      // ────────────────────────────────────────────────
      // 6. OHM'S LAW & SERIES / PARALLEL / SHORT CIRCUIT
      // ────────────────────────────────────────────────
      else if (mode === 'circuit_ohms_law') {
        // Battery / Power Supply (left) with (+) red & (-) blue jacks
        const psu = buildBoxUnit(2.1, 1.35, 1.25, 0x1e2d44, 0x0f172a);
        psu.position.set(-2.9, 0, 0.2);
        addShadowDisc(psu, 2.5, 1.6);
        const psuScr = createDigitalScreenCanvas();
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.68), new THREE.MeshBasicMaterial({ map: psuScr.texture }));
        pm.position.set(0, 0.86, 0.64);
        psu.add(pm);
        screens.push({ ctx: psuScr.ctx, texture: psuScr.texture, kind: 'psu' });
        addBananaJack(psu, -0.55, 0.28, 0.64, 0xef4444);
        addBananaJack(psu, 0.55, 0.28, 0.64, 0x2563eb);
        addToolLabel(psu, 'بطارية / مجهّز جهد', 0, 1.82, 0);
        appGroup.add(psu);

        // Realistic Knife Switch (front left) — grab/click the handle directly!
        const builtSw = buildRealisticKnifeSwitch(addBananaJack, {
          handleColor: st.switchClosed ? 0x10b981 : 0xef4444,
          interactiveTag: 'ohm_switch',
        });
        builtSw.group.position.set(-2.45, 0, 1.55);
        addShadowDisc(builtSw.group, 1.75, 1.15);
        interactiveHandles.push(builtSw.hitMesh);
        dynamicRefs.ohmSwitchLever = builtSw.leverPivot;
        dynamicRefs.switchHandleMat = builtSw.handleMat;
        dynamicRefs.switchLedMat = builtSw.indicatorMat;
        addToolLabel(builtSw.group, 'مفتاح (اضغط / اسحب)', 0, 1.18, 0, { scale: 0.82 });
        appGroup.add(builtSw.group);

        // Ammeter (top center) with (+) red & (-) blue jacks
        const amm = buildBoxUnit(1.9, 1.15, 1.1, 0x1e3a5f, 0x0f172a);
        amm.position.set(-0.2, 0, -1.35);
        addShadowDisc(amm, 2.3, 1.45);
        const ammScr = createDigitalScreenCanvas();
        const am = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.62), new THREE.MeshBasicMaterial({ map: ammScr.texture }));
        am.position.set(0, 0.72, 0.56);
        amm.add(am);
        screens.push({ ctx: ammScr.ctx, texture: ammScr.texture, kind: 'ammeter' });
        addBananaJack(amm, -0.55, 0.28, 0.56, 0xef4444);
        addBananaJack(amm, 0.55, 0.28, 0.56, 0x2563eb);
        addToolLabel(amm, 'أميتر (توالي)', 0, 1.62, 0, { border: 'rgba(251, 191, 36, 0.85)' });
        appGroup.add(amm);

        // Voltmeter (right) with (+) red & (-) blue jacks
        const vm = buildBoxUnit(1.95, 1.2, 1.1, 0x26354d, 0x0f172a);
        vm.position.set(2.85, 0, -0.45);
        addShadowDisc(vm, 2.35, 1.45);
        const vmScr = createDigitalScreenCanvas();
        const vmm = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.65), new THREE.MeshBasicMaterial({ map: vmScr.texture }));
        vmm.position.set(0, 0.76, 0.56);
        vm.add(vmm);
        screens.push({ ctx: vmScr.ctx, texture: vmScr.texture, kind: 'voltmeter' });
        addBananaJack(vm, -0.55, 0.28, 0.56, 0xef4444);
        addBananaJack(vm, 0.55, 0.28, 0.56, 0x2563eb);
        addToolLabel(vm, 'فولتميتر (توازي)', 0, 1.68, 0);
        appGroup.add(vm);

        // Two Realistic Pear Glass Bulbs with Coiled Tungsten Filaments
        const b1Built = buildRealisticBulbUnit(addBananaJack);
        b1Built.group.position.set(-0.6, 0, 1.15);
        b1Built.group.userData.inspectTag = 'circuit';
        addShadowDisc(b1Built.group, 1.55, 1.1);
        appGroup.add(b1Built.group);
        const b2Built = buildRealisticBulbUnit(addBananaJack);
        b2Built.group.position.set(1.15, 0, 1.15);
        b2Built.group.userData.inspectTag = 'circuit';
        addShadowDisc(b2Built.group, 1.55, 1.1);
        appGroup.add(b2Built.group);
        addToolLabel(appGroup, 'مصباح 1 (R₁)', -0.6, 1.72, 1.15, { scale: 0.85 });
        addToolLabel(appGroup, 'مصباح 2 (R₂)', 1.15, 1.72, 1.15, { scale: 0.85 });
        dynamicRefs.bulbGlow1 = b1Built.filamentMat;
        dynamicRefs.bulbGlass1 = b1Built.glassMat;
        dynamicRefs.bulbLight1 = b1Built.light;
        dynamicRefs.bulbHalo1 = b1Built.haloSprite;
        dynamicRefs.bulbHaloMat1 = b1Built.haloMat;
        dynamicRefs.bulbPool1 = b1Built.poolMesh;
        dynamicRefs.bulbPoolMat1 = b1Built.poolMat;
        dynamicRefs.bulbRingMat1 = b1Built.statusRingMat;
        dynamicRefs.bulbGlow2 = b2Built.filamentMat;
        dynamicRefs.bulbGlass2 = b2Built.glassMat;
        dynamicRefs.bulbLight2 = b2Built.light;
        dynamicRefs.bulbHalo2 = b2Built.haloSprite;
        dynamicRefs.bulbHaloMat2 = b2Built.haloMat;
        dynamicRefs.bulbPool2 = b2Built.poolMesh;
        dynamicRefs.bulbPoolMat2 = b2Built.poolMat;
        dynamicRefs.bulbRingMat2 = b2Built.statusRingMat;

        // Exact world coordinates for every jack
        const psuP = new THREE.Vector3(-3.45, 0.28, 0.84);
        const psuN = new THREE.Vector3(-2.35, 0.28, 0.84);
        const swL = new THREE.Vector3(-2.87, 0.16, 1.97);
        const swR = new THREE.Vector3(-2.03, 0.16, 1.97);
        const ammP = new THREE.Vector3(-0.75, 0.28, -0.79);
        const ammN = new THREE.Vector3(0.35, 0.28, -0.79);
        const vmP = new THREE.Vector3(2.3, 0.28, 0.11);
        const vmN = new THREE.Vector3(3.4, 0.28, 0.11);
        const b1P = new THREE.Vector3(-1.06, 0.22, 1.53);
        const b1N = new THREE.Vector3(-0.14, 0.22, 1.53);
        const b2P = new THREE.Vector3(0.69, 0.22, 1.53);
        const b2N = new THREE.Vector3(1.61, 0.22, 1.53);

        // Shared feed: PSU(+) -> Switch -> Ammeter(+)
        const feed1 = [psuP, new THREE.Vector3(-3.35, 0.45, 1.55), swL];
        const feed2 = [swR, new THREE.Vector3(-1.85, 0.65, 0.35), ammP];
        [feed1, feed2].forEach((pts) => {
          appGroup.add(createCurvedWire(pts, 0xef4444, 0.045));
          buildFlowParticles(new THREE.CatmullRomCurve3(pts), 4, 0xfde047);
        });

        // Helper for per-topology wired loops (every wire connects both + and -, plus parallel Voltmeter 2 leads)
        const wiresSingle = new THREE.Group();
        const sFeed = [ammN, new THREE.Vector3(-0.15, 0.68, 0.25), b1P];
        const sRet = [b1N, new THREE.Vector3(-1.25, 0.38, 0.72), psuN];
        const sVmP = [b1P, new THREE.Vector3(0.85, 0.55, 0.65), vmP];
        const sVmN = [b1N, new THREE.Vector3(1.55, 0.38, 0.75), vmN];
        wiresSingle.add(
          createCurvedWire(sFeed, 0xef4444, 0.045),
          createCurvedWire(sRet, 0x2563eb, 0.045),
          createCurvedWire(sVmP, 0xef4444, 0.036),
          createCurvedWire(sVmN, 0x2563eb, 0.036)
        );
        buildFlowParticles(new THREE.CatmullRomCurve3(sFeed), 4, 0xfde047, 'single', wiresSingle);
        buildFlowParticles(new THREE.CatmullRomCurve3(sRet), 4, 0x93c5fd, 'single', wiresSingle);
        appGroup.add(wiresSingle);
        dynamicRefs.wiresSingle = wiresSingle;

        const wiresSeries = new THREE.Group();
        const serFeed = [ammN, new THREE.Vector3(-0.25, 0.72, 0.25), b1P];
        const serMid = [b1N, new THREE.Vector3(0.28, 0.42, 1.72), b2P];
        const serRet = [b2N, new THREE.Vector3(0.35, 0.32, 2.38), new THREE.Vector3(-1.55, 0.35, 1.2), psuN];
        const serVmP = [b1P, new THREE.Vector3(0.8, 0.62, 0.52), vmP];
        const serVmN = [b2N, new THREE.Vector3(2.65, 0.42, 1.15), vmN];
        wiresSeries.add(
          createCurvedWire(serFeed, 0xef4444, 0.045),
          createCurvedWire(serMid, 0xf97316, 0.045),
          createCurvedWire(serRet, 0x2563eb, 0.045),
          createCurvedWire(serVmP, 0xef4444, 0.036),
          createCurvedWire(serVmN, 0x2563eb, 0.036)
        );
        buildFlowParticles(new THREE.CatmullRomCurve3(serFeed), 4, 0xfde047, 'series', wiresSeries);
        buildFlowParticles(new THREE.CatmullRomCurve3(serMid), 3, 0xfde047, 'series', wiresSeries);
        buildFlowParticles(new THREE.CatmullRomCurve3(serRet), 5, 0x93c5fd, 'series', wiresSeries);
        appGroup.add(wiresSeries);
        dynamicRefs.wiresSeries = wiresSeries;

        const wiresParallel = new THREE.Group();
        const parF1 = [ammN, new THREE.Vector3(-0.25, 0.72, 0.25), b1P];
        const parF2 = [ammN, new THREE.Vector3(0.65, 0.72, 0.25), b2P];
        const parR1 = [b1N, new THREE.Vector3(-1.15, 0.36, 0.75), psuN];
        const parR2 = [b2N, new THREE.Vector3(0.35, 0.32, 2.38), new THREE.Vector3(-1.45, 0.34, 1.25), psuN];
        const parVmP = [b2P, new THREE.Vector3(1.55, 0.56, 0.65), vmP];
        const parVmN = [b2N, new THREE.Vector3(2.65, 0.42, 1.15), vmN];
        wiresParallel.add(
          createCurvedWire(parF1, 0xef4444, 0.044),
          createCurvedWire(parF2, 0xef4444, 0.044),
          createCurvedWire(parR1, 0x2563eb, 0.044),
          createCurvedWire(parR2, 0x2563eb, 0.044),
          createCurvedWire(parVmP, 0xef4444, 0.036),
          createCurvedWire(parVmN, 0x2563eb, 0.036)
        );
        buildFlowParticles(new THREE.CatmullRomCurve3(parF1), 4, 0xfde047, 'parallel', wiresParallel);
        buildFlowParticles(new THREE.CatmullRomCurve3(parF2), 4, 0xfde047, 'parallel', wiresParallel);
        buildFlowParticles(new THREE.CatmullRomCurve3(parR1), 4, 0x93c5fd, 'parallel', wiresParallel);
        buildFlowParticles(new THREE.CatmullRomCurve3(parR2), 5, 0x93c5fd, 'parallel', wiresParallel);
        appGroup.add(wiresParallel);
        dynamicRefs.wiresParallel = wiresParallel;

        const wiresShort = new THREE.Group();
        const shBypass = [b1P, new THREE.Vector3(-0.6, 0.32, 2.2), b1N];
        wiresShort.add(
          createCurvedWire(serFeed, 0xef4444, 0.045),
          createCurvedWire(serMid, 0xf97316, 0.045),
          createCurvedWire(serRet, 0x2563eb, 0.045),
          createCurvedWire(shBypass, 0xdc2626, 0.072),
          createCurvedWire(serVmP, 0xef4444, 0.036),
          createCurvedWire(serVmN, 0x2563eb, 0.036)
        );
        buildFlowParticles(new THREE.CatmullRomCurve3(serFeed), 4, 0xfde047, 'short', wiresShort);
        buildFlowParticles(new THREE.CatmullRomCurve3(shBypass), 3, 0xfef08a, 'short', wiresShort);
        buildFlowParticles(new THREE.CatmullRomCurve3(serMid), 3, 0xfde047, 'short', wiresShort);
        buildFlowParticles(new THREE.CatmullRomCurve3(serRet), 5, 0x93c5fd, 'short', wiresShort);
        appGroup.add(wiresShort);
        dynamicRefs.wiresShort = wiresShort;

        const swLbl = addToolLabel(appGroup, 'سلك قصر غليظ', -0.6, 0.65, 2.35, {
          bg: 'rgba(127, 29, 29, 0.92)',
          border: 'rgba(239, 68, 68, 0.9)',
          scale: 0.82,
        });
        swLbl.visible = false;
        dynamicRefs.shortLabel = swLbl;

        // Wrong Ammeter Parallel jumper (shown when st.wrongAmmeterParallel is enabled)
        const wrongGrp = new THREE.Group();
        wrongGrp.add(
          createCurvedWire([psuP, new THREE.Vector3(-2.1, 0.92, -0.3), ammP], 0xdc2626, 0.055),
          createCurvedWire([psuN, new THREE.Vector3(-1.1, 0.85, -0.1), ammN], 0xdc2626, 0.055)
        );
        wrongGrp.visible = st.wrongAmmeterParallel;
        appGroup.add(wrongGrp);
        dynamicRefs.wrongAmmJumper = wrongGrp;
      }

      // ────────────────────────────────────────────────
      // 7. LEMON BATTERY & SIMPLE VOLTAIC CELL
      // ────────────────────────────────────────────────
      else if (mode === 'battery_lemon_cell') {
        // ─── A) Authentic 3D Lemon Battery (Figure 2, p81) ───
        const lemonGrp = new THREE.Group();
        lemonGrp.position.set(-1.35, 0, 0);
        addShadowDisc(lemonGrp, 2.8, 1.9);

        // Lathe profile for organic citrus lemon shape with pinched tips
        const lemonProfile: THREE.Vector2[] = [];
        for (let i = 0; i <= 24; i++) {
          const t = i / 24; // 0 = bottom tip, 1 = top tip
          const angle = t * Math.PI;
          const sinA = Math.sin(angle);
          const nipple = Math.pow(Math.max(0, 1 - Math.abs(t - 0.5) * 2), 6) * 0; // base smooth
          const pinch = t < 0.08 || t > 0.92 ? 0.14 * Math.sin(Math.min(t, 1 - t) / 0.08 * (Math.PI / 2)) : 0;
          const r = Math.max(0.015, Math.pow(sinA, 0.78) * 0.86 + pinch * 0.15 + nipple);
          const y = (t - 0.5) * 2.55;
          lemonProfile.push(new THREE.Vector2(r, y));
        }
        const lemonGeo = new THREE.LatheGeometry(lemonProfile, 36);
        const lemonTex = createLemonPeelTexture();
        const lemonMat = new THREE.MeshStandardMaterial({
          map: lemonTex,
          color: 0xfef08a,
          roughness: 0.56,
          metalness: 0.02,
          bumpMap: lemonTex,
          bumpScale: 0.035,
        });
        const lemonBody = new THREE.Mesh(lemonGeo, lemonMat);
        lemonBody.rotation.z = Math.PI / 2;
        lemonBody.position.y = 0.86;
        lemonBody.castShadow = true;
        lemonBody.receiveShadow = true;
        lemonGrp.add(lemonBody);

        // Small woody citrus stem & two glossy green leaves on the right tip
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.06, 0.28, 10),
          new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.85 })
        );
        stem.position.set(1.28, 0.92, 0);
        stem.rotation.z = -Math.PI / 2.2;
        lemonGrp.add(stem);

        const leafShape = new THREE.Shape();
        leafShape.moveTo(0, 0);
        leafShape.quadraticCurveTo(0.28, 0.26, 0.65, 0.02);
        leafShape.quadraticCurveTo(0.28, -0.22, 0, 0);
        const leafGeo = new THREE.ShapeGeometry(leafShape, 12);
        const leafMat = new THREE.MeshStandardMaterial({
          color: 0x16a34a,
          roughness: 0.45,
          metalness: 0.05,
          side: THREE.DoubleSide,
        });
        const leaf1 = new THREE.Mesh(leafGeo, leafMat);
        leaf1.position.set(1.3, 0.96, 0.02);
        leaf1.rotation.set(-0.55, 0.35, 0.62);
        const leaf2 = new THREE.Mesh(leafGeo, leafMat);
        leaf2.position.set(1.3, 0.94, -0.02);
        leaf2.rotation.set(0.45, -0.45, 0.95);
        leaf2.scale.setScalar(0.75);
        lemonGrp.add(leaf1, leaf2);

        // Copper strip / plate (+) inserted into left half of lemon
        const lemonCu = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 1.15, 0.07),
          new THREE.MeshStandardMaterial({ color: 0xc2410c, metalness: 0.92, roughness: 0.22 })
        );
        lemonCu.position.set(-0.48, 1.55, 0.02);
        lemonCu.rotation.z = 0.14;
        lemonCu.castShadow = true;
        lemonGrp.add(lemonCu);

        // Galvanized zinc-iron nail (−) with flat circular head inserted into right half
        const nailMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.94, roughness: 0.2 });
        const nailShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 1.18, 16), nailMat);
        nailShaft.position.set(0.5, 1.52, 0.02);
        nailShaft.rotation.z = -0.14;
        nailShaft.castShadow = true;
        const nailHead = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 18), nailMat);
        nailHead.position.set(0.58, 2.08, 0.02);
        nailHead.rotation.z = -0.14;
        lemonGrp.add(nailShaft, nailHead);

        // Curved red (+) and blue (−) jumper wires from lemon electrodes to galvanometer banana jacks
        const lp1 = [
          new THREE.Vector3(-0.56, 2.06, 0.02),
          new THREE.Vector3(1.05, 2.45, -0.35),
          new THREE.Vector3(2.9, 0.28, 0.64),
        ];
        const lp2 = [
          new THREE.Vector3(0.58, 2.06, 0.02),
          new THREE.Vector3(1.95, 1.9, 0.78),
          new THREE.Vector3(4.2, 0.28, 0.64),
        ];
        lemonGrp.add(createCurvedWire(lp1, 0xef4444, 0.044));
        lemonGrp.add(createCurvedWire(lp2, 0x2563eb, 0.044));

        // Labels for lemon cell
        addToolLabel(lemonGrp, 'حبة ليمون حامض', 0, 0.15, 1.25, {
          bg: 'rgba(113, 63, 18, 0.92)',
          border: 'rgba(250, 204, 21, 0.9)',
        });
        addToolLabel(lemonGrp, 'نحاس Cu (+)', -0.78, 2.52, 0.05, {
          bg: 'rgba(124, 45, 18, 0.92)',
          border: 'rgba(249, 115, 22, 0.9)',
          scale: 0.85,
        });
        addToolLabel(lemonGrp, 'مسمار خارصين Zn (−)', 0.78, 2.52, 0.05, {
          border: 'rgba(148, 163, 184, 0.9)',
          scale: 0.85,
        });

        appGroup.add(lemonGrp);
        dynamicRefs.lemonGrp = lemonGrp;

        // Animated flow particles on BOTH red (+) and blue (-) wires for lemon cell
        const lp1World = lp1.map((pt) => pt.clone().add(lemonGrp.position));
        const lp2World = lp2.map((pt) => pt.clone().add(lemonGrp.position));
        buildFlowParticles(new THREE.CatmullRomCurve3(lp1World), 4, 0xfca5a5, 'lemon');
        buildFlowParticles(new THREE.CatmullRomCurve3(lp2World), 5, 0xfde047, 'lemon');

        // ─── B) Simple Voltaic Cell (Glass Beaker + H₂SO₄, Figure 3, p82) ───
        const voltaicGrp = new THREE.Group();
        addShadowDisc(voltaicGrp, 2.6, 2.6);
        voltaicGrp.position.set(-1.3, 0, 0);
        const beaker = new THREE.Mesh(
          createBeakerGeometry(1.1, 1.0, 2.0),
          new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.3, roughness: 0.06, clearcoat: 1.0, depthWrite: false })
        );
        beaker.position.set(0, 0, 0);
        const liquid = new THREE.Mesh(
          new THREE.CylinderGeometry(0.98, 0.94, 1.35, 32),
          new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.56, roughness: 0.1, clearcoat: 0.85 })
        );
        liquid.position.set(0, 0.72, 0);
        const meniscus = new THREE.Mesh(
          new THREE.TorusGeometry(0.97, 0.02, 8, 36),
          new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.7 })
        );
        meniscus.rotation.x = Math.PI / 2;
        meniscus.position.set(0, 1.4, 0);
        const cu = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 2.2, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xc2410c, metalness: 0.94, roughness: 0.2 })
        );
        cu.position.set(-0.48, 1.35, 0);
        const zn = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 2.2, 0.08),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.94, roughness: 0.22 })
        );
        zn.position.set(0.48, 1.35, 0);
        const clipMat = new THREE.MeshStandardMaterial({ color: 0xd4a020, metalness: 0.94, roughness: 0.18 });
        const cuClip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.14), clipMat);
        cuClip.position.set(-0.48, 2.38, 0);
        const znClip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.14), clipMat);
        znClip.position.set(0.48, 2.38, 0);
        voltaicGrp.add(beaker, liquid, meniscus, cu, zn, cuClip, znClip);

        const vp1 = [new THREE.Vector3(-0.48, 2.35, 0), new THREE.Vector3(1.15, 2.5, -0.35), new THREE.Vector3(2.85, 0.28, 0.64)];
        const vp2 = [new THREE.Vector3(0.48, 2.35, 0), new THREE.Vector3(1.85, 1.9, 0.75), new THREE.Vector3(4.15, 0.28, 0.64)];
        voltaicGrp.add(createCurvedWire(vp1, 0xef4444, 0.044));
        voltaicGrp.add(createCurvedWire(vp2, 0x2563eb, 0.044));

        addToolLabel(voltaicGrp, 'حامض كبريتيك H₂SO₄', 0, 0.2, 1.35, {
          bg: 'rgba(12, 74, 110, 0.9)',
          border: 'rgba(56, 189, 248, 0.9)',
        });
        addToolLabel(voltaicGrp, 'صفيحة نحاس Cu (+)', -0.78, 2.85, 0, {
          bg: 'rgba(124, 45, 18, 0.92)',
          border: 'rgba(249, 115, 22, 0.9)',
          scale: 0.85,
        });
        addToolLabel(voltaicGrp, 'صفيحة خارصين Zn (−)', 0.78, 2.85, 0, {
          border: 'rgba(148, 163, 184, 0.9)',
          scale: 0.85,
        });

        voltaicGrp.visible = st.cellType === 'voltaic';
        lemonGrp.visible = st.cellType === 'lemon';
        appGroup.add(voltaicGrp);
        dynamicRefs.voltaicGrp = voltaicGrp;

        const vp1World = vp1.map((pt) => pt.clone().add(voltaicGrp.position));
        const vp2World = vp2.map((pt) => pt.clone().add(voltaicGrp.position));
        buildFlowParticles(new THREE.CatmullRomCurve3(vp1World), 4, 0xfca5a5, 'voltaic');
        buildFlowParticles(new THREE.CatmullRomCurve3(vp2World), 5, 0xfde047, 'voltaic');

        // Shared Galvanometer with (+) red and (-) blue banana jacks
        const galv = buildBoxUnit(2.3, 1.5, 1.25, 0x1e2d44, 0x0f172a);
        galv.position.set(2.2, 0, 0);
        addShadowDisc(galv, 2.8, 1.7);
        const gScr = createDigitalScreenCanvas();
        const gm = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.75), new THREE.MeshBasicMaterial({ map: gScr.texture }));
        gm.position.set(0, 0.92, 0.64);
        galv.add(gm);
        addBananaJack(galv, -0.65, 0.28, 0.64, 0xef4444);
        addBananaJack(galv, 0.65, 0.28, 0.64, 0x2563eb);
        screens.push({ ctx: gScr.ctx, texture: gScr.texture, kind: 'galv' });
        addToolLabel(galv, 'كلفانوميتر / ملي أميتر', 0, 1.98, 0, { border: 'rgba(52, 211, 153, 0.85)' });
        appGroup.add(galv);
      }

      // ────────────────────────────────────────────────
      // 8. POWER & SAFETY (220V Mains L / N / E + Fuse + Earth Rod + Load)
      // ────────────────────────────────────────────────
      else if (mode === 'power_safety_lab') {
        const panel = buildBoxUnit(2.5, 1.7, 1.15, 0x1e2d44, 0x0f172a);
        panel.position.set(-2.6, 0, 0);
        addShadowDisc(panel, 2.9, 1.5);
        const scr = createDigitalScreenCanvas();
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.85), new THREE.MeshBasicMaterial({ map: scr.texture }));
        m.position.set(0, 1.05, 0.59);
        panel.add(m);
        screens.push({ ctx: scr.ctx, texture: scr.texture, kind: 'power' });
        addBananaJack(panel, -0.75, 0.3, 0.59, 0xef4444); // L
        addBananaJack(panel, 0, 0.3, 0.59, 0x2563eb); // N
        addBananaJack(panel, 0.75, 0.3, 0.59, 0x10b981); // E
        addToolLabel(panel, 'مصدر 220V AC (L/N/E)', 0, 2.15, 0, { border: 'rgba(250, 204, 21, 0.85)' });
        appGroup.add(panel);

        // Glass Fuse holder in center with L_in & L_out terminals
        const fBase = buildBoxUnit(2.1, 0.55, 0.9, 0x334155, 0x0f172a);
        fBase.position.set(0.3, 0, 0);
        addShadowDisc(fBase, 2.4, 1.2);
        const glassTube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.22, 1.25, 24),
          new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.35, depthWrite: false })
        );
        glassTube.rotation.z = Math.PI / 2;
        glassTube.position.y = 0.85;
        const fuseWire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.032, 1.24, 12),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.35, metalness: 0.9 })
        );
        fuseWire.rotation.z = Math.PI / 2;
        fuseWire.position.y = 0.85;
        addBananaJack(fBase, -0.82, 0.32, 0.46, 0xef4444);
        addBananaJack(fBase, 0.82, 0.32, 0.46, 0xef4444);
        fBase.add(glassTube, fuseWire);
        addToolLabel(fBase, 'فاصم أمان (توالي مع الحي L)', 0, 1.5, 0, { border: 'rgba(251, 191, 36, 0.85)' });
        dynamicRefs.fuseWire = fuseWire;
        appGroup.add(fBase);

        // Load block right with L / N / E terminals + load indicator bulb
        const load = buildBoxUnit(2.1, 1.25, 1.3, 0x0f2544, 0x38bdf8);
        load.position.set(3.0, 0, 0);
        load.userData.inspectTag = 'appliances';
        addShadowDisc(load, 2.5, 1.65);
        addBananaJack(load, -0.7, 0.3, 0.66, 0xef4444); // L
        addBananaJack(load, 0, 0.3, 0.66, 0x2563eb); // N
        addBananaJack(load, 0.7, 0.3, 0.66, 0x10b981); // E
        const loadBulbMat = new THREE.MeshStandardMaterial({
          color: 0xfef3c7,
          emissive: 0xfbbf24,
          emissiveIntensity: 0.2,
          roughness: 0.15,
        });
        const loadBulb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 24), loadBulbMat);
        loadBulb.position.set(0, 1.64, 0);
        const loadLight = new THREE.PointLight(0xfbbf24, 0, 5);
        loadLight.position.set(0, 1.75, 0);
        load.add(loadBulb, loadLight);
        dynamicRefs.bulbGlow1 = loadBulbMat;
        dynamicRefs.bulbLight1 = loadLight;
        addToolLabel(load, 'أجهزة منزلية (توازي)', 0, 2.28, 0);
        appGroup.add(load);

        // Copper Earthing Stake / Plate (وتد التأريض)
        const earthRodGrp = new THREE.Group();
        earthRodGrp.position.set(3.0, 0, -1.55);
        const earthPad = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.5, 0.12, 24),
          new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.75 })
        );
        earthPad.position.y = 0.06;
        const copperStake = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.06, 0.85, 16),
          new THREE.MeshStandardMaterial({ color: 0xc2410c, metalness: 0.9, roughness: 0.22 })
        );
        copperStake.position.y = 0.45;
        earthRodGrp.add(earthPad, copperStake);
        addToolLabel(earthRodGrp, 'سلك وتد التأريض (E)', 0, 1.15, 0, {
          bg: 'rgba(6, 78, 59, 0.92)',
          border: 'rgba(16, 185, 129, 0.9)',
          scale: 0.82,
        });
        appGroup.add(earthRodGrp);

        // L (Live - Red) through Fuse in series
        const l1 = [new THREE.Vector3(-3.35, 0.3, 0.59), new THREE.Vector3(-1.95, 0.52, 0.98), new THREE.Vector3(-0.52, 0.32, 0.46)];
        const l2 = [new THREE.Vector3(1.12, 0.32, 0.46), new THREE.Vector3(1.7, 0.48, 0.88), new THREE.Vector3(2.3, 0.3, 0.66)];
        // N (Neutral - Blue) return wire
        const nWire = [new THREE.Vector3(3.0, 0.3, 0.66), new THREE.Vector3(0.3, 0.28, 1.55), new THREE.Vector3(-2.6, 0.3, 0.59)];
        // E (Earth - Green) chassis & panel to earth rod
        const e1 = [new THREE.Vector3(-1.85, 0.3, 0.59), new THREE.Vector3(0.5, 0.18, -1.25), new THREE.Vector3(3.0, 0.72, -1.55)];
        const e2 = [new THREE.Vector3(3.7, 0.3, 0.66), new THREE.Vector3(4.25, 0.38, -0.55), new THREE.Vector3(3.0, 0.72, -1.55)];

        [l1, l2].forEach((pts) => {
          appGroup.add(createCurvedWire(pts, 0xef4444, 0.052));
          buildFlowParticles(new THREE.CatmullRomCurve3(pts), 4, 0xfde047, 'power');
        });
        appGroup.add(createCurvedWire(nWire, 0x2563eb, 0.048));
        buildFlowParticles(new THREE.CatmullRomCurve3(nWire), 5, 0x93c5fd, 'power');
        appGroup.add(createCurvedWire(e1, 0x10b981, 0.044));
        appGroup.add(createCurvedWire(e2, 0x10b981, 0.044));
      }

      // ────────────────────────────────────────────────
      // 9. OERSTED & ELECTROMAGNET (Full 2-wire circuit: Battery + Switch + Solenoid)
      // ────────────────────────────────────────────────
      else if (mode === 'electromagnetism_oersted') {
        const core = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.42, 3.2, 24),
          new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.9, roughness: 0.3 })
        );
        core.rotation.z = Math.PI / 2;
        core.position.set(-0.6, 1.25, 0);
        appGroup.add(core);

        // Solenoid copper windings
        const coilMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.92, roughness: 0.22 });
        for (let i = -5; i <= 5; i++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.055, 12, 28), coilMat);
          ring.rotation.y = Math.PI / 2;
          ring.position.set(-0.6 + i * 0.24, 1.25, 0);
          appGroup.add(ring);
        }

        // Terminal plinth under solenoid ends with + (red) and - (blue) jacks
        const coilBase = buildBoxUnit(3.1, 0.22, 0.72, 0x1e293b, 0x0f172a);
        coilBase.position.set(-0.6, 0, 0);
        addShadowDisc(coilBase, 3.4, 1.0);
        addBananaJack(coilBase, -1.25, 0.14, 0.37, 0x2563eb);
        addBananaJack(coilBase, 1.25, 0.14, 0.37, 0xef4444);
        appGroup.add(coilBase);
        // Leads from solenoid ends down to terminal jacks
        appGroup.add(
          createCurvedWire([new THREE.Vector3(-1.8, 0.85, 0), new THREE.Vector3(-1.85, 0.45, 0.25), new THREE.Vector3(-1.85, 0.14, 0.37)], 0x2563eb, 0.036),
          createCurvedWire([new THREE.Vector3(0.6, 0.85, 0), new THREE.Vector3(0.65, 0.45, 0.25), new THREE.Vector3(0.65, 0.14, 0.37)], 0xef4444, 0.036)
        );

        // DC Battery unit (right)
        const bat = buildBoxUnit(1.9, 1.15, 1.05, 0x1e2d44, 0x0f172a);
        bat.position.set(2.85, 0, -0.75);
        addShadowDisc(bat, 2.3, 1.4);
        const batScr = createDigitalScreenCanvas(320, 120);
        drawDigitalScreen(batScr.ctx, batScr.texture, 'DC BATTERY', '1.5 V', 'ORSTED', '#facc15');
        const batM = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.55), new THREE.MeshBasicMaterial({ map: batScr.texture }));
        batM.position.set(0, 0.72, 0.54);
        bat.add(batM);
        addBananaJack(bat, -0.55, 0.25, 0.54, 0xef4444);
        addBananaJack(bat, 0.55, 0.25, 0.54, 0x2563eb);
        addToolLabel(bat, 'بطارية 1.5V', 0, 1.62, 0);
        appGroup.add(bat);

        // Realistic Knife Switch (front right) — grab/click to energize solenoid!
        const builtOSw = buildRealisticKnifeSwitch(addBananaJack, {
          handleColor: st.emCurrentA > 0 ? 0x10b981 : 0xef4444,
          interactiveTag: 'oersted_switch',
        });
        builtOSw.group.position.set(2.6, 0, 1.35);
        addShadowDisc(builtOSw.group, 1.7, 1.1);
        interactiveHandles.push(builtOSw.hitMesh);
        dynamicRefs.oerstedSwitchLever = builtOSw.leverPivot;
        dynamicRefs.oerstedHandleMat = builtOSw.handleMat;
        dynamicRefs.oerstedLedMat = builtOSw.indicatorMat;
        addToolLabel(builtOSw.group, 'مفتاح (اضغط / اسحب)', 0, 1.12, 0, { scale: 0.82 });
        appGroup.add(builtOSw.group);

        // Both (+) and (-) wires completing circuit: Battery+ -> Switch -> Solenoid+ & Solenoid- -> Battery-
        const ow1 = [new THREE.Vector3(2.3, 0.25, -0.21), new THREE.Vector3(3.15, 0.52, 0.65), new THREE.Vector3(3.05, 0.15, 1.75)];
        const ow2 = [new THREE.Vector3(2.15, 0.15, 1.75), new THREE.Vector3(1.4, 0.45, 1.05), new THREE.Vector3(0.65, 0.14, 0.37)];
        const ow3 = [new THREE.Vector3(-1.85, 0.14, 0.37), new THREE.Vector3(-0.2, 0.38, -1.65), new THREE.Vector3(3.4, 0.25, -0.21)];
        [ow1, ow2].forEach((pts) => {
          appGroup.add(createCurvedWire(pts, 0xef4444, 0.044));
          buildFlowParticles(new THREE.CatmullRomCurve3(pts), 4, 0xfde047, 'oersted');
        });
        appGroup.add(createCurvedWire(ow3, 0x2563eb, 0.044));
        buildFlowParticles(new THREE.CatmullRomCurve3(ow3), 5, 0x93c5fd, 'oersted');

        // Brass-Bezel Compass needle pivoting live
        const { group: oCompassGrp, needle } = buildPocketCompass(0.58);
        oCompassGrp.position.set(-0.6, 0, 1.65);
        oCompassGrp.userData.inspectTag = 'compass';
        addShadowDisc(oCompassGrp, 1.45, 1.45);
        appGroup.add(oCompassGrp);
        addToolLabel(appGroup, 'ملف لولبي + قلب حديد', -0.6, 2.22, 0, { border: 'rgba(245, 158, 11, 0.85)' });
        addToolLabel(appGroup, 'إبرة بوصلة', -0.6, 0.72, 1.65, { scale: 0.85 });
        dynamicRefs.compassNeedle = needle;

        const flGrp = new THREE.Group();
        for (let k = 1; k <= 3; k++) {
          const fr = new THREE.Mesh(
            new THREE.TorusGeometry(0.95 + k * 0.45, 0.02, 8, 48),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
          );
          fr.rotation.x = Math.PI / 2;
          fr.position.set(-0.6, 1.25, 0);
          flGrp.add(fr);
        }
        appGroup.add(flGrp);
        dynamicRefs.fieldLinesGrp = flGrp;
      }

      // ────────────────────────────────────────────────
      // 10. ELECTROMAGNETIC INDUCTION & AC/DC GENERATOR (Slip Rings / Commutator + Brushes + Dual Wires)
      // ────────────────────────────────────────────────
      else if (mode === 'electromagnetic_induction') {
        const nPole = new THREE.Mesh(
          createBeveledChassisGeometry(1.1, 1.45, 1.8, 0.06),
          new THREE.MeshPhysicalMaterial({ color: 0xdc2626, roughness: 0.24, metalness: 0.26, clearcoat: 0.8 })
        );
        nPole.position.set(-2.3, 0.35, 0);
        nPole.castShadow = true;
        const sPole = new THREE.Mesh(
          createBeveledChassisGeometry(1.1, 1.45, 1.8, 0.06),
          new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, roughness: 0.24, metalness: 0.26, clearcoat: 0.8 })
        );
        sPole.position.set(1.3, 0.35, 0);
        sPole.castShadow = true;
        appGroup.add(nPole, sPole);

        const rotor = new THREE.Group();
        rotor.position.set(-0.5, 1.1, 0);
        const frame = new THREE.Mesh(
          new THREE.TorusGeometry(0.92, 0.06, 12, 4),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.92, roughness: 0.2 })
        );
        frame.rotation.z = Math.PI / 4;
        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 2.9, 16),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9 })
        );
        shaft.rotation.x = Math.PI / 2;
        shaft.position.z = 0.2;
        rotor.add(frame, shaft);

        // AC Slip Rings (حلقتا الزلق)
        const slipRingsGrp = new THREE.Group();
        const ringMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.92, roughness: 0.2 });
        const sr1 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 12, 24), ringMat);
        sr1.position.z = 1.05;
        const sr2 = sr1.clone();
        sr2.position.z = 1.32;
        slipRingsGrp.add(sr1, sr2);
        rotor.add(slipRingsGrp);
        dynamicRefs.slipRingsGrp = slipRingsGrp;

        // DC Split-Ring Commutator (المبادل)
        const commutatorGrp = new THREE.Group();
        const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.26, 20, 1, false, 0.15, Math.PI - 0.3), ringMat);
        c1.rotation.x = Math.PI / 2;
        c1.position.z = 1.18;
        const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.26, 20, 1, false, Math.PI + 0.15, Math.PI - 0.3), ringMat);
        c2.rotation.x = Math.PI / 2;
        c2.position.z = 1.18;
        commutatorGrp.add(c1, c2);
        commutatorGrp.visible = st.genType === 'dc';
        slipRingsGrp.visible = st.genType === 'ac';
        rotor.add(commutatorGrp);
        dynamicRefs.commutatorGrp = commutatorGrp;

        appGroup.add(rotor);
        dynamicRefs.rotorCoil = rotor;

        // Stationary Brush Holder & 2 Carbon Brushes (فرشتا كربون)
        const brushBase = buildBoxUnit(1.2, 0.45, 0.65, 0x1e293b, 0x0f172a);
        brushBase.position.set(-0.5, 0, 1.2);
        addShadowDisc(brushBase, 1.4, 0.9);
        const brushMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
        const br1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.16), brushMat);
        br1.position.set(-0.24, 0.68, -0.1);
        const br2 = br1.clone();
        br2.position.set(0.24, 0.68, 0.12);
        brushBase.add(br1, br2);
        addBananaJack(brushBase, -0.35, 0.25, 0.34, 0xef4444);
        addBananaJack(brushBase, 0.35, 0.25, 0.34, 0x2563eb);
        addToolLabel(brushBase, 'حلقتان / مبادل + فرشتان', 0, 0.2, 0.95, { scale: 0.78 });
        appGroup.add(brushBase);

        // Oscilloscope live waveform with (+) red & (-) blue jacks
        const oscBox = buildBoxUnit(2.3, 1.6, 1.0, 0x0f172a, 0x334155);
        oscBox.position.set(3.4, 0, -0.5);
        addShadowDisc(oscBox, 2.7, 1.4);
        const oscC = createDigitalScreenCanvas(400, 220);
        const oscM = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.05), new THREE.MeshBasicMaterial({ map: oscC.texture }));
        oscM.position.set(0, 0.95, 0.52);
        oscBox.add(oscM);
        addBananaJack(oscBox, -0.68, 0.26, 0.52, 0xef4444);
        addBananaJack(oscBox, 0.68, 0.26, 0.52, 0x2563eb);
        addToolLabel(oscBox, 'راسم إشارة / كلفانوميتر', 0, 2.02, 0, { border: 'rgba(52, 211, 153, 0.85)' });
        appGroup.add(oscBox);

        // Dual wires from Carbon Brushes into Oscilloscope jacks
        const gw1 = [new THREE.Vector3(-0.85, 0.25, 1.54), new THREE.Vector3(0.95, 0.45, 1.1), new THREE.Vector3(2.72, 0.26, 0.02)];
        const gw2 = [new THREE.Vector3(-0.15, 0.25, 1.54), new THREE.Vector3(2.05, 0.38, 1.35), new THREE.Vector3(4.08, 0.26, 0.02)];
        appGroup.add(createCurvedWire(gw1, 0xef4444, 0.044), createCurvedWire(gw2, 0x2563eb, 0.044));
        buildFlowParticles(new THREE.CatmullRomCurve3(gw1), 4, 0xfde047, 'gen');
        buildFlowParticles(new THREE.CatmullRomCurve3(gw2), 4, 0x93c5fd, 'gen');

        addToolLabel(appGroup, 'قطب شمالي N', -2.3, 2.2, 0, { border: 'rgba(239, 68, 68, 0.85)', scale: 0.85 });
        addToolLabel(appGroup, 'ملف دوّار', -0.5, 2.38, 0, { border: 'rgba(250, 204, 21, 0.85)', scale: 0.85 });
        addToolLabel(appGroup, 'قطب جنوبي S', 1.3, 2.2, 0, { border: 'rgba(37, 99, 235, 0.85)', scale: 0.85 });
        dynamicRefs.oscCanvas = oscC;
      }

      // ────────────────────────────────────────────────
      // 11. TRANSFORMER (Primary Source -> Primary Coil -> Core -> Secondary Coil -> Load)
      // ────────────────────────────────────────────────
      else if (mode === 'transformer_lab') {
        // Primary Source (left)
        const inBox = buildBoxUnit(2.05, 1.35, 1.15, 0x1e2d44, 0x0f172a);
        inBox.position.set(-3.3, 0, 0);
        addShadowDisc(inBox, 2.4, 1.5);
        const iScr = createDigitalScreenCanvas();
        const im = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.68), new THREE.MeshBasicMaterial({ map: iScr.texture }));
        im.position.set(0, 0.85, 0.59);
        inBox.add(im);
        screens.push({ ctx: iScr.ctx, texture: iScr.texture, kind: 'tr_in' });
        addBananaJack(inBox, -0.52, 0.28, 0.59, 0xef4444);
        addBananaJack(inBox, 0.52, 0.28, 0.59, 0x2563eb);
        addToolLabel(inBox, 'مصدر أولي V₁', 0, 1.82, 0, { border: 'rgba(249, 115, 22, 0.85)', scale: 0.88 });
        appGroup.add(inBox);

        // Closed beveled laminated soft iron core centered at x = 0
        const coreMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.9, roughness: 0.3 });
        const top = new THREE.Mesh(createBeveledChassisGeometry(2.92, 0.5, 0.92, 0.035), coreMat);
        top.position.set(0, 2.0, 0);
        const bot = new THREE.Mesh(createBeveledChassisGeometry(2.92, 0.5, 0.92, 0.035), coreMat);
        bot.position.set(0, 0.03, 0);
        const leftL = new THREE.Mesh(createBeveledChassisGeometry(0.56, 1.98, 0.92, 0.03), coreMat);
        leftL.position.set(-1.17, 0.28, 0);
        const rightL = new THREE.Mesh(createBeveledChassisGeometry(0.56, 1.98, 0.92, 0.03), coreMat);
        rightL.position.set(1.17, 0.28, 0);
        appGroup.add(top, bot, leftL, rightL);

        const cMat1 = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.94, roughness: 0.2 });
        const cMat2 = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.9, roughness: 0.22 });
        const flangeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.25 });
        [-1.17, 1.17].forEach((cx) => {
          [0.58, 1.88].forEach((cy) => {
            const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.06, 26), flangeMat);
            fl.position.set(cx, cy, 0);
            appGroup.add(fl);
          });
        });
        for (let i = 0; i < 10; i++) {
          const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.046, 10, 26), cMat1);
          r1.rotation.x = Math.PI / 2;
          r1.position.set(-1.17, 0.68 + i * 0.125, 0);
          const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.046, 10, 26), cMat2);
          r2.rotation.x = Math.PI / 2;
          r2.position.set(1.17, 0.68 + i * 0.125, 0);
          appGroup.add(r1, r2);
        }

        // Coil terminal blocks with 2 jacks each
        const termPri = buildBoxUnit(1.15, 0.22, 0.45, 0x1e293b, 0x0f172a);
        termPri.position.set(-1.17, 0, 0.72);
        addBananaJack(termPri, -0.35, 0.14, 0.24, 0xef4444);
        addBananaJack(termPri, 0.35, 0.14, 0.24, 0x2563eb);
        const termSec = buildBoxUnit(1.15, 0.22, 0.45, 0x1e293b, 0x0f172a);
        termSec.position.set(1.17, 0, 0.72);
        addBananaJack(termSec, -0.35, 0.14, 0.24, 0xef4444);
        addBananaJack(termSec, 0.35, 0.14, 0.24, 0x2563eb);
        appGroup.add(termPri, termSec);

        const flux = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 1.98, 0.12),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25, wireframe: true })
        );
        flux.position.set(0, 1.26, 0);
        appGroup.add(flux);
        dynamicRefs.fluxRing = flux;

        // Secondary Meter + Load Bulb (right)
        const outBox = buildBoxUnit(2.05, 1.35, 1.15, 0x1e2d44, 0x0f172a);
        outBox.position.set(3.3, 0, 0);
        addShadowDisc(outBox, 2.4, 1.5);
        const oScr = createDigitalScreenCanvas();
        const om = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.68), new THREE.MeshBasicMaterial({ map: oScr.texture }));
        om.position.set(0, 0.85, 0.59);
        outBox.add(om);
        addBananaJack(outBox, -0.52, 0.28, 0.59, 0xef4444);
        addBananaJack(outBox, 0.52, 0.28, 0.59, 0x2563eb);
        screens.push({ ctx: oScr.ctx, texture: oScr.texture, kind: 'tr_out' });
        appGroup.add(outBox);

        const bulbSock = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.34, 0.24, 20),
          new THREE.MeshStandardMaterial({ color: 0xd4a020, metalness: 0.94, roughness: 0.2 })
        );
        bulbSock.position.set(3.3, 1.48, 0);
        const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xffaa00, emissiveIntensity: 0.25, roughness: 0.2 });
        const bulbFil = new THREE.Mesh(createFilamentCoilGeometry(), bulbMat);
        bulbFil.position.set(3.3, 1.56, 0);
        const bulbGlass = new THREE.Mesh(
          createPearBulbGeometry(),
          new THREE.MeshPhysicalMaterial({ color: 0xfff8eb, transparent: true, opacity: 0.34, roughness: 0.07, clearcoat: 1.0, depthWrite: false })
        );
        bulbGlass.position.set(3.3, 1.55, 0);
        bulbGlass.renderOrder = 3;
        appGroup.add(bulbSock, bulbFil, bulbGlass);
        dynamicRefs.bulbGlow1 = bulbMat;

        // Primary 2-wire circuit (inBox -> Primary coil)
        const tp1 = [new THREE.Vector3(-3.82, 0.28, 0.59), new THREE.Vector3(-2.6, 0.52, 1.15), new THREE.Vector3(-1.52, 0.14, 0.96)];
        const tp2 = [new THREE.Vector3(-2.78, 0.28, 0.59), new THREE.Vector3(-1.8, 0.35, 1.18), new THREE.Vector3(-0.82, 0.14, 0.96)];
        appGroup.add(createCurvedWire(tp1, 0xef4444, 0.044), createCurvedWire(tp2, 0x2563eb, 0.044));
        buildFlowParticles(new THREE.CatmullRomCurve3(tp1), 4, 0xfde047, 'tr_pri');
        buildFlowParticles(new THREE.CatmullRomCurve3(tp2), 4, 0x93c5fd, 'tr_pri');

        // Secondary 2-wire circuit (Secondary coil -> outBox & Load bulb)
        const ts1 = [new THREE.Vector3(0.82, 0.14, 0.96), new THREE.Vector3(1.8, 0.52, 1.18), new THREE.Vector3(2.78, 0.28, 0.59)];
        const ts2 = [new THREE.Vector3(1.52, 0.14, 0.96), new THREE.Vector3(2.6, 0.35, 1.15), new THREE.Vector3(3.82, 0.28, 0.59)];
        appGroup.add(createCurvedWire(ts1, 0xef4444, 0.044), createCurvedWire(ts2, 0x2563eb, 0.044));
        buildFlowParticles(new THREE.CatmullRomCurve3(ts1), 4, 0xfde047, 'tr_sec');
        buildFlowParticles(new THREE.CatmullRomCurve3(ts2), 4, 0x93c5fd, 'tr_sec');

        addToolLabel(appGroup, 'ملف ابتدائي (N₁)', -1.17, 2.95, 0, { border: 'rgba(249, 115, 22, 0.85)', scale: 0.85 });
        addToolLabel(appGroup, 'قلب حديد مغلق', 0, 2.95, 0, { border: 'rgba(148, 163, 184, 0.85)', scale: 0.85 });
        addToolLabel(appGroup, 'ملف ثانوي (N₂)', 1.17, 2.95, 0, { scale: 0.85 });
        addToolLabel(appGroup, 'مصباح حمل / V₂', 3.3, 2.62, 0, { border: 'rgba(250, 204, 21, 0.85)', scale: 0.88 });
      }

      // ────────────────────────────────────────────────
      // 12. ENERGY SOURCES (Solar / Wind / Hydro wired to Power Collector Meter & Load Bulb)
      // ────────────────────────────────────────────────
      else if (mode === 'energy_sources_lab') {
        // Solar Panel (silicon wafer grid + aluminum frame) + Junction Box
        const solarTex = createSolarCellTexture();
        const spMat = new THREE.MeshPhysicalMaterial({ map: solarTex, emissive: 0x0284c7, emissiveIntensity: 0.32, metalness: 0.65, roughness: 0.16, clearcoat: 0.95 });
        const panelFrame = new THREE.Mesh(createBeveledChassisGeometry(2.42, 0.12, 1.66, 0.025), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.24 }));
        panelFrame.position.set(-2.7, 1.29, -0.75);
        panelFrame.rotation.x = 0.45;
        panelFrame.userData.inspectTag = 'energy';
        const panel = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.04, 1.5), spMat);
        panel.position.set(0, 0.11, 0);
        panelFrame.add(panel);
        const pPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.25, 18), new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.28 }));
        pPole.position.set(-2.7, 0.65, -0.75);
        const sJunc = buildBoxUnit(0.9, 0.24, 0.48, 0x1e293b, 0x0f172a);
        sJunc.position.set(-2.7, 0, -0.15);
        addBananaJack(sJunc, -0.25, 0.14, 0.25, 0xef4444);
        addBananaJack(sJunc, 0.25, 0.14, 0.25, 0x2563eb);
        appGroup.add(panelFrame, pPole, sJunc);
        dynamicRefs.solarMat = spMat;

        // Wind Turbine (tapered mast + nacelle + nose spinner) + Junction Box
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.18, 2.7, 20), new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.24, clearcoat: 0.5 }));
        tower.position.set(0, 1.35, -1.25);
        const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.48, 18), new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.2, clearcoat: 0.6 }));
        nacelle.rotation.x = Math.PI / 2;
        nacelle.position.set(0, 2.7, -1.22);
        appGroup.add(nacelle);
        const hub = new THREE.Group();
        hub.position.set(0, 2.7, -0.98);
        const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 18), new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.2, clearcoat: 0.7 }));
        noseCone.rotation.x = Math.PI / 2;
        noseCone.position.z = 0.08;
        hub.add(noseCone);
        for (let b = 0; b < 3; b++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.04), new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.2, clearcoat: 0.6 }));
          blade.position.y = 0.68;
          blade.rotation.y = 0.18;
          const pivot = new THREE.Group();
          pivot.rotation.z = (b * Math.PI * 2) / 3;
          pivot.add(blade);
          hub.add(pivot);
        }
        const wJunc = buildBoxUnit(0.9, 0.24, 0.48, 0x1e293b, 0x0f172a);
        wJunc.position.set(0, 0, -0.75);
        addBananaJack(wJunc, -0.25, 0.14, 0.25, 0xef4444);
        addBananaJack(wJunc, 0.25, 0.14, 0.25, 0x2563eb);
        appGroup.add(tower, hub, wJunc);
        dynamicRefs.turbineBlades = hub;

        // Hydro Wheel + Junction Box
        const wheel = new THREE.Group();
        wheel.position.set(2.7, 1.15, -0.75);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.09, 12, 24), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.6 }));
        wheel.add(rim);
        for (let i = 0; i < 8; i++) {
          const pad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.48), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
          const a = (i / 8) * Math.PI * 2;
          pad.position.set(Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0);
          pad.rotation.z = a;
          wheel.add(pad);
        }
        const hJunc = buildBoxUnit(0.9, 0.24, 0.48, 0x1e293b, 0x0f172a);
        hJunc.position.set(2.7, 0, -0.15);
        addBananaJack(hJunc, -0.25, 0.14, 0.25, 0xef4444);
        addBananaJack(hJunc, 0.25, 0.14, 0.25, 0x2563eb);
        appGroup.add(wheel, hJunc);
        dynamicRefs.hydroWheel = wheel;

        // Energy Power Collector & Load Bulb (front center)
        const eMeter = buildBoxUnit(2.35, 1.32, 1.15, 0x1e2d44, 0x0f172a);
        eMeter.position.set(0, 0, 1.45);
        addShadowDisc(eMeter, 2.75, 1.5);
        const eScr = createDigitalScreenCanvas();
        const em = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 0.7), new THREE.MeshBasicMaterial({ map: eScr.texture }));
        em.position.set(0, 0.82, 0.59);
        eMeter.add(em);
        addBananaJack(eMeter, -0.68, 0.28, -0.59, 0xef4444);
        addBananaJack(eMeter, 0.68, 0.28, -0.59, 0x2563eb);
        screens.push({ ctx: eScr.ctx, texture: eScr.texture, kind: 'energy_out' });
        const eBulbMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 0.2 });
        const eBulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 20), eBulbMat);
        eBulb.position.set(0, 1.68, 0);
        const eLight = new THREE.PointLight(0xfbbf24, 0, 5);
        eLight.position.set(0, 1.85, 0);
        eMeter.add(eBulb, eLight);
        dynamicRefs.bulbGlow1 = eBulbMat;
        dynamicRefs.bulbLight1 = eLight;
        addToolLabel(eMeter, 'مقياس القدرة والحمل', 0, 2.32, 0, { border: 'rgba(250, 204, 21, 0.85)', scale: 0.88 });
        appGroup.add(eMeter);

        // Dual (+ and -) wires from ALL 3 sources to the Power Collector Meter
        const mPos = new THREE.Vector3(-0.68, 0.28, 0.86);
        const mNeg = new THREE.Vector3(0.68, 0.28, 0.86);

        const solP = [new THREE.Vector3(-2.95, 0.14, 0.1), new THREE.Vector3(-1.95, 0.42, 0.55), mPos];
        const solN = [new THREE.Vector3(-2.45, 0.14, 0.1), new THREE.Vector3(-1.05, 0.32, 0.72), mNeg];
        const winP = [new THREE.Vector3(-0.25, 0.14, -0.5), new THREE.Vector3(-0.55, 0.45, 0.2), mPos];
        const winN = [new THREE.Vector3(0.25, 0.14, -0.5), new THREE.Vector3(0.55, 0.45, 0.2), mNeg];
        const hydP = [new THREE.Vector3(2.45, 0.14, 0.1), new THREE.Vector3(1.05, 0.32, 0.72), mPos];
        const hydN = [new THREE.Vector3(2.95, 0.14, 0.1), new THREE.Vector3(1.95, 0.42, 0.55), mNeg];

        [
          { pts: solP, c: 0xef4444, tag: 'solar' as const },
          { pts: solN, c: 0x2563eb, tag: 'solar' as const },
          { pts: winP, c: 0xef4444, tag: 'wind' as const },
          { pts: winN, c: 0x2563eb, tag: 'wind' as const },
          { pts: hydP, c: 0xef4444, tag: 'hydro' as const },
          { pts: hydN, c: 0x2563eb, tag: 'hydro' as const },
        ].forEach(({ pts, c, tag }) => {
          appGroup.add(createCurvedWire(pts, c, 0.04));
          buildFlowParticles(new THREE.CatmullRomCurve3(pts), 4, c === 0xef4444 ? 0xfde047 : 0x93c5fd, tag);
        });

        addToolLabel(appGroup, 'لوح شمسي', -2.7, 2.35, -0.75);
        addToolLabel(appGroup, 'توربين رياح', 0, 4.35, -1.0);
        addToolLabel(appGroup, 'عجلة مائية', 2.7, 2.35, -0.75);
      }

      // ────────────────────────────────────────────────
      // 13. ATMOSPHERE LAYERS & RADIO WAVES
      // ────────────────────────────────────────────────
      else if (mode === 'atmosphere_waves_lab') {
        const earth = new THREE.Mesh(
          new THREE.CylinderGeometry(3.8, 3.8, 0.35, 48),
          new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.8 })
        );
        earth.position.y = 0.18;
        appGroup.add(earth);

        // Translucent atmospheric layers
        const layerSpecs = [
          { r: 3.4, h: 0.55, y: 0.65, c: 0x38bdf8, op: 0.2 },
          { r: 3.1, h: 0.65, y: 1.35, c: 0x0ea5e9, op: 0.18 }, // Stratosphere / Ozone
          { r: 2.8, h: 0.6, y: 2.05, c: 0x6366f1, op: 0.14 },
          { r: 2.5, h: 0.65, y: 2.75, c: 0xa855f7, op: 0.12 },
        ];
        layerSpecs.forEach((l) => {
          const cyl = new THREE.Mesh(
            new THREE.CylinderGeometry(l.r, l.r, l.h, 36),
            new THREE.MeshBasicMaterial({ color: l.c, transparent: true, opacity: l.op, depthWrite: false })
          );
          cyl.position.y = l.y;
          appGroup.add(cyl);
        });

        // Probe satellite marker
        const probe = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 20, 20),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.8 })
        );
        probe.position.set(0, 1.0, 1.5);
        appGroup.add(probe);
        dynamicRefs.probeMesh = probe;

        const wPts = [new THREE.Vector3(-2.6, 0.45, 0), new THREE.Vector3(0, 2.8, 0), new THREE.Vector3(2.6, 0.45, 0)];
        const waveLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(wPts),
          new THREE.LineBasicMaterial({ color: 0x38bdf8 })
        );
        appGroup.add(waveLine);
        const wavePulse = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 16, 16),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        appGroup.add(wavePulse);
        dynamicRefs.wavePulseMesh = wavePulse;
        addToolLabel(appGroup, 'سطح الأرض', -2.9, 0.8, 0.8, { border: 'rgba(20, 184, 166, 0.85)', scale: 0.85 });
        addToolLabel(appGroup, 'الطبقات الجوية', 0, 3.55, 0);
        addToolLabel(appGroup, 'مسبار / قمر صناعي', 0, 1.45, 2.0, { border: 'rgba(250, 204, 21, 0.85)', scale: 0.85 });
        dynamicRefs.waveArc = waveLine;
      }

      // ────────────────────────────────────────────────
      // 14. GRADE 6 CH 2: EDDY CURRENTS (تيارات فوكو - صفيحة صماء ومشققة)
      // ────────────────────────────────────────────────
      else if (mode === 'g6_eddy_currents') {
        // Electromagnet DC PSU (back left)
        const psu = buildBoxUnit(2.1, 1.3, 1.1, 0x1e2d44, 0x0f172a);
        psu.position.set(-3.1, 0, -1.1);
        addShadowDisc(psu, 2.5, 1.45);
        const scr = createDigitalScreenCanvas();
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.68), new THREE.MeshBasicMaterial({ map: scr.texture }));
        pm.position.set(0, 0.82, 0.56);
        psu.add(pm);
        screens.push({ ctx: scr.ctx, texture: scr.texture, kind: 'psu' });
        addBananaJack(psu, -0.55, 0.26, 0.56, 0xef4444);
        addBananaJack(psu, 0.55, 0.26, 0.56, 0x2563eb);
        addToolLabel(psu, 'مجهز تيار مستمر', 0, 1.72, 0);
        appGroup.add(psu);

        // Strong Electromagnet Poles (Front & Back facing gap around z=0)
        const baseStand = buildBoxUnit(2.8, 0.32, 2.5, 0x1e293b, 0x0f172a);
        baseStand.position.set(0.3, 0, 0);
        addShadowDisc(baseStand, 3.2, 2.9);
        addBananaJack(baseStand, -1.05, 0.18, 1.26, 0xef4444);
        addBananaJack(baseStand, 1.05, 0.18, 1.26, 0x2563eb);
        appGroup.add(baseStand);

        const poleN = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.2, 0.62), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.38 }));
        poleN.position.set(0.3, 1.12, -0.82);
        const poleS = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.2, 0.62), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.38 }));
        poleS.position.set(0.3, 1.12, 0.82);
        const yoke = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.35, 2.25), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.85 }));
        yoke.position.set(0.3, 0.45, 0);
        appGroup.add(poleN, poleS, yoke);

        // Copper excitation coils around poles
        const cMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.25 });
        for (let k = 0; k < 4; k++) {
          const r1 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.72), cMat);
          r1.position.set(0.3, 0.72 + k * 0.22, -0.82);
          const r2 = r1.clone();
          r2.position.z = 0.82;
          appGroup.add(r1, r2);
        }
        addToolLabel(appGroup, 'مغناطيس كهربائي N/S', 0.3, 2.15, -1.05, { border: 'rgba(239, 68, 68, 0.85)', scale: 0.85 });

        // Overhead Pivot Frame & Aluminum Pendulum
        const pillarL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.65, 16), new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85 }));
        pillarL.position.set(-1.35, 1.82, 0);
        const pillarR = pillarL.clone();
        pillarR.position.x = 1.95;
        const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.5, 16), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9 }));
        topBar.rotation.z = Math.PI / 2;
        topBar.position.set(0.3, 3.6, 0);
        appGroup.add(pillarL, pillarR, topBar);

        const pendulum = new THREE.Group();
        pendulum.position.set(0.3, 3.6, 0);
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.35, 12), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85 }));
        rod.position.y = -1.18;
        pendulum.add(rod);

        const alMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.2 });
        const plateSolid = new THREE.Group();
        const solidDisc = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.05, 0.09), alMat);
        solidDisc.position.y = -2.35;
        plateSolid.add(solidDisc);
        // Eddy current glow rings on solid plate
        dynamicRefs.eddyGlowRings = [];
        for (let r = 0; r < 2; r++) {
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.24 + r * 0.16, 0.028, 8, 28),
            new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.8 })
          );
          ring.position.set(0, -2.35, 0.06);
          plateSolid.add(ring);
          dynamicRefs.eddyGlowRings.push(ring);
        }

        const plateSlotted = new THREE.Group();
        const headerBar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.09), alMat);
        headerBar.position.y = -1.95;
        plateSlotted.add(headerBar);
        for (let p = -2; p <= 2; p++) {
          const prong = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 0.09), alMat);
          prong.position.set(p * 0.23, -2.44, 0);
          plateSlotted.add(prong);
        }
        pendulum.add(plateSolid, plateSlotted);
        dynamicRefs.eddyPendulum = pendulum;
        dynamicRefs.eddyPlateSolid = plateSolid;
        dynamicRefs.eddyPlateSlotted = plateSlotted;
        pendulum.userData.inspectTag = 'eddy_plate';
        appGroup.add(pendulum);
        addToolLabel(appGroup, 'بندول ألمنيوم (صماء / مشققة)', 0.3, 4.18, 0, { border: 'rgba(56, 189, 248, 0.85)' });

        // Dual wires (+ red & - blue) PSU -> Electromagnet
        const ew1 = [new THREE.Vector3(-3.65, 0.26, -0.54), new THREE.Vector3(-2.4, 0.42, 0.85), new THREE.Vector3(-0.75, 0.18, 1.26)];
        const ew2 = [new THREE.Vector3(-2.55, 0.26, -0.54), new THREE.Vector3(-0.9, 0.35, 1.55), new THREE.Vector3(1.35, 0.18, 1.26)];
        appGroup.add(createCurvedWire(ew1, 0xef4444, 0.044), createCurvedWire(ew2, 0x2563eb, 0.044));
        buildFlowParticles(new THREE.CatmullRomCurve3(ew1), 4, 0xfde047, 'g6_pri');
        buildFlowParticles(new THREE.CatmullRomCurve3(ew2), 4, 0x93c5fd, 'g6_pri');
      }

      // ────────────────────────────────────────────────
      // 15. GRADE 6 CH 2: SELF-INDUCTION & NEON LAMP (الحث الذاتي)
      // ────────────────────────────────────────────────
      else if (mode === 'g6_self_induction') {
        const psu = buildBoxUnit(2.0, 1.3, 1.1, 0x1e2d44, 0x0f172a);
        psu.position.set(-3.0, 0, 0);
        addShadowDisc(psu, 2.4, 1.4);
        const scr = createDigitalScreenCanvas();
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.65), new THREE.MeshBasicMaterial({ map: scr.texture }));
        pm.position.set(0, 0.82, 0.56);
        psu.add(pm);
        screens.push({ ctx: scr.ctx, texture: scr.texture, kind: 'psu' });
        addBananaJack(psu, -0.52, 0.26, 0.56, 0xef4444);
        addBananaJack(psu, 0.52, 0.26, 0.56, 0x2563eb);
        addToolLabel(psu, 'بطارية 9V DC', 0, 1.72, 0);
        appGroup.add(psu);

        // Realistic Knife Switch — grab/click to open and trigger high-voltage self-EMF flash!
        const builtIndSw = buildRealisticKnifeSwitch(addBananaJack, {
          handleColor: st.switchClosed ? 0x10b981 : 0xef4444,
          interactiveTag: 'ohm_switch',
        });
        builtIndSw.group.position.set(-1.35, 0, 1.35);
        addShadowDisc(builtIndSw.group, 1.7, 1.1);
        interactiveHandles.push(builtIndSw.hitMesh);
        dynamicRefs.ohmSwitchLever = builtIndSw.leverPivot;
        dynamicRefs.switchHandleMat = builtIndSw.handleMat;
        dynamicRefs.switchLedMat = builtIndSw.indicatorMat;
        addToolLabel(builtIndSw.group, 'مفتاح (اضغط / اسحب)', 0, 1.12, 0, { scale: 0.82 });
        appGroup.add(builtIndSw.group);

        // Heavy Inductor Coil on Iron Core (Center)
        const indBase = buildBoxUnit(2.4, 0.3, 1.25, 0x1e293b, 0x0f172a);
        indBase.position.set(0.35, 0, -0.45);
        addShadowDisc(indBase, 2.7, 1.55);
        addBananaJack(indBase, -0.88, 0.18, 0.64, 0xef4444);
        addBananaJack(indBase, 0.88, 0.18, 0.64, 0x2563eb);
        const iCore = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 0.55), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.88, roughness: 0.35 }));
        iCore.position.y = 0.9;
        indBase.add(iCore);
        const wMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.22 });
        for (let i = -4; i <= 4; i++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.06, 12, 24), wMat);
          ring.rotation.y = Math.PI / 2;
          ring.position.set(i * 0.2, 0.9, 0);
          indBase.add(ring);
        }
        addToolLabel(indBase, 'ملف حثي (قلب حديد)', 0, 1.85, 0, { border: 'rgba(245, 158, 11, 0.85)' });
        appGroup.add(indBase);

        // Neon Lamp (80V threshold) connected in PARALLEL with Inductor
        const neonBase = buildBoxUnit(1.3, 0.3, 0.95, 0x1e293b, 0x0f172a);
        neonBase.position.set(2.9, 0, 1.0);
        addShadowDisc(neonBase, 1.6, 1.2);
        addBananaJack(neonBase, -0.45, 0.18, 0.48, 0xef4444);
        addBananaJack(neonBase, 0.45, 0.18, 0.48, 0x2563eb);
        const neonMat = new THREE.MeshStandardMaterial({ color: 0xfef2f2, emissive: 0xf97316, emissiveIntensity: 0.05, roughness: 0.15 });
        const neonBulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.48, 10, 20), neonMat);
        neonBulb.position.y = 0.88;
        const neonLight = new THREE.PointLight(0xf97316, 0, 5);
        neonLight.position.y = 1.0;
        neonBase.add(neonBulb, neonLight);
        dynamicRefs.neonGlowMat = neonMat;
        dynamicRefs.bulbLight1 = neonLight;
        addToolLabel(neonBase, 'مصباح نيون (80V)', 0, 1.72, 0, { border: 'rgba(249, 115, 22, 0.9)' });
        appGroup.add(neonBase);

        // Peak Self-EMF Meter (back right)
        const emfMeter = buildBoxUnit(1.9, 1.2, 1.05, 0x26354d, 0x0f172a);
        emfMeter.position.set(3.0, 0, -1.25);
        addShadowDisc(emfMeter, 2.2, 1.3);
        const eScr = createDigitalScreenCanvas();
        const emMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.62), new THREE.MeshBasicMaterial({ map: eScr.texture }));
        emMesh.position.set(0, 0.76, 0.54);
        emfMeter.add(emMesh);
        screens.push({ ctx: eScr.ctx, texture: eScr.texture, kind: 'self_ind' });
        addBananaJack(emfMeter, -0.5, 0.25, 0.54, 0xef4444);
        addBananaJack(emfMeter, 0.5, 0.25, 0.54, 0x2563eb);
        addToolLabel(emfMeter, 'فولتميتر الذروة e_ind', 0, 1.65, 0);
        appGroup.add(emfMeter);

        // Dual wires: PSU -> Switch -> Coil(+) -> Coil(-) -> PSU(-) & Coil -> Neon & Meter
        const sw1 = [new THREE.Vector3(-3.52, 0.26, 0.56), new THREE.Vector3(-2.65, 0.45, 1.35), new THREE.Vector3(-1.8, 0.16, 1.77)];
        const sw2 = [new THREE.Vector3(-0.9, 0.16, 1.77), new THREE.Vector3(-0.8, 0.48, 0.95), new THREE.Vector3(-0.53, 0.18, 0.19)];
        const retW = [new THREE.Vector3(1.23, 0.18, 0.19), new THREE.Vector3(0.4, 0.35, -1.35), new THREE.Vector3(-2.48, 0.26, 0.56)];
        const nW1 = [new THREE.Vector3(-0.53, 0.18, 0.19), new THREE.Vector3(1.0, 0.45, 1.15), new THREE.Vector3(2.45, 0.18, 1.48)];
        const nW2 = [new THREE.Vector3(1.23, 0.18, 0.19), new THREE.Vector3(2.35, 0.45, 0.95), new THREE.Vector3(3.35, 0.18, 1.48)];
        const mW1 = [new THREE.Vector3(-0.53, 0.18, 0.19), new THREE.Vector3(0.8, 0.42, -0.95), new THREE.Vector3(2.5, 0.25, -0.71)];
        const mW2 = [new THREE.Vector3(1.23, 0.18, 0.19), new THREE.Vector3(2.4, 0.42, -0.35), new THREE.Vector3(3.5, 0.25, -0.71)];
        [sw1, sw2, nW1, mW1].forEach((pts) => appGroup.add(createCurvedWire(pts, 0xef4444, 0.044)));
        [retW, nW2, mW2].forEach((pts) => appGroup.add(createCurvedWire(pts, 0x2563eb, 0.044)));
        buildFlowParticles(new THREE.CatmullRomCurve3(sw1), 4, 0xfde047, 'g6_pri');
        buildFlowParticles(new THREE.CatmullRomCurve3(sw2), 4, 0xfde047, 'g6_pri');
        buildFlowParticles(new THREE.CatmullRomCurve3(retW), 5, 0x93c5fd, 'g6_pri');
      }

      // ────────────────────────────────────────────────
      // 16. GRADE 6 CH 3: AC INDUCTOR LAB (رادة الحث X_L = 2πfL)
      // ────────────────────────────────────────────────
      else if (mode === 'g6_ac_inductor_lab') {
        const osc = buildBoxUnit(2.2, 1.38, 1.15, 0x1e2d44, 0x0f172a);
        osc.position.set(-3.1, 0, -0.45);
        addShadowDisc(osc, 2.6, 1.5);
        const oscScr = createDigitalScreenCanvas();
        const om = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.7), new THREE.MeshBasicMaterial({ map: oscScr.texture }));
        om.position.set(0, 0.86, 0.59);
        osc.add(om);
        screens.push({ ctx: oscScr.ctx, texture: oscScr.texture, kind: 'tr_in' });
        addBananaJack(osc, -0.58, 0.28, 0.59, 0xef4444);
        addBananaJack(osc, 0.58, 0.28, 0.59, 0x2563eb);
        addToolLabel(osc, 'مذبذب تيار متناوب f', 0, 1.82, 0, { border: 'rgba(249, 115, 22, 0.85)' });
        appGroup.add(osc);

        // AC Ammeter (series)
        const amm = buildBoxUnit(1.9, 1.2, 1.05, 0x1e3a5f, 0x0f172a);
        amm.position.set(-0.2, 0, -1.4);
        addShadowDisc(amm, 2.3, 1.4);
        const aScr = createDigitalScreenCanvas();
        const am = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.62), new THREE.MeshBasicMaterial({ map: aScr.texture }));
        am.position.set(0, 0.76, 0.54);
        amm.add(am);
        screens.push({ ctx: aScr.ctx, texture: aScr.texture, kind: 'ac_ammeter' });
        addBananaJack(amm, -0.52, 0.28, 0.54, 0xef4444);
        addBananaJack(amm, 0.52, 0.28, 0.54, 0x2563eb);
        addToolLabel(amm, 'أميتر متناوب I', 0, 1.68, 0, { border: 'rgba(251, 191, 36, 0.85)' });
        appGroup.add(amm);

        // Hollow Solenoid Inductor with Movable Iron Core
        const coilPlinth = buildBoxUnit(2.6, 0.26, 1.15, 0x1e293b, 0x0f172a);
        coilPlinth.position.set(0.15, 0, 1.15);
        addShadowDisc(coilPlinth, 2.9, 1.45);
        addBananaJack(coilPlinth, -1.0, 0.16, 0.59, 0xef4444);
        addBananaJack(coilPlinth, 1.0, 0.16, 0.59, 0x2563eb);
        const tube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.44, 0.44, 2.2, 24, 1, true),
          new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
        );
        tube.rotation.z = Math.PI / 2;
        tube.position.y = 0.92;
        coilPlinth.add(tube);
        const cuMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.92, roughness: 0.22 });
        for (let i = -5; i <= 5; i++) {
          const r = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.052, 10, 26), cuMat);
          r.rotation.y = Math.PI / 2;
          r.position.set(i * 0.18, 0.92, 0);
          coilPlinth.add(r);
        }
        addToolLabel(coilPlinth, 'ملف مهمل المقاومة L', 0, 1.85, 0, { border: 'rgba(245, 158, 11, 0.85)' });
        appGroup.add(coilPlinth);

        const coreRod = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 2.35, 20),
          new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.9, roughness: 0.3 })
        );
        coreRod.rotation.z = Math.PI / 2;
        coreRod.position.set(st.inductorCoreIn ? 0.15 : -2.6, 0.92, 1.15);
        coreRod.userData.inspectTag = 'inductor_core';
        coilPlinth.userData.inspectTag = 'inductor_core';
        appGroup.add(coreRod);
        dynamicRefs.acCoreObj = coreRod;
        const coreLbl = addToolLabel(coreRod, 'قلب حديد مطاوع', 0, 0.72, 0, { scale: 0.78 });
        dynamicRefs.acCoreLabel = coreLbl;

        // AC Voltmeter (parallel)
        const vm = buildBoxUnit(1.95, 1.22, 1.05, 0x26354d, 0x0f172a);
        vm.position.set(3.1, 0, -0.35);
        addShadowDisc(vm, 2.35, 1.4);
        const vScr = createDigitalScreenCanvas();
        const vMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.62), new THREE.MeshBasicMaterial({ map: vScr.texture }));
        vMesh.position.set(0, 0.78, 0.54);
        vm.add(vMesh);
        screens.push({ ctx: vScr.ctx, texture: vScr.texture, kind: 'ac_voltmeter' });
        addBananaJack(vm, -0.52, 0.28, 0.54, 0xef4444);
        addBananaJack(vm, 0.52, 0.28, 0.54, 0x2563eb);
        addToolLabel(vm, 'فولتميتر متناوب V_L', 0, 1.68, 0);
        appGroup.add(vm);

        // Dual wires
        const aw1 = [new THREE.Vector3(-3.68, 0.28, 0.14), new THREE.Vector3(-2.3, 0.52, -0.75), new THREE.Vector3(-0.72, 0.28, -0.86)];
        const aw2 = [new THREE.Vector3(0.32, 0.28, -0.86), new THREE.Vector3(-0.25, 0.52, 0.45), new THREE.Vector3(-0.85, 0.16, 1.74)];
        const aw3 = [new THREE.Vector3(1.15, 0.16, 1.74), new THREE.Vector3(-0.65, 0.35, 2.25), new THREE.Vector3(-2.52, 0.28, 0.14)];
        const av1 = [new THREE.Vector3(-0.85, 0.16, 1.74), new THREE.Vector3(1.1, 0.55, 0.85), new THREE.Vector3(2.58, 0.28, 0.19)];
        const av2 = [new THREE.Vector3(1.15, 0.16, 1.74), new THREE.Vector3(2.4, 0.38, 1.05), new THREE.Vector3(3.62, 0.28, 0.19)];
        [aw1, aw2, av1].forEach((pts) => appGroup.add(createCurvedWire(pts, 0xef4444, 0.044)));
        [aw3, av2].forEach((pts) => appGroup.add(createCurvedWire(pts, 0x2563eb, 0.044)));
        buildFlowParticles(new THREE.CatmullRomCurve3(aw1), 4, 0xfde047, 'g6_pri');
        buildFlowParticles(new THREE.CatmullRomCurve3(aw2), 4, 0xfde047, 'g6_pri');
        buildFlowParticles(new THREE.CatmullRomCurve3(aw3), 5, 0x93c5fd, 'g6_pri');
      }

      // ────────────────────────────────────────────────
      // 17. GRADE 6 CH 4: HERTZ EM WAVES (تجربة هرتز - موجات كهرومغناطيسية)
      // ────────────────────────────────────────────────
      else if (mode === 'g6_hertz_waves_lab') {
        const hvPsu = buildBoxUnit(1.9, 1.25, 1.05, 0x1e2d44, 0x0f172a);
        hvPsu.position.set(-3.4, 0, -1.0);
        addShadowDisc(hvPsu, 2.3, 1.35);
        const hScr = createDigitalScreenCanvas();
        drawDigitalScreen(hScr.ctx, hScr.texture, 'HV COIL', '12 kV', 'OSC TX', '#facc15');
        const hm = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.6), new THREE.MeshBasicMaterial({ map: hScr.texture }));
        hm.position.set(0, 0.78, 0.54);
        hvPsu.add(hm);
        addBananaJack(hvPsu, -0.48, 0.26, 0.54, 0xef4444);
        addBananaJack(hvPsu, 0.48, 0.26, 0.54, 0x2563eb);
        addToolLabel(hvPsu, 'ملف رومكورف (ضغط عالٍ)', 0, 1.68, 0, { border: 'rgba(250, 204, 21, 0.85)' });
        appGroup.add(hvPsu);

        // Hertz Spark Transmitter Dipole (left-center)
        const txStand = buildBoxUnit(1.15, 0.3, 0.9, 0x1e293b, 0x0f172a);
        txStand.position.set(-1.95, 0, 0.4);
        addShadowDisc(txStand, 1.4, 1.1);
        addBananaJack(txStand, -0.35, 0.16, 0.46, 0xef4444);
        addBananaJack(txStand, 0.35, 0.16, 0.46, 0x2563eb);
        const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.92, roughness: 0.18 });
        const rodTop = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.05, 14), brassMat);
        rodTop.position.set(0, 2.0, 0);
        const rodBot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 14), brassMat);
        rodBot.position.set(0, 0.75, 0);
        const sphT = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), brassMat);
        sphT.position.set(0, 1.48, 0);
        const sphB = sphT.clone();
        sphB.position.y = 1.24;
        const txSpark = new THREE.Mesh(
          new THREE.SphereGeometry(0.13, 14, 14),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.95 })
        );
        txSpark.position.set(0, 1.36, 0);
        dynamicRefs.hertzTxSpark = txSpark;
        txStand.add(rodTop, rodBot, sphT, sphB, txSpark);
        addToolLabel(txStand, 'هوائي إرسال هرتز', 0, 2.85, 0, { border: 'rgba(56, 189, 248, 0.85)' });
        appGroup.add(txStand);

        // Dual wires HV PSU -> TX Dipole
        appGroup.add(
          createCurvedWire([new THREE.Vector3(-3.88, 0.26, -0.46), new THREE.Vector3(-2.9, 0.45, 0.45), new THREE.Vector3(-2.3, 0.16, 0.86)], 0xef4444, 0.042),
          createCurvedWire([new THREE.Vector3(-2.92, 0.26, -0.46), new THREE.Vector3(-2.2, 0.35, 0.65), new THREE.Vector3(-1.6, 0.16, 0.86)], 0x2563eb, 0.042)
        );

        // Propagating Electromagnetic Wave Rings
        dynamicRefs.hertzWaveRings = [];
        for (let i = 0; i < 4; i++) {
          const wr = new THREE.Mesh(
            new THREE.TorusGeometry(0.75, 0.025, 8, 36),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7 })
          );
          wr.rotation.y = Math.PI / 2;
          wr.position.set(-1.5 + i * 1.0, 1.36, 0.4);
          appGroup.add(wr);
          dynamicRefs.hertzWaveRings.push(wr);
        }
        addToolLabel(appGroup, 'موجات كهرومغناطيسية', 0.3, 2.55, 0.4, { scale: 0.82 });

        // Receiver Loop Antenna on right (rotates with st.opticsAngleDeg)
        const rxStand = buildBoxUnit(1.2, 0.28, 0.9, 0x1e293b, 0x0f172a);
        rxStand.position.set(2.5, 0, 0.4);
        addShadowDisc(rxStand, 1.5, 1.1);
        const rxPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.85, 14), new THREE.MeshStandardMaterial({ color: 0x64748b }));
        rxPost.position.y = 0.55;
        rxStand.add(rxPost);

        const rxRingGrp = new THREE.Group();
        rxRingGrp.position.set(0, 1.48, 0);
        const rxTorus = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.055, 14, 36, Math.PI * 1.84), brassMat);
        rxTorus.rotation.y = Math.PI / 2;
        const rxSpark = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 14, 14),
          new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9 })
        );
        rxSpark.position.set(0, 0, 0.65);
        rxRingGrp.add(rxTorus, rxSpark);
        rxStand.add(rxRingGrp);
        dynamicRefs.hertzRxRing = rxRingGrp;
        dynamicRefs.hertzRxSpark = rxSpark;
        addToolLabel(rxStand, 'حلقة استقبال (شرارة مستحثة)', 0, 2.55, 0, { border: 'rgba(250, 204, 21, 0.85)' });
        appGroup.add(rxStand);
      }

      // ────────────────────────────────────────────────
      // 18. GRADE 6 CH 5: WAVE OPTICS (التداخل، يونك، الحيود، الاستقطاب، بروستر)
      // ────────────────────────────────────────────────
      else if (mode === 'g6_optics_lab') {
        const psu = buildBoxUnit(1.75, 1.15, 0.95, 0x1e2d44, 0x0f172a);
        psu.position.set(-3.75, 0, -1.25);
        addShadowDisc(psu, 2.1, 1.25);
        const pScr = createDigitalScreenCanvas();
        drawDigitalScreen(pScr.ctx, pScr.texture, 'OPTIC LASER', `${st.opticsWavelengthNm} nm`, 'MONOCHROM', '#38bdf8');
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.56), new THREE.MeshBasicMaterial({ map: pScr.texture }));
        pm.position.set(0, 0.72, 0.49);
        psu.add(pm);
        addBananaJack(psu, -0.45, 0.24, 0.49, 0xef4444);
        addBananaJack(psu, 0.45, 0.24, 0.49, 0x2563eb);
        addToolLabel(psu, 'مجهز قدرة', 0, 1.55, 0, { scale: 0.8 });
        appGroup.add(psu);

        // Optical Bench Rail
        const rail = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.2, 0.85), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.3 }));
        rail.position.set(0.3, 0.1, 0.35);
        appGroup.add(rail);

        // Monochromatic Machined Cylindrical He-Ne Laser Source on optical saddle
        const srcBox = new THREE.Group();
        srcBox.position.set(-2.65, 0.2, 0.35);
        const srcSaddle = buildBoxUnit(1.15, 0.34, 0.72, 0x0f172a, 0x38bdf8);
        srcBox.add(srcSaddle);
        const laserBarrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.24, 1.18, 24),
          new THREE.MeshPhysicalMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.2, clearcoat: 0.65 })
        );
        laserBarrel.rotation.z = Math.PI / 2;
        laserBarrel.position.set(0, 0.68, 0);
        laserBarrel.castShadow = true;
        const nozzle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.19, 0.16, 20),
          new THREE.MeshStandardMaterial({ color: 0xd4a24c, metalness: 0.92, roughness: 0.2 })
        );
        nozzle.rotation.z = Math.PI / 2;
        nozzle.position.set(0.64, 0.68, 0);
        srcBox.add(laserBarrel, nozzle);
        addBananaJack(srcBox, -0.35, 0.18, -0.38, 0xef4444);
        addBananaJack(srcBox, 0.35, 0.18, -0.38, 0x2563eb);
        const lensGlow = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.08, 20),
          new THREE.MeshBasicMaterial({ color: 0xef4444 })
        );
        lensGlow.rotation.z = Math.PI / 2;
        lensGlow.position.set(0.73, 0.68, 0);
        srcBox.add(lensGlow);
        appGroup.add(srcBox);
        addToolLabel(srcBox, 'مصدر ضوئي أحادي', 0, 1.48, 0, { scale: 0.86 });

        // Dual wires PSU -> Laser Source
        appGroup.add(
          createCurvedWire([new THREE.Vector3(-4.2, 0.24, -0.76), new THREE.Vector3(-3.6, 0.42, -0.35), new THREE.Vector3(-3.0, 0.42, -0.03)], 0xef4444, 0.04),
          createCurvedWire([new THREE.Vector3(-3.3, 0.24, -0.76), new THREE.Vector3(-2.7, 0.32, -0.38), new THREE.Vector3(-2.3, 0.42, -0.03)], 0x2563eb, 0.04)
        );

        const isPolar = expId === 'g6_polarization' || expId === 'g6_wave_polarization' || expId === 'g6_polarizer_intensity';
        const isBrewster = expId === 'g6_brewster';

        // Center Optical Element (Slit barrier / Polarizer+Analyzer / Glass plate)
        if (isPolar) {
          const p1Grp = new THREE.Group();
          p1Grp.position.set(-0.75, 1.05, 0.35);
          const p1 = new THREE.Mesh(
            new THREE.TorusGeometry(0.62, 0.06, 12, 32),
            new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.78, roughness: 0.25 })
          );
          p1.rotation.y = Math.PI / 2;
          const p1Glass = new THREE.Mesh(
            new THREE.CylinderGeometry(0.57, 0.57, 0.03, 28),
            new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35, clearcoat: 1 })
          );
          p1Glass.rotation.z = Math.PI / 2;
          const p1Post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.45, 12), new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85 }));
          p1Post.position.y = -0.75;
          p1Grp.add(p1, p1Glass, p1Post);

          const p2Grp = new THREE.Group();
          p2Grp.position.set(0.75, 1.05, 0.35);
          const p2Ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.62, 0.06, 12, 32),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8, roughness: 0.24 })
          );
          p2Ring.rotation.y = Math.PI / 2;
          const p2Glass = new THREE.Mesh(
            new THREE.CylinderGeometry(0.57, 0.57, 0.03, 28),
            new THREE.MeshPhysicalMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.32, clearcoat: 1 })
          );
          p2Glass.rotation.z = Math.PI / 2;
          const axisBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.15, 0.05), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
          p2Grp.add(p2Ring, p2Glass, axisBar);
          dynamicRefs.opticsAnalyzerGrp = p2Grp;
          appGroup.add(p1Grp, p2Grp);
          addToolLabel(p1Grp, 'مستقطب', 0, 1.0, 0, { scale: 0.82 });
          addToolLabel(p2Grp, 'محلّل دوّار θ', 0, 1.0, 0, { border: 'rgba(250, 204, 21, 0.85)', scale: 0.82 });
        } else if (isBrewster) {
          const glass = new THREE.Mesh(
            new THREE.BoxGeometry(1.6, 0.25, 1.1),
            new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45, roughness: 0.06 })
          );
          glass.position.set(0.1, 0.65, 0.35);
          glass.rotation.z = -0.25;
          appGroup.add(glass);
          addToolLabel(appGroup, 'سطح زجاجي عاكس n=1.5', 0.1, 1.35, 0.35, { scale: 0.85 });
        } else {
          const slitGrp = new THREE.Group();
          slitGrp.position.set(-0.2, 1.05, 0.35);
          const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.55), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
          wallL.position.z = -0.45;
          const wallR = wallL.clone();
          wallR.position.z = 0.45;
          const midRib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 0.12), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
          slitGrp.add(wallL, wallR, midRib);
          dynamicRefs.opticsSlitGap = slitGrp;
          appGroup.add(slitGrp);
          addToolLabel(slitGrp, expId === 'g6_diffraction' ? 'حاجز شق ضيق' : 'لوح الشقين (يونك)', 0, 1.05, 0, { border: 'rgba(56, 189, 248, 0.85)', scale: 0.85 });
        }

        // Laser beam segments
        const beamMat = new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.72 });
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.14, 5.2, 12), beamMat);
        beam.rotation.z = Math.PI / 2;
        beam.position.set(0.5, 0.88, 0.35);
        appGroup.add(beam);
        dynamicRefs.laserBeam = beam;

        // Pattern Observation Screen (right)
        const scrStand = buildBoxUnit(0.45, 1.95, 2.5, 0x0f172a, 0x334155);
        scrStand.position.set(3.2, 0.2, 0.35);
        const optC = createDigitalScreenCanvas(400, 240);
        const scrPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.45), new THREE.MeshBasicMaterial({ map: optC.texture }));
        scrPlane.rotation.y = -Math.PI / 2;
        scrPlane.position.set(-0.24, 1.12, 0);
        scrStand.add(scrPlane);
        dynamicRefs.opticsCanvas = optC;
        addToolLabel(scrStand, 'شاشة الملاحظة', 0, 2.38, 0, { border: 'rgba(52, 211, 153, 0.85)' });
        appGroup.add(scrStand);
      }

      // ────────────────────────────────────────────────
      // 19. GRADE 6 CH 6: MODERN PHYSICS (الكهروضوئية / هايزنبرغ)
      // ────────────────────────────────────────────────
      else if (mode === 'g6_modern_physics_lab') {
        const psu = buildBoxUnit(2.1, 1.25, 1.05, 0x1e2d44, 0x0f172a);
        psu.position.set(-3.0, 0, 1.25);
        addShadowDisc(psu, 2.4, 1.4);
        const pScr = createDigitalScreenCanvas();
        drawDigitalScreen(pScr.ctx, pScr.texture, 'STOP VOLTAGE', `${st.stoppingVoltage.toFixed(1)} V`, `λ = ${st.opticsWavelengthNm} nm`, '#38bdf8');
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.62), new THREE.MeshBasicMaterial({ map: pScr.texture }));
        pm.position.set(0, 0.78, 0.54);
        psu.add(pm);
        screens.push({ ctx: pScr.ctx, texture: pScr.texture, kind: 'psu' });
        addBananaJack(psu, -0.55, 0.26, 0.54, 0xef4444);
        addBananaJack(psu, 0.55, 0.26, 0.54, 0x2563eb);
        addToolLabel(psu, expId === 'g6_heisenberg' ? 'مجهز ليزر' : 'مجهز جهد الإيقاف V_s', 0, 1.65, 0);
        appGroup.add(psu);

        if (expId === 'g6_heisenberg') {
          const laser = buildBoxUnit(1.3, 0.75, 0.75, 0x0f172a, 0x38bdf8);
          laser.position.set(-2.5, 0.1, -0.7);
          addBananaJack(laser, -0.3, 0.2, 0.39, 0xef4444);
          addBananaJack(laser, 0.3, 0.2, 0.39, 0x2563eb);
          appGroup.add(laser);
          addToolLabel(laser, 'حزمة فوتونات Δp', 0, 1.25, 0);

          const slitGrp = new THREE.Group();
          slitGrp.position.set(-0.2, 0.9, -0.7);
          const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 0.5), new THREE.MeshStandardMaterial({ color: 0x334155 }));
          s1.position.z = -0.38;
          const s2 = s1.clone();
          s2.position.z = 0.38;
          slitGrp.add(s1, s2);
          dynamicRefs.opticsSlitGap = slitGrp;
          appGroup.add(slitGrp);
          addToolLabel(slitGrp, 'شق تحديد الموضع Δx', 0, 1.05, 0, { border: 'rgba(250, 204, 21, 0.85)' });

          const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.05, 0.35, 4.8, 14),
            new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.65 })
          );
          beam.rotation.z = Math.PI / 2;
          beam.position.set(0.1, 0.82, -0.7);
          appGroup.add(beam);
          dynamicRefs.laserBeam = beam;

          const scrBox = buildBoxUnit(0.45, 1.9, 2.3, 0x0f172a, 0x334155);
          scrBox.position.set(2.8, 0, -0.7);
          const hC = createDigitalScreenCanvas(400, 240);
          const sp = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 1.4), new THREE.MeshBasicMaterial({ map: hC.texture }));
          sp.rotation.y = -Math.PI / 2;
          sp.position.set(-0.24, 1.1, 0);
          scrBox.add(sp);
          dynamicRefs.opticsCanvas = hC;
          addToolLabel(scrBox, 'توزيع الزخم Δp', 0, 2.3, 0);
          appGroup.add(scrBox);

          appGroup.add(
            createCurvedWire([new THREE.Vector3(-3.55, 0.26, 1.79), new THREE.Vector3(-3.3, 0.45, 0.55), new THREE.Vector3(-2.8, 0.3, -0.31)], 0xef4444, 0.042),
            createCurvedWire([new THREE.Vector3(-2.45, 0.26, 1.79), new THREE.Vector3(-2.2, 0.35, 0.65), new THREE.Vector3(-2.2, 0.3, -0.31)], 0x2563eb, 0.042)
          );
        } else {
          // Photoelectric Vacuum Tube (center)
          const tubeBase = buildBoxUnit(2.8, 0.32, 1.4, 0x1e293b, 0x0f172a);
          tubeBase.position.set(0, 0, -0.45);
          addShadowDisc(tubeBase, 3.1, 1.7);
          addBananaJack(tubeBase, -1.05, 0.18, 0.72, 0x2563eb); // Emitter -
          addBananaJack(tubeBase, 1.05, 0.18, 0.72, 0xef4444); // Collector +
          const quartzBulb = new THREE.Mesh(
            new THREE.CylinderGeometry(0.75, 0.75, 2.3, 28),
            new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.28, roughness: 0.08, depthWrite: false })
          );
          quartzBulb.rotation.z = Math.PI / 2;
          quartzBulb.position.y = 1.15;
          const emitter = new THREE.Mesh(
            new THREE.CylinderGeometry(0.5, 0.5, 0.8, 20, 1, true, -Math.PI / 3, (Math.PI * 2) / 3),
            new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.85, roughness: 0.2, side: THREE.DoubleSide })
          );
          emitter.position.set(-0.78, 1.15, 0);
          emitter.rotation.y = Math.PI / 2;
          const collector = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.06, 0.82, 14),
            new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9 })
          );
          collector.position.set(0.82, 1.15, 0);
          tubeBase.add(quartzBulb, emitter, collector);
          addToolLabel(tubeBase, 'أنبوبة خلية كهروضوئية مفرغة', 0, 2.35, 0, { border: 'rgba(56, 189, 248, 0.85)' });
          appGroup.add(tubeBase);

          // Angled UV/Visible Light Lamp above emitter
          const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.35, 0.85, 20), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75 }));
          lampBody.position.set(0.35, 2.45, -0.45);
          lampBody.rotation.z = 0.72;
          const ray = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.42, 1.55, 16),
            new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.45 })
          );
          ray.position.set(-0.22, 1.78, -0.45);
          ray.rotation.z = 0.72;
          appGroup.add(lampBody, ray);
          dynamicRefs.laserBeam = ray;
          addToolLabel(appGroup, 'ضوء بتردد f', 0.45, 3.05, -0.45, { border: 'rgba(168, 85, 247, 0.85)', scale: 0.82 });

          // Photoelectrons flying from emitter (-0.75) to collector (+0.80)
          dynamicRefs.photoElectrons = [];
          const peGeo = new THREE.SphereGeometry(0.055, 10, 10);
          const peMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
          for (let i = 0; i < 8; i++) {
            const pe = new THREE.Mesh(peGeo, peMat);
            pe.position.set(-0.7 + (i / 8) * 1.4, 1.15 + Math.sin(i) * 0.2, -0.45 + Math.cos(i) * 0.18);
            pe.userData.phase = i / 8;
            appGroup.add(pe);
            dynamicRefs.photoElectrons.push(pe);
          }

          // Micro-Ammeter (µA) on right
          const pAmm = buildBoxUnit(1.9, 1.25, 1.05, 0x1e3a5f, 0x0f172a);
          pAmm.position.set(3.0, 0, 0.85);
          addShadowDisc(pAmm, 2.3, 1.35);
          const aScr = createDigitalScreenCanvas();
          const am = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.62), new THREE.MeshBasicMaterial({ map: aScr.texture }));
          am.position.set(0, 0.78, 0.54);
          pAmm.add(am);
          screens.push({ ctx: aScr.ctx, texture: aScr.texture, kind: 'photo_ammeter' });
          addBananaJack(pAmm, -0.52, 0.28, 0.54, 0xef4444);
          addBananaJack(pAmm, 0.52, 0.28, 0.54, 0x2563eb);
          addToolLabel(pAmm, 'مايكرو أميتر I_ph', 0, 1.68, 0, { border: 'rgba(52, 211, 153, 0.85)' });
          appGroup.add(pAmm);

          // Dual red & blue closed loop wires: PSU(-) -> Emitter(-), Collector(+) -> Ammeter(+) -> PSU(+)
          appGroup.add(
            createCurvedWire([new THREE.Vector3(-2.45, 0.26, 1.79), new THREE.Vector3(-1.85, 0.42, 0.9), new THREE.Vector3(-1.05, 0.18, 0.27)], 0x2563eb, 0.044),
            createCurvedWire([new THREE.Vector3(1.05, 0.18, 0.27), new THREE.Vector3(1.85, 0.45, 0.95), new THREE.Vector3(2.48, 0.28, 1.39)], 0xef4444, 0.044),
            createCurvedWire([new THREE.Vector3(3.52, 0.28, 1.39), new THREE.Vector3(0.4, 0.35, 2.35), new THREE.Vector3(-3.55, 0.26, 1.79)], 0xef4444, 0.044)
          );
        }
      }

      // ────────────────────────────────────────────────
      // 20. GRADE 6 CH 7: ELECTRONICS LAB (PN Diode / NPN Transistor)
      // ────────────────────────────────────────────────
      else if (mode === 'g6_electronics_lab') {
        const psu = buildBoxUnit(2.0, 1.25, 1.05, 0x1e2d44, 0x0f172a);
        psu.position.set(-3.1, 0, 0.35);
        addShadowDisc(psu, 2.4, 1.4);
        const scr = createDigitalScreenCanvas();
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.62), new THREE.MeshBasicMaterial({ map: scr.texture }));
        pm.position.set(0, 0.78, 0.54);
        psu.add(pm);
        screens.push({ ctx: scr.ctx, texture: scr.texture, kind: 'psu' });
        addBananaJack(psu, -0.52, 0.26, 0.54, 0xef4444);
        addBananaJack(psu, 0.52, 0.26, 0.54, 0x2563eb);
        addToolLabel(psu, expId === 'g6_transistor' ? 'مصدر الجامع V_CC' : 'مصدر الجهد (انحياز)', 0, 1.68, 0);
        appGroup.add(psu);

        if (expId === 'g6_transistor') {
          // Transistor Module (C, B, E banana terminals)
          const trBase = buildBoxUnit(2.0, 0.4, 1.25, 0x1e293b, 0x0f172a);
          trBase.position.set(0, 0, 0.35);
          addShadowDisc(trBase, 2.3, 1.55);
          const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.55, 18, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }));
          body.position.y = 0.85;
          const bPin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 10), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9 }));
          bPin.position.set(0, 0.52, 0);
          const cPin = bPin.clone(); cPin.position.x = 0.24;
          const ePin = bPin.clone(); ePin.position.x = -0.24;
          trBase.add(body, bPin, cPin, ePin);
          addBananaJack(trBase, -0.65, 0.22, 0.64, 0x2563eb); // E
          addBananaJack(trBase, 0, 0.22, 0.64, 0xf59e0b);     // B
          addBananaJack(trBase, 0.65, 0.22, 0.64, 0xef4444);  // C
          addToolLabel(trBase, 'ترانزستور NPN (B/C/E)', 0, 1.75, 0, { border: 'rgba(250, 204, 21, 0.85)' });
          appGroup.add(trBase);

          // Base Input V_BB battery
          const batB = buildBoxUnit(1.4, 0.72, 0.85, 0x334155, 0x0f172a);
          batB.position.set(0, 0, -1.65);
          addBananaJack(batB, -0.35, 0.22, 0.44, 0xef4444);
          addBananaJack(batB, 0.35, 0.22, 0.44, 0x2563eb);
          addToolLabel(batB, 'انحياز القاعدة I_B', 0, 1.25, 0, { scale: 0.82 });
          appGroup.add(batB);

          // Collector Meter + Output LED Load
          const outM = buildBoxUnit(2.05, 1.3, 1.1, 0x1e3a5f, 0x0f172a);
          outM.position.set(3.0, 0, 0.35);
          addShadowDisc(outM, 2.4, 1.45);
          const oScr = createDigitalScreenCanvas();
          const om = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.65), new THREE.MeshBasicMaterial({ map: oScr.texture }));
          om.position.set(0, 0.8, 0.56);
          outM.add(om);
          screens.push({ ctx: oScr.ctx, texture: oScr.texture, kind: 'transistor_meter' });
          addBananaJack(outM, -0.55, 0.28, 0.56, 0xef4444);
          addBananaJack(outM, 0.55, 0.28, 0.56, 0x2563eb);
          const ldMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0x34d399, emissiveIntensity: 0.6 });
          const ld = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 20), ldMat);
          ld.position.set(0, 1.62, 0);
          outM.add(ld);
          dynamicRefs.transistorLoadGlow = ldMat;
          addToolLabel(outM, 'مقياس I_C + حمل التضخيم', 0, 2.22, 0, { border: 'rgba(52, 211, 153, 0.85)' });
          appGroup.add(outM);

          const c1 = [new THREE.Vector3(-3.62, 0.26, 0.89), new THREE.Vector3(0, 0.6, 1.55), new THREE.Vector3(2.45, 0.28, 0.91)];
          const c2 = [new THREE.Vector3(3.55, 0.28, 0.91), new THREE.Vector3(2.1, 0.42, 1.3), new THREE.Vector3(0.65, 0.22, 0.99)];
          const c3 = [new THREE.Vector3(-0.65, 0.22, 0.99), new THREE.Vector3(-1.7, 0.35, 1.15), new THREE.Vector3(-2.58, 0.26, 0.89)];
          const b1 = [new THREE.Vector3(-0.35, 0.22, -1.21), new THREE.Vector3(-0.18, 0.45, -0.15), new THREE.Vector3(0, 0.22, 0.99)];
          const b2 = [new THREE.Vector3(-0.65, 0.22, 0.99), new THREE.Vector3(-0.2, 0.3, -0.25), new THREE.Vector3(0.35, 0.22, -1.21)];
          [c1, c2, b1].forEach((pts) => appGroup.add(createCurvedWire(pts, 0xef4444, 0.042)));
          [c3, b2].forEach((pts) => appGroup.add(createCurvedWire(pts, 0x2563eb, 0.042)));
          buildFlowParticles(new THREE.CatmullRomCurve3(b1), 3, 0xfbbf24, 'g6_base');
          buildFlowParticles(new THREE.CatmullRomCurve3(c2), 4, 0x34d399, 'g6_coll');
          buildFlowParticles(new THREE.CatmullRomCurve3(c3), 4, 0x93c5fd, 'g6_coll');
        } else {
          // PN Junction Diode Visualizer (Center)
          const dBase = buildBoxUnit(2.5, 0.35, 1.35, 0x1e293b, 0x0f172a);
          dBase.position.set(0, 0, 0.35);
          addShadowDisc(dBase, 2.8, 1.65);
          addBananaJack(dBase, -0.95, 0.18, 0.69, 0xef4444); // P anode
          addBananaJack(dBase, 0.95, 0.18, 0.69, 0x2563eb);  // N cathode
          const pBlk = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.72), new THREE.MeshStandardMaterial({ color: 0xef4444, transparent: true, opacity: 0.75 }));
          pBlk.position.set(-0.52, 0.85, 0);
          const nBlk = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.72), new THREE.MeshStandardMaterial({ color: 0x2563eb, transparent: true, opacity: 0.75 }));
          nBlk.position.set(0.52, 0.85, 0);
          const dep = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.75, 0.74), new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.55 }));
          dep.position.set(0, 0.85, 0);
          dynamicRefs.diodeDepletion = dep;
          dBase.add(pBlk, nBlk, dep);
          addToolLabel(dBase, 'ثنائي بلوري PN + منطقة الاستنزاف', 0, 1.75, 0, { border: 'rgba(250, 204, 21, 0.85)' });
          appGroup.add(dBase);

          // Milliammeter & LED Indicator (right)
          const amm = buildBoxUnit(1.95, 1.25, 1.05, 0x1e3a5f, 0x0f172a);
          amm.position.set(3.0, 0, 0.35);
          addShadowDisc(amm, 2.35, 1.4);
          const aScr = createDigitalScreenCanvas();
          const am = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.62), new THREE.MeshBasicMaterial({ map: aScr.texture }));
          am.position.set(0, 0.78, 0.54);
          amm.add(am);
          screens.push({ ctx: aScr.ctx, texture: aScr.texture, kind: 'diode_ammeter' });
          addBananaJack(amm, -0.52, 0.28, 0.54, 0xef4444);
          addBananaJack(amm, 0.52, 0.28, 0.54, 0x2563eb);
          const ledMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0x10b981, emissiveIntensity: 0.8 });
          const led = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 18), ledMat);
          led.position.set(0, 1.58, 0);
          amm.add(led);
          dynamicRefs.diodeGlowMat = ledMat;
          addToolLabel(amm, 'ملي أميتر + دايود ضوئي', 0, 2.18, 0);
          appGroup.add(amm);

          const dw1 = [new THREE.Vector3(-3.62, 0.26, 0.89), new THREE.Vector3(-2.35, 0.45, 1.3), new THREE.Vector3(-0.95, 0.18, 1.04)];
          const dw2 = [new THREE.Vector3(0.95, 0.18, 1.04), new THREE.Vector3(1.75, 0.45, 1.3), new THREE.Vector3(2.48, 0.28, 0.89)];
          const dw3 = [new THREE.Vector3(3.52, 0.28, 0.89), new THREE.Vector3(0.2, 0.35, -1.15), new THREE.Vector3(-2.58, 0.26, 0.89)];
          [dw1, dw2].forEach((pts) => appGroup.add(createCurvedWire(pts, 0xef4444, 0.044)));
          appGroup.add(createCurvedWire(dw3, 0x2563eb, 0.044));
          buildFlowParticles(new THREE.CatmullRomCurve3(dw1), 4, 0xfde047, 'g6_diode');
          buildFlowParticles(new THREE.CatmullRomCurve3(dw2), 4, 0xfde047, 'g6_diode');
          buildFlowParticles(new THREE.CatmullRomCurve3(dw3), 5, 0x93c5fd, 'g6_diode');
        }
      }

      // ────────────────────────────────────────────────
      // 21. GRADE 6 CH 8: ATOMIC SPECTRA & LASER LAB
      // ────────────────────────────────────────────────
      else if (mode === 'g6_spectra_laser_lab') {
        const psu = buildBoxUnit(1.9, 1.2, 1.0, 0x1e2d44, 0x0f172a);
        psu.position.set(-3.3, 0, -1.15);
        addShadowDisc(psu, 2.3, 1.35);
        const pScr = createDigitalScreenCanvas();
        drawDigitalScreen(pScr.ctx, pScr.texture, 'HV PUMP', `${st.laserPumpPct}%`, expId === 'g6_laser_principle' ? 'POP INV' : 'H₂ GAS', '#f43f5e');
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.58), new THREE.MeshBasicMaterial({ map: pScr.texture }));
        pm.position.set(0, 0.76, 0.52);
        psu.add(pm);
        screens.push({ ctx: pScr.ctx, texture: pScr.texture, kind: 'psu' });
        addBananaJack(psu, -0.5, 0.25, 0.52, 0xef4444);
        addBananaJack(psu, 0.5, 0.25, 0.52, 0x2563eb);
        addToolLabel(psu, 'مجهز الضخ الكهربائي', 0, 1.62, 0);
        appGroup.add(psu);

        // Optical Cavity / Discharge Tube
        const cavBase = buildBoxUnit(3.1, 0.3, 1.0, 0x1e293b, 0x0f172a);
        cavBase.position.set(-0.95, 0, 0.45);
        addShadowDisc(cavBase, 3.4, 1.35);
        addBananaJack(cavBase, -1.15, 0.18, 0.52, 0xef4444);
        addBananaJack(cavBase, 1.15, 0.18, 0.52, 0x2563eb);
        const gasTube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 2.55, 24),
          new THREE.MeshPhysicalMaterial({ color: expId === 'g6_laser_principle' ? 0xfda4af : 0xddd6fe, emissive: expId === 'g6_laser_principle' ? 0xe11d48 : 0x8b5cf6, emissiveIntensity: 0.65, transparent: true, opacity: 0.78 })
        );
        gasTube.rotation.z = Math.PI / 2;
        gasTube.position.y = 0.95;
        const mRear = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 20), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.08 }));
        mRear.rotation.z = Math.PI / 2;
        mRear.position.set(-1.32, 0.95, 0);
        const mOut = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 20), new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 }));
        mOut.rotation.z = Math.PI / 2;
        mOut.position.set(1.32, 0.95, 0);
        cavBase.add(gasTube, mRear, mOut);
        addToolLabel(cavBase, expId === 'g6_laser_principle' ? 'مرنان ليزري + ضخ' : 'أنبوبة تفريغ هيدروجين', 0, 1.72, 0, { border: 'rgba(244, 63, 94, 0.85)' });
        appGroup.add(cavBase);

        // Dual wires PSU -> Tube
        appGroup.add(
          createCurvedWire([new THREE.Vector3(-3.8, 0.25, -0.63), new THREE.Vector3(-3.1, 0.45, 0.3), new THREE.Vector3(-2.1, 0.18, 0.97)], 0xef4444, 0.042),
          createCurvedWire([new THREE.Vector3(-2.8, 0.25, -0.63), new THREE.Vector3(-1.3, 0.38, -0.35), new THREE.Vector3(0.2, 0.18, 0.97)], 0x2563eb, 0.042)
        );

        // Prism / Analyzer (for atomic spectra)
        if (expId !== 'g6_laser_principle') {
          const prism = new THREE.Mesh(
            new THREE.CylinderGeometry(0.55, 0.55, 0.85, 3),
            new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55, roughness: 0.06 })
          );
          prism.position.set(1.25, 0.85, 0.45);
          appGroup.add(prism);
          addToolLabel(appGroup, 'موشور تحليل الطيف', 1.25, 1.65, 0.45, { scale: 0.82 });
        }

        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, 2.8, 12),
          new THREE.MeshBasicMaterial({ color: expId === 'g6_laser_principle' ? 0xf43f5e : 0xa855f7, transparent: true, opacity: 0.88 })
        );
        beam.rotation.z = Math.PI / 2;
        beam.position.set(1.85, 0.95, 0.45);
        appGroup.add(beam);
        dynamicRefs.laserBeam = beam;

        // Spectrometer Display Screen (right)
        const specBox = buildBoxUnit(0.45, 1.95, 2.45, 0x0f172a, 0x334155);
        specBox.position.set(3.25, 0, 0.45);
        const sC = createDigitalScreenCanvas(400, 220);
        const sp = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.35), new THREE.MeshBasicMaterial({ map: sC.texture }));
        sp.rotation.y = -Math.PI / 2;
        sp.position.set(-0.24, 1.12, 0);
        specBox.add(sp);
        dynamicRefs.spectraCanvas = sC;
        addToolLabel(specBox, expId === 'g6_laser_principle' ? 'شعاع ليزر متشاكه' : 'مطياف خطوط بالمر', 0, 2.38, 0, { border: 'rgba(56, 189, 248, 0.85)' });
        appGroup.add(specBox);
      }

      // ────────────────────────────────────────────────
      // 22. GRADE 6 CH 9: NUCLEAR DECAY & SHIELDING (ألفا، بيتا، جاما)
      // ────────────────────────────────────────────────
      else if (mode === 'g6_nuclear_lab') {
        // Lead Source Collimator (left) with stepped brass collimator barrel & safety collar
        const srcLead = buildBoxUnit(1.35, 1.15, 1.2, 0x334155, 0xeab308);
        srcLead.position.set(-3.0, 0, 0);
        addShadowDisc(srcLead, 1.65, 1.45);
        const colBore = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.3, 0.36, 20),
          new THREE.MeshStandardMaterial({ color: 0xd4a24c, metalness: 0.9, roughness: 0.22 })
        );
        colBore.rotation.z = Math.PI / 2;
        colBore.position.set(0.66, 0.72, 0);
        const coreGlow = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 16), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
        coreGlow.position.set(0.84, 0.72, 0);
        srcLead.add(colBore, coreGlow);
        addToolLabel(srcLead, 'مصدر مشع (α / β / γ)', 0, 1.62, 0, { border: 'rgba(250, 204, 21, 0.85)' });
        appGroup.add(srcLead);

        // Shield Stand & Interchangeable Barrier (center)
        const shStand = buildBoxUnit(0.55, 0.22, 1.5, 0x1e293b, 0x0f172a);
        shStand.position.set(-0.2, 0, 0);
        addShadowDisc(shStand, 0.9, 1.75);
        appGroup.add(shStand);
        const shieldMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 1.55, 1.35),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.3, roughness: 0.5 })
        );
        shieldMesh.position.set(-0.2, 0.98, 0);
        shieldMesh.userData.inspectTag = 'nuclear_shield';
        shStand.userData.inspectTag = 'nuclear_shield';
        appGroup.add(shieldMesh);
        dynamicRefs.radiationShieldObj = shieldMesh;
        addToolLabel(appGroup, 'حاجز امتصاص الإشعاع', -0.2, 2.08, 0, { border: 'rgba(148, 163, 184, 0.85)' });

        // Geiger-Müller Tube Probe & Brass End-Window Grille + Base (right)
        const gmBase = buildBoxUnit(1.15, 0.25, 0.75, 0x1e293b, 0x0f172a);
        gmBase.position.set(1.65, 0, 0);
        const gmProbe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.3, 0.32, 1.35, 22),
          new THREE.MeshPhysicalMaterial({ color: 0x475569, metalness: 0.86, roughness: 0.22, clearcoat: 0.45 })
        );
        gmProbe.rotation.z = Math.PI / 2;
        gmProbe.position.set(0, 0.72, 0);
        const gmWindow = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.28, 0.08, 22),
          new THREE.MeshStandardMaterial({ color: 0xd4a24c, metalness: 0.92, roughness: 0.2 })
        );
        gmWindow.rotation.z = Math.PI / 2;
        gmWindow.position.set(-0.7, 0.72, 0);
        gmBase.add(gmProbe, gmWindow);
        addBananaJack(gmBase, -0.35, 0.14, 0.38, 0xef4444);
        addBananaJack(gmBase, 0.35, 0.14, 0.38, 0x2563eb);
        appGroup.add(gmBase);
        addToolLabel(gmBase, 'أنبوب غايغر-مولر', 0, 1.35, 0, { scale: 0.85 });

        const counterBox = buildBoxUnit(2.1, 1.35, 1.15, 0x1e2d44, 0x0f172a);
        counterBox.position.set(3.25, 0, 1.15);
        addShadowDisc(counterBox, 2.5, 1.45);
        const gScr = createDigitalScreenCanvas();
        const gm = new THREE.Mesh(new THREE.PlaneGeometry(1.68, 0.7), new THREE.MeshBasicMaterial({ map: gScr.texture }));
        gm.position.set(0, 0.84, 0.59);
        counterBox.add(gm);
        screens.push({ ctx: gScr.ctx, texture: gScr.texture, kind: 'geiger' });
        addBananaJack(counterBox, -0.55, 0.28, -0.59, 0xef4444);
        addBananaJack(counterBox, 0.55, 0.28, -0.59, 0x2563eb);
        addToolLabel(counterBox, 'عداد غايغر الرقمي', 0, 1.82, 0, { border: 'rgba(52, 211, 153, 0.85)' });
        appGroup.add(counterBox);

        // Dual wires Probe -> Geiger Counter
        appGroup.add(
          createCurvedWire([new THREE.Vector3(1.3, 0.14, 0.38), new THREE.Vector3(1.9, 0.38, 0.65), new THREE.Vector3(2.7, 0.28, 0.56)], 0xef4444, 0.044),
          createCurvedWire([new THREE.Vector3(2.0, 0.14, 0.38), new THREE.Vector3(3.1, 0.32, 0.45), new THREE.Vector3(3.8, 0.28, 0.56)], 0x2563eb, 0.044)
        );

        // Alpha (red), Beta (cyan), Gamma (yellow) radiation particles
        dynamicRefs.nuclearParticles = [];
        const kinds: ('alpha' | 'beta' | 'gamma')[] = ['alpha', 'beta', 'gamma'];
        for (let i = 0; i < 12; i++) {
          const kind = kinds[i % 3];
          const color = kind === 'alpha' ? 0xef4444 : kind === 'beta' ? 0x38bdf8 : 0xfacc15;
          const r = kind === 'alpha' ? 0.095 : kind === 'beta' ? 0.065 : 0.05;
          const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 10), new THREE.MeshBasicMaterial({ color }));
          mesh.position.set(-2.2, 0.72 + ((i % 3) - 1) * 0.22, ((i % 4) - 1.5) * 0.14);
          appGroup.add(mesh);
          dynamicRefs.nuclearParticles.push({ mesh, kind, phase: i / 12 });
        }
      }

      // Populate 3D-anchored in-instrument +/- and toggle controls directly inside each experiment apparatus
      const ctrls: AnchoredControlSpec[] = [];
      if (mode === 'circuit_rc_visual') {
        ctrls.push(
          {
            id: 'rc-v',
            anchor: new THREE.Vector3(-2.9, 0.42, -0.52),
            kind: 'stepper',
            title: 'جهد المصدر',
            getValueLabel: (s) => `${s.rcVoltage} V`,
            onDec: (s) => ({ rcVoltage: Math.max(5, s.rcVoltage - 1) }),
            onInc: (s) => ({ rcVoltage: Math.min(24, s.rcVoltage + 1) }),
          },
          {
            id: 'rc-r',
            anchor: new THREE.Vector3(-0.2, 0.35, -0.72),
            kind: 'stepper',
            title: 'المقاومة R',
            getValueLabel: (s) => `${s.rcResistanceKOhm} kΩ`,
            onDec: (s) => ({ rcResistanceKOhm: Math.max(1, s.rcResistanceKOhm - 2) }),
            onInc: (s) => ({ rcResistanceKOhm: Math.min(50, s.rcResistanceKOhm + 2) }),
          },
          {
            id: 'rc-c',
            anchor: new THREE.Vector3(1.05, 0.45, 1.88),
            kind: 'stepper',
            title: 'المتسعة C',
            getValueLabel: (s) => `${s.rcCapacitanceUf} µF`,
            onDec: (s) => ({ rcCapacitanceUf: Math.max(10, s.rcCapacitanceUf - 50) }),
            onInc: (s) => ({ rcCapacitanceUf: Math.min(1000, s.rcCapacitanceUf + 50) }),
          },
          {
            id: 'rc-sw',
            anchor: new THREE.Vector3(-1.3, 0.35, 1.85),
            kind: 'toggle',
            title: 'المفتاح',
            getValueLabel: (s) => (s.rcSwitch === 'charge' ? 'شحن' : s.rcSwitch === 'discharge' ? 'تفريغ' : 'فصل'),
            isActive: (s) => s.rcSwitch !== 'off',
            onToggle: (s) => ({
              rcSwitch: s.rcSwitch === 'charge' ? 'off' : s.rcSwitch === 'off' ? 'discharge' : 'charge',
            }),
          }
        );
      } else if (mode === 'electrostatics_charging' && experimentIdRef.current === 'ch1_charges_attraction_repulsion') {
        ctrls.push(
          {
            id: 'rod1-pol',
            anchor: new THREE.Vector3(-0.1, -0.7, 0.55),
            targetObj: dynamicRefs.hangingPivot,
            kind: 'toggle',
            title: 'الساق المعلقة',
            getValueLabel: (s) => (s.q1Uc > 0 ? 'معلقة: زجاج (+)' : 'معلقة: مطاط (−)'),
            isActive: () => true,
            onToggle: (s) => ({ q1Uc: s.q1Uc > 0 ? -5 : 5 }),
          },
          {
            id: 'rod2-pol',
            anchor: new THREE.Vector3(0, 0.45, 0.55),
            targetObj: dynamicRefs.rodObj,
            kind: 'toggle',
            title: 'الساق المقربة',
            getValueLabel: (s) => (s.q2Uc > 0 ? 'مقربة: زجاج (+)' : 'مقربة: مطاط (−)'),
            isActive: () => true,
            onToggle: (s) => ({ q2Uc: s.q2Uc > 0 ? -5 : 5 }),
          },
          {
            id: 'es-prox',
            anchor: new THREE.Vector3(0.8, 0.45, 0.85),
            kind: 'stepper',
            title: 'تقريب الساق',
            getValueLabel: (s) => `${Math.round(s.chargeProgress * 100)}%`,
            onDec: (s) => ({ chargeProgress: Math.max(0, Number((s.chargeProgress - 0.1).toFixed(2))) }),
            onInc: (s) => ({ chargeProgress: Math.min(1, Number((s.chargeProgress + 0.1).toFixed(2))) }),
          }
        );
      } else if (mode === 'electrostatics_charging') {
        ctrls.push(
          {
            id: 'es-rod',
            anchor: new THREE.Vector3(0, 0.45, 0.45),
            targetObj: dynamicRefs.rodObj,
            kind: 'stepper',
            title: 'تقريب الساق',
            getValueLabel: (s) => `${Math.round(s.chargeProgress * 100)}%`,
            onDec: (s) => ({ chargeProgress: Math.max(0, Number((s.chargeProgress - 0.1).toFixed(2))) }),
            onInc: (s) => ({ chargeProgress: Math.min(1, Number((s.chargeProgress + 0.1).toFixed(2))) }),
          },
          {
            id: 'es-method',
            anchor: new THREE.Vector3(0.9, 0.72, 0.85),
            kind: 'toggle',
            title: 'طريقة الشحن',
            getValueLabel: (s) => (s.chargeMethod === 'friction' ? 'دلك' : s.chargeMethod === 'contact' ? 'تماس' : 'حث'),
            isActive: () => true,
            onToggle: (s) => ({
              chargeMethod: s.chargeMethod === 'friction' ? 'contact' : s.chargeMethod === 'contact' ? 'induction' : 'friction',
            }),
          },
          {
            id: 'es-gnd',
            anchor: new THREE.Vector3(3.6, 0.45, 0.35),
            kind: 'toggle',
            title: 'تأريض',
            getValueLabel: (s) => (s.grounded ? 'مؤرّض ✓' : 'تأريض'),
            isActive: (s) => s.grounded,
            onToggle: (s) => ({ grounded: !s.grounded }),
          }
        );
      } else if (mode === 'electroscope_lab') {
        ctrls.push(
          {
            id: 'el-rod',
            anchor: new THREE.Vector3(0, 0.42, 0.45),
            targetObj: dynamicRefs.rodObj,
            kind: 'stepper',
            title: 'تقريب الساق',
            getValueLabel: (s) => `${Math.round(s.chargeProgress * 100)}%`,
            onDec: (s) => ({ chargeProgress: Math.max(0, Number((s.chargeProgress - 0.1).toFixed(2))) }),
            onInc: (s) => ({ chargeProgress: Math.min(1, Number((s.chargeProgress + 0.1).toFixed(2))) }),
          },
          {
            id: 'el-base',
            anchor: new THREE.Vector3(0, 0.65, 0.9),
            kind: 'toggle',
            title: 'شحنة الكشاف',
            getValueLabel: (s) =>
              s.electroscopeBaseCharge === 'neutral' ? 'متعادل' : s.electroscopeBaseCharge === 'positive' ? 'موجب (+)' : 'سالب (−)',
            isActive: (s) => s.electroscopeBaseCharge !== 'neutral',
            onToggle: (s) => ({
              electroscopeBaseCharge:
                s.electroscopeBaseCharge === 'neutral' ? 'positive' : s.electroscopeBaseCharge === 'positive' ? 'negative' : 'neutral',
            }),
          },
          {
            id: 'el-gnd',
            anchor: new THREE.Vector3(2.9, 0.42, 0.3),
            kind: 'toggle',
            title: 'تأريض',
            getValueLabel: (s) => (s.grounded ? 'مؤرّض ✓' : 'تأريض'),
            isActive: (s) => s.grounded,
            onToggle: (s) => ({ grounded: !s.grounded }),
          }
        );
      } else if (mode === 'coulomb_lab') {
        ctrls.push(
          {
            id: 'c-q1',
            anchor: new THREE.Vector3(0, 0.65, 0.55),
            targetObj: dynamicRefs.q1Obj,
            kind: 'stepper',
            title: 'q₁',
            getValueLabel: (s) => `${s.q1Uc} µC`,
            onDec: (s) => {
              const nv = s.q1Uc - 1;
              return { q1Uc: nv === 0 ? -1 : Math.max(-10, nv) };
            },
            onInc: (s) => {
              const nv = s.q1Uc + 1;
              return { q1Uc: nv === 0 ? 1 : Math.min(10, nv) };
            },
          },
          {
            id: 'c-r',
            anchor: new THREE.Vector3(0, 0.35, 0.62),
            kind: 'stepper',
            title: 'البعد r',
            getValueLabel: (s) => `${s.distanceCm} cm`,
            onDec: (s) => ({ distanceCm: Math.max(4, s.distanceCm - 2) }),
            onInc: (s) => ({ distanceCm: Math.min(30, s.distanceCm + 2) }),
          },
          {
            id: 'c-q2',
            anchor: new THREE.Vector3(0, 0.65, 0.55),
            targetObj: dynamicRefs.q2Obj,
            kind: 'stepper',
            title: 'q₂',
            getValueLabel: (s) => `${s.q2Uc} µC`,
            onDec: (s) => {
              const nv = s.q2Uc - 1;
              return { q2Uc: nv === 0 ? -1 : Math.max(-10, nv) };
            },
            onInc: (s) => {
              const nv = s.q2Uc + 1;
              return { q2Uc: nv === 0 ? 1 : Math.min(10, nv) };
            },
          }
        );
      } else if (mode === 'magnetism_field') {
        ctrls.push(
          {
            id: 'mag-b',
            anchor: new THREE.Vector3(0, 0.52, 0.65),
            targetObj: dynamicRefs.magGrp,
            kind: 'stepper',
            title: 'شدة المغناطيس',
            getValueLabel: (s) => `${s.magnetStrength.toFixed(1)}×`,
            onDec: (s) => ({ magnetStrength: Math.max(0.5, Number((s.magnetStrength - 0.1).toFixed(1))) }),
            onInc: (s) => ({ magnetStrength: Math.min(1.6, Number((s.magnetStrength + 0.1).toFixed(1))) }),
          },
          {
            id: 'mag-fil',
            anchor: new THREE.Vector3(2.2, 0.35, 1.35),
            kind: 'toggle',
            title: 'برادة',
            getValueLabel: (s) => (s.showIronFilings ? 'برادة: ظاهرة' : 'إظهار البرادة'),
            isActive: (s) => s.showIronFilings,
            onToggle: (s) => ({ showIronFilings: !s.showIronFilings }),
          },
          {
            id: 'mag-bar',
            anchor: new THREE.Vector3(-2.1, 0.35, 1.35),
            kind: 'toggle',
            title: 'حاجز',
            getValueLabel: (s) =>
              s.barrierType === 'none'
                ? 'حاجز: لا'
                : s.barrierType === 'hand'
                  ? 'حاجز: يد'
                  : s.barrierType === 'cardboard'
                    ? 'حاجز: كرتون'
                    : 'حاجز: ماء',
            isActive: (s) => s.barrierType !== 'none',
            onToggle: (s) => ({
              barrierType:
                s.barrierType === 'none'
                  ? 'cardboard'
                  : s.barrierType === 'cardboard'
                    ? 'water'
                    : s.barrierType === 'water'
                      ? 'hand'
                      : 'none',
            }),
          }
        );
      } else if (mode === 'circuit_ohms_law') {
        ctrls.push(
          {
            id: 'ohm-v',
            anchor: new THREE.Vector3(-2.9, 0.45, 0.85),
            kind: 'stepper',
            title: 'V',
            getValueLabel: (s) => `${s.circuitVoltage} V`,
            onDec: (s) => ({ circuitVoltage: Math.max(3, s.circuitVoltage - 1) }),
            onInc: (s) => ({ circuitVoltage: Math.min(24, s.circuitVoltage + 1) }),
          },
          {
            id: 'ohm-sw',
            anchor: new THREE.Vector3(-2.45, 0.35, 2.05),
            kind: 'toggle',
            title: 'المفتاح',
            getValueLabel: (s) => (s.switchClosed ? 'مغلق ✓' : 'مفتوح'),
            isActive: (s) => s.switchClosed,
            onToggle: (s) => ({ switchClosed: !s.switchClosed }),
          },
          {
            id: 'ohm-r1',
            anchor: new THREE.Vector3(-0.6, 0.38, 1.65),
            kind: 'stepper',
            title: 'R₁',
            getValueLabel: (s) => `${s.r1Ohm} Ω`,
            onDec: (s) => ({ r1Ohm: Math.max(1, s.r1Ohm - 1) }),
            onInc: (s) => ({ r1Ohm: Math.min(20, s.r1Ohm + 1) }),
          },
          {
            id: 'ohm-r2',
            anchor: new THREE.Vector3(1.15, 0.38, 1.65),
            kind: 'stepper',
            title: 'R₂',
            getValueLabel: (s) => `${s.r2Ohm} Ω`,
            onDec: (s) => ({ r2Ohm: Math.max(1, s.r2Ohm - 1) }),
            onInc: (s) => ({ r2Ohm: Math.min(20, s.r2Ohm + 1) }),
          },
          {
            id: 'ohm-mode',
            anchor: new THREE.Vector3(-0.2, 0.42, -0.78),
            kind: 'toggle',
            title: 'ربط',
            getValueLabel: (s) =>
              s.circuitMode === 'single' ? 'مفردة' : s.circuitMode === 'series' ? 'توالي' : s.circuitMode === 'parallel' ? 'توازي' : 'قصر',
            isActive: () => true,
            onToggle: (s) => ({
              circuitMode:
                s.circuitMode === 'single' ? 'series' : s.circuitMode === 'series' ? 'parallel' : s.circuitMode === 'parallel' ? 'short' : 'single',
            }),
          }
        );
      } else if (mode === 'battery_lemon_cell') {
        ctrls.push(
          {
            id: 'bat-conc',
            anchor: new THREE.Vector3(-1.32, 0.48, 0.85),
            kind: 'stepper',
            title: 'التركيز',
            getValueLabel: (s) => `${Math.round(s.acidConcentration * 100)}%`,
            onDec: (s) => ({ acidConcentration: Math.max(0.3, Number((s.acidConcentration - 0.1).toFixed(2))) }),
            onInc: (s) => ({ acidConcentration: Math.min(1.0, Number((s.acidConcentration + 0.1).toFixed(2))) }),
          },
          {
            id: 'bat-type',
            anchor: new THREE.Vector3(-1.32, 0.25, 1.38),
            kind: 'toggle',
            title: 'الخلية',
            getValueLabel: (s) => (s.cellType === 'lemon' ? 'خلية ليمون' : 'كلفانية H₂SO₄'),
            isActive: () => true,
            onToggle: (s) => ({ cellType: s.cellType === 'lemon' ? 'voltaic' : 'lemon' }),
          }
        );
      } else if (mode === 'power_safety_lab') {
        ctrls.push(
          {
            id: 'pwr-fuse',
            anchor: new THREE.Vector3(0.3, 0.45, 0.72),
            kind: 'stepper',
            title: 'الفاصم',
            getValueLabel: (s) => `${s.fuseLimitA} A`,
            onDec: (s) => ({ fuseLimitA: Math.max(5, s.fuseLimitA - 1), fuseBlown: false }),
            onInc: (s) => ({ fuseLimitA: Math.min(20, s.fuseLimitA + 1), fuseBlown: false }),
          },
          {
            id: 'pwr-heater',
            anchor: new THREE.Vector3(3.0, 0.75, 0.72),
            kind: 'toggle',
            title: 'مدفأة',
            getValueLabel: (s) => (s.fuseBlown ? 'إصلاح الفاصم' : s.mainsAppliances.heater ? 'مدفأة: شغّال' : 'تشغيل مدفأة'),
            isActive: (s) => !s.fuseBlown && s.mainsAppliances.heater,
            onToggle: (s) =>
              s.fuseBlown
                ? { fuseBlown: false, mainsAppliances: { ...s.mainsAppliances, heater: false } }
                : { mainsAppliances: { ...s.mainsAppliances, heater: !s.mainsAppliances.heater } },
          }
        );
      } else if (mode === 'electromagnetism_oersted') {
        ctrls.push(
          {
            id: 'oer-i',
            anchor: new THREE.Vector3(2.85, 0.45, -0.18),
            kind: 'stepper',
            title: 'التيار',
            getValueLabel: (s) => `${s.emCurrentA.toFixed(1)} A`,
            onDec: (s) => ({ emCurrentA: Math.max(0, Number((s.emCurrentA - 0.5).toFixed(1))) }),
            onInc: (s) => ({ emCurrentA: Math.min(5, Number((s.emCurrentA + 0.5).toFixed(1))) }),
          },
          {
            id: 'oer-turns',
            anchor: new THREE.Vector3(-0.6, 0.48, 0.65),
            kind: 'stepper',
            title: 'اللفات',
            getValueLabel: (s) => `${s.emTurns} لفة`,
            onDec: (s) => ({ emTurns: Math.max(20, s.emTurns - 20) }),
            onInc: (s) => ({ emTurns: Math.min(300, s.emTurns + 20) }),
          },
          {
            id: 'oer-pol',
            anchor: new THREE.Vector3(2.6, 0.35, 1.85),
            kind: 'toggle',
            title: 'القطبية',
            getValueLabel: (s) => (s.emReversed ? 'قطبية معكوسة' : 'عكس القطبية'),
            isActive: (s) => s.emReversed,
            onToggle: (s) => ({ emReversed: !s.emReversed }),
          }
        );
      } else if (mode === 'electromagnetic_induction') {
        ctrls.push(
          {
            id: 'gen-rpm',
            anchor: new THREE.Vector3(-0.5, 0.45, 0.85),
            kind: 'stepper',
            title: 'السرعة',
            getValueLabel: (s) => `${s.genSpeedRpm} RPM`,
            onDec: (s) => ({ genSpeedRpm: Math.max(30, s.genSpeedRpm - 15) }),
            onInc: (s) => ({ genSpeedRpm: Math.min(300, s.genSpeedRpm + 15) }),
          },
          {
            id: 'gen-type',
            anchor: new THREE.Vector3(-0.5, 0.32, 1.72),
            kind: 'toggle',
            title: 'النوع',
            getValueLabel: (s) => (s.genType === 'ac' ? 'مولد AC' : 'مولد DC'),
            isActive: () => true,
            onToggle: (s) => ({ genType: s.genType === 'ac' ? 'dc' : 'ac' }),
          }
        );
      } else if (mode === 'transformer_lab') {
        ctrls.push(
          {
            id: 'tr-v1',
            anchor: new THREE.Vector3(-3.3, 0.45, 0.65),
            kind: 'stepper',
            title: 'V₁',
            getValueLabel: (s) => `${s.trV1} V`,
            onDec: (s) => ({ trV1: Math.max(12, s.trV1 - 12) }),
            onInc: (s) => ({ trV1: Math.min(240, s.trV1 + 12) }),
          },
          {
            id: 'tr-src',
            anchor: new THREE.Vector3(-3.3, 0.25, 1.15),
            kind: 'toggle',
            title: 'المصدر',
            getValueLabel: (s) => (s.trSourceType === 'ac' ? 'مصدر AC' : 'مصدر DC'),
            isActive: (s) => s.trSourceType === 'ac',
            onToggle: (s) => ({ trSourceType: s.trSourceType === 'ac' ? 'dc' : 'ac' }),
          },
          {
            id: 'tr-n1',
            anchor: new THREE.Vector3(-1.17, 0.52, 0.95),
            kind: 'stepper',
            title: 'N₁',
            getValueLabel: (s) => `N₁ ${s.trN1}`,
            onDec: (s) => ({ trN1: Math.max(100, s.trN1 - 100) }),
            onInc: (s) => ({ trN1: Math.min(2000, s.trN1 + 100) }),
          },
          {
            id: 'tr-n2',
            anchor: new THREE.Vector3(1.17, 0.52, 0.95),
            kind: 'stepper',
            title: 'N₂',
            getValueLabel: (s) => `N₂ ${s.trN2}`,
            onDec: (s) => ({ trN2: Math.max(50, s.trN2 - 100) }),
            onInc: (s) => ({ trN2: Math.min(2000, s.trN2 + 100) }),
          }
        );
      } else if (mode === 'energy_sources_lab') {
        ctrls.push(
          {
            id: 'en-sun',
            anchor: new THREE.Vector3(-2.7, 0.55, -0.05),
            kind: 'stepper',
            title: 'شمس',
            getValueLabel: (s) => `${s.sunIntensity}%`,
            onDec: (s) => ({ sunIntensity: Math.max(10, s.sunIntensity - 10) }),
            onInc: (s) => ({ sunIntensity: Math.min(100, s.sunIntensity + 10) }),
          },
          {
            id: 'en-wind',
            anchor: new THREE.Vector3(0, 0.55, -0.45),
            kind: 'stepper',
            title: 'رياح',
            getValueLabel: (s) => `${s.windSpeedMs.toFixed(1)} m/s`,
            onDec: (s) => ({ windSpeedMs: Math.max(1, Number((s.windSpeedMs - 1).toFixed(1))) }),
            onInc: (s) => ({ windSpeedMs: Math.min(15, Number((s.windSpeedMs + 1).toFixed(1))) }),
          },
          {
            id: 'en-hydro',
            anchor: new THREE.Vector3(2.7, 0.55, -0.05),
            kind: 'stepper',
            title: 'ماء',
            getValueLabel: (s) => `${s.waterHeadM} m`,
            onDec: (s) => ({ waterHeadM: Math.max(10, s.waterHeadM - 10) }),
            onInc: (s) => ({ waterHeadM: Math.min(100, s.waterHeadM + 10) }),
          },
          {
            id: 'en-src',
            anchor: new THREE.Vector3(0, 0.45, 2.05),
            kind: 'toggle',
            title: 'المصدر',
            getValueLabel: (s) => (s.energySource === 'solar' ? 'شمسي' : s.energySource === 'wind' ? 'رياح' : 'مائي'),
            isActive: () => true,
            onToggle: (s) => ({
              energySource: s.energySource === 'solar' ? 'wind' : s.energySource === 'wind' ? 'hydro' : 'solar',
            }),
          }
        );
      } else if (mode === 'atmosphere_waves_lab') {
        ctrls.push(
          {
            id: 'atm-alt',
            anchor: new THREE.Vector3(0, 0.48, 0.4),
            targetObj: dynamicRefs.probeMesh,
            kind: 'stepper',
            title: 'الارتفاع',
            getValueLabel: (s) => `${s.altitudeKm} km`,
            onDec: (s) => ({ altitudeKm: Math.max(0, s.altitudeKm - 25) }),
            onInc: (s) => ({ altitudeKm: Math.min(550, s.altitudeKm + 25) }),
          },
          {
            id: 'atm-wave',
            anchor: new THREE.Vector3(-2.3, 0.45, 1.2),
            kind: 'toggle',
            title: 'الموجة',
            getValueLabel: (s) => (s.waveType === 'ground' ? 'أرضية' : s.waveType === 'sky' ? 'سماوية' : 'مايكرووية'),
            isActive: () => true,
            onToggle: (s) => ({
              waveType: s.waveType === 'ground' ? 'sky' : s.waveType === 'sky' ? 'microwave' : 'ground',
            }),
          }
        );
      } else if (mode === 'g6_eddy_currents') {
        ctrls.push(
          {
            id: 'eddy-b',
            anchor: new THREE.Vector3(-3.1, 0.45, -0.48),
            kind: 'stepper',
            title: 'قوة المغناطيس',
            getValueLabel: (s) => `${s.magnetStrength.toFixed(1)}×`,
            onDec: (s) => ({ magnetStrength: Math.max(0.5, Number((s.magnetStrength - 0.1).toFixed(1))) }),
            onInc: (s) => ({ magnetStrength: Math.min(1.8, Number((s.magnetStrength + 0.1).toFixed(1))) }),
          },
          {
            id: 'eddy-plate',
            anchor: new THREE.Vector3(0.3, 0.35, 1.42),
            kind: 'toggle',
            title: 'الصفيحة',
            getValueLabel: (s) => (s.eddyPlateType === 'solid' ? 'صفيحة صماء' : 'صفيحة مشققة'),
            isActive: (s) => s.eddyPlateType === 'solid',
            onToggle: (s) => ({ eddyPlateType: s.eddyPlateType === 'solid' ? 'slotted' : 'solid' }),
          }
        );
      } else if (mode === 'g6_self_induction') {
        ctrls.push({
          id: 'self-sw',
          anchor: new THREE.Vector3(-1.35, 0.35, 1.85),
          kind: 'toggle',
          title: 'المفتاح',
          getValueLabel: (s) => (s.switchClosed ? 'فتح (إشعال النيون)' : 'إغلاق المفتاح'),
          isActive: (s) => s.switchClosed,
          onToggle: (s) => ({ switchClosed: !s.switchClosed }),
        });
      } else if (mode === 'g6_ac_inductor_lab') {
        ctrls.push(
          {
            id: 'ac-f',
            anchor: new THREE.Vector3(-3.1, 0.45, 0.2),
            kind: 'stepper',
            title: 'التردد f',
            getValueLabel: (s) => `${s.acFreqHz} Hz`,
            onDec: (s) => ({ acFreqHz: Math.max(10, s.acFreqHz - 10) }),
            onInc: (s) => ({ acFreqHz: Math.min(200, s.acFreqHz + 10) }),
          },
          {
            id: 'ac-core',
            anchor: new THREE.Vector3(0.15, 0.38, 1.8),
            kind: 'toggle',
            title: 'القلب',
            getValueLabel: (s) => (s.inductorCoreIn ? 'قلب حديد ✓' : 'قلب هوائي'),
            isActive: (s) => s.inductorCoreIn,
            onToggle: (s) => ({ inductorCoreIn: !s.inductorCoreIn }),
          }
        );
      } else if (mode === 'g6_hertz_waves_lab') {
        ctrls.push({
          id: 'hz-ang',
          anchor: new THREE.Vector3(2.5, 0.48, 1.0),
          kind: 'stepper',
          title: 'الزاوية θ',
          getValueLabel: (s) => `${s.opticsAngleDeg}°`,
          onDec: (s) => ({ opticsAngleDeg: Math.max(0, s.opticsAngleDeg - 10) }),
          onInc: (s) => ({ opticsAngleDeg: Math.min(90, s.opticsAngleDeg + 10) }),
        });
      } else if (mode === 'g6_optics_lab') {
        const isPolarOrBrewster =
          expId === 'g6_polarization' ||
          expId === 'g6_wave_polarization' ||
          expId === 'g6_polarizer_intensity' ||
          expId === 'g6_brewster';
        ctrls.push(
          {
            id: 'opt-wl',
            anchor: new THREE.Vector3(-2.65, 0.45, 0.85),
            kind: 'stepper',
            title: 'λ',
            getValueLabel: (s) => `${s.opticsWavelengthNm} nm`,
            onDec: (s) => ({ opticsWavelengthNm: Math.max(380, s.opticsWavelengthNm - 20) }),
            onInc: (s) => ({ opticsWavelengthNm: Math.min(720, s.opticsWavelengthNm + 20) }),
          },
          isPolarOrBrewster
            ? {
                id: 'opt-ang',
                anchor: new THREE.Vector3(0.45, 0.48, 0.92),
                kind: 'stepper',
                title: 'θ',
                getValueLabel: (s) => `${s.opticsAngleDeg}°`,
                onDec: (s) => ({ opticsAngleDeg: Math.max(0, s.opticsAngleDeg - 10) }),
                onInc: (s) => ({ opticsAngleDeg: Math.min(90, s.opticsAngleDeg + 10) }),
              }
            : {
                id: 'opt-slit',
                anchor: new THREE.Vector3(-0.2, 0.48, 0.92),
                kind: 'stepper',
                title: 'الشق',
                getValueLabel: (s) => `${s.opticsSlitMm.toFixed(1)} mm`,
                onDec: (s) => ({ opticsSlitMm: Math.max(0.2, Number((s.opticsSlitMm - 0.1).toFixed(1))) }),
                onInc: (s) => ({ opticsSlitMm: Math.min(1.5, Number((s.opticsSlitMm + 0.1).toFixed(1))) }),
              }
        );
      } else if (mode === 'g6_modern_physics_lab') {
        ctrls.push(
          {
            id: 'mod-wl',
            anchor: new THREE.Vector3(-0.1, 1.38, 0.25),
            kind: 'stepper',
            title: 'λ',
            getValueLabel: (s) => `${s.opticsWavelengthNm} nm`,
            onDec: (s) => ({ opticsWavelengthNm: Math.max(250, s.opticsWavelengthNm - 20) }),
            onInc: (s) => ({ opticsWavelengthNm: Math.min(650, s.opticsWavelengthNm + 20) }),
          },
          expId === 'g6_heisenberg'
            ? {
                id: 'mod-dx',
                anchor: new THREE.Vector3(-3.0, 0.45, 1.85),
                kind: 'stepper',
                title: 'Δx',
                getValueLabel: (s) => `${s.opticsSlitMm.toFixed(1)} mm`,
                onDec: (s) => ({ opticsSlitMm: Math.max(0.2, Number((s.opticsSlitMm - 0.1).toFixed(1))) }),
                onInc: (s) => ({ opticsSlitMm: Math.min(1.5, Number((s.opticsSlitMm + 0.1).toFixed(1))) }),
              }
            : {
                id: 'mod-vs',
                anchor: new THREE.Vector3(-3.0, 0.45, 1.85),
                kind: 'stepper',
                title: 'V_s',
                getValueLabel: (s) => `${s.stoppingVoltage.toFixed(1)} V`,
                onDec: (s) => ({ stoppingVoltage: Math.max(0, Number((s.stoppingVoltage - 0.2).toFixed(1))) }),
                onInc: (s) => ({ stoppingVoltage: Math.min(3, Number((s.stoppingVoltage + 0.2).toFixed(1))) }),
              }
        );
      } else if (mode === 'g6_electronics_lab') {
        if (expId === 'g6_transistor') {
          ctrls.push({
            id: 'elec-ib',
            anchor: new THREE.Vector3(0, 0.42, -1.05),
            kind: 'stepper',
            title: 'I_B',
            getValueLabel: (s) => `${s.transistorIbUa} µA`,
            onDec: (s) => ({ transistorIbUa: Math.max(10, s.transistorIbUa - 10) }),
            onInc: (s) => ({ transistorIbUa: Math.min(120, s.transistorIbUa + 10) }),
          });
        } else {
          ctrls.push({
            id: 'elec-diode',
            anchor: new THREE.Vector3(0, 0.42, 1.1),
            kind: 'toggle',
            title: 'الانحياز',
            getValueLabel: (s) => (s.diodeBias === 'forward' ? 'انحياز أمامي' : 'انحياز عكسي'),
            isActive: (s) => s.diodeBias === 'forward',
            onToggle: (s) => ({ diodeBias: s.diodeBias === 'forward' ? 'reverse' : 'forward' }),
          });
        }
      } else if (mode === 'g6_spectra_laser_lab') {
        ctrls.push({
          id: 'sp-pump',
          anchor: new THREE.Vector3(-3.3, 0.45, -0.55),
          kind: 'stepper',
          title: 'الضخ',
          getValueLabel: (s) => `${s.laserPumpPct}%`,
          onDec: (s) => ({ laserPumpPct: Math.max(10, s.laserPumpPct - 10) }),
          onInc: (s) => ({ laserPumpPct: Math.min(100, s.laserPumpPct + 10) }),
        });
      } else if (mode === 'g6_nuclear_lab') {
        ctrls.push({
          id: 'nuc-sh',
          anchor: new THREE.Vector3(-0.2, 0.42, 0.9),
          kind: 'toggle',
          title: 'الدرع',
          getValueLabel: (s) =>
            s.radiationShield === 'none'
              ? 'بدون درع'
              : s.radiationShield === 'paper'
                ? 'درع: ورق'
                : s.radiationShield === 'aluminum'
                  ? 'درع: ألمنيوم'
                  : 'درع: رصاص',
          isActive: (s) => s.radiationShield !== 'none',
          onToggle: (s) => ({
            radiationShield:
              s.radiationShield === 'none'
                ? 'paper'
                : s.radiationShield === 'paper'
                  ? 'aluminum'
                  : s.radiationShield === 'aluminum'
                    ? 'lead'
                    : 'none',
          }),
        });
      }
      anchoredControlsRef.current = ctrls;
      setAnchoredSpecs(ctrls);
    };

    rebuildSceneRef.current = buildApparatus;
    buildApparatus(simModeRef.current, experimentIdRef.current);

    const getAnchorPosition = (id: string): THREE.Vector3 | null => {
      const rail = RAIL_POST_POSITIONS[id];
      if (rail) return new THREE.Vector3(rail.x, rail.y + 0.08, rail.z);
      const found = extraItemsRef.current.find((it) => it.id === id);
      if (found) return new THREE.Vector3(found.x, 0.34, found.z);
      return null;
    };

    const rebuildExtras = () => {
      disposeGroupMeshes(extraGroup);
      disposeGroupMeshes(extraWireGroup);
      disposeGroupMeshes(extraRailGroup);
      extraRoots = [];
      extraWireMeshes = [];
      extraRailMeshes = [];
      extraWirePulses = [];

      const curItems = extraItemsRef.current;
      const curSelected = selectedExtraIdRef.current;
      const curWireMode = wireModeRef.current;
      const curWireStart = wireStartIdRef.current;

      curItems.forEach((it) => {
        const root = buildExtraInstrumentMesh(it.kind, it.on);
        root.position.set(it.x, 0, it.z);
        root.rotation.y = it.rotationY;
        root.userData.extraId = it.id;

        if (it.id === curSelected || (curWireMode && it.id === curWireStart)) {
          const ringColor = curWireMode && it.id === curWireStart ? 0xf59e0b : 0x38bdf8;
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.56, 0.68, 32),
            new THREE.MeshBasicMaterial({
              color: ringColor,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: 0.92,
              depthWrite: false,
            })
          );
          ring.rotation.x = -Math.PI / 2;
          ring.position.y = 0.028;
          root.add(ring);
        }

        if (curWireMode) {
          const pin = new THREE.Mesh(
            new THREE.SphereGeometry(0.11, 14, 14),
            new THREE.MeshBasicMaterial({
              color: it.id === curWireStart ? 0xf59e0b : 0x38bdf8,
            })
          );
          pin.position.set(0, 0.95, 0);
          root.add(pin);
        }

        extraGroup.add(root);
        extraRoots.push(root);
      });

      // Experiment live rail connector posts (+ / − / E) shown in Wire Mode so users can wire unattached parts into any active experiment
      if (curWireMode) {
        Object.entries(RAIL_POST_POSITIONS).forEach(([id, info]) => {
          const postGrp = new THREE.Group();
          postGrp.position.set(info.x, 0, info.z);
          postGrp.userData.railId = id;

          const base = new THREE.Mesh(
            new THREE.CylinderGeometry(0.2, 0.24, 0.08, 18),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.5 })
          );
          base.position.y = 0.04;

          const cap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.13, 0.14, 0.22, 18),
            new THREE.MeshStandardMaterial({
              color: info.color,
              emissive: info.color,
              emissiveIntensity: curWireStart === id ? 0.9 : 0.35,
              roughness: 0.3,
            })
          );
          cap.position.y = 0.18;
          cap.userData.railId = id;

          postGrp.add(base, cap);
          if (curWireStart === id) {
            const hl = new THREE.Mesh(
              new THREE.RingGeometry(0.26, 0.34, 24),
              new THREE.MeshBasicMaterial({ color: 0xfde047, side: THREE.DoubleSide })
            );
            hl.rotation.x = -Math.PI / 2;
            hl.position.y = 0.03;
            postGrp.add(hl);
          }
          extraRailGroup.add(postGrp);
          extraRailMeshes.push(cap);
        });
      }

      // Render user-connected 3D wires with drooping catenary curves and animated current pulses
      extraWiresRef.current.forEach((w, idx) => {
        const p1 = getAnchorPosition(w.fromId);
        const p4 = getAnchorPosition(w.toId);
        if (!p1 || !p4) return;
        const midY = Math.max(p1.y, p4.y) + 0.58 + (idx % 3) * 0.18;
        const lateral = ((idx % 3) - 1) * 0.16;
        const p2 = new THREE.Vector3(
          THREE.MathUtils.lerp(p1.x, p4.x, 0.32),
          midY,
          THREE.MathUtils.lerp(p1.z, p4.z, 0.32) + lateral
        );
        const p3 = new THREE.Vector3(
          THREE.MathUtils.lerp(p1.x, p4.x, 0.68),
          midY,
          THREE.MathUtils.lerp(p1.z, p4.z, 0.68) + lateral
        );
        const curve = new THREE.CatmullRomCurve3([p1, p2, p3, p4]);
        const hexNum = parseInt(w.color.replace('#', ''), 16) || 0xef4444;
        const geo = new THREE.TubeGeometry(curve, 32, 0.038, 10, false);
        const mat = new THREE.MeshStandardMaterial({
          color: hexNum,
          emissive: hexNum,
          emissiveIntensity: 0.25,
          roughness: 0.36,
          metalness: 0.1,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.userData.wireId = w.id;
        extraWireGroup.add(mesh);
        extraWireMeshes.push(mesh);

        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.056, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xfde047 })
        );
        extraWireGroup.add(dot);
        extraWirePulses.push({ mesh: dot, curve, phase: (idx * 0.27) % 1 });
      });
    };

    rebuildExtrasRef.current = rebuildExtras;
    rebuildExtras();

    // Interactive Dragging of instruments on the table
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const dragOffset = new THREE.Vector3();
    const intersectPt = new THREE.Vector3();
    let draggingObj: THREE.Object3D | null = null;
    let draggingExtraRoot: THREE.Group | null = null;
    let draggingExtraId: string | null = null;
    let extraDragStartX = 0;
    let extraDragStartZ = 0;
    let extraDragMoved = false;

    const getCanvasPointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    let activeHandleType: string | null = null;
    let pointerStartX = 0;
    let pointerStartY = 0;
    let pointerMoved = false;
    let tapCandidateTag: string | null = null;
    let tapDownX = 0;
    let tapDownY = 0;
    let tapTracking = false;
    let lastHoverCheck = 0;
    const verticalPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

    const onPointerDown = (ev: PointerEvent) => {
      getCanvasPointer(ev);
      raycaster.setFromCamera(pointer, camera);
      tapDownX = ev.clientX;
      tapDownY = ev.clientY;
      tapTracking = true;
      tapCandidateTag = null;

      // Priority 0: Wire Mode — connect any extra item or experiment rail post, or remove clicked wire
      if (wireModeRef.current) {
        if (extraRailMeshes.length > 0) {
          const rHits = raycaster.intersectObjects(extraRailMeshes, false);
          if (rHits.length > 0) {
            const rid = rHits[0].object.userData.railId as string | undefined;
            if (rid && onWireAnchorClickRef.current) {
              onWireAnchorClickRef.current(rid);
              return;
            }
          }
        }
        if (extraRoots.length > 0) {
          const eHits = raycaster.intersectObjects(extraRoots, true);
          if (eHits.length > 0) {
            let obj: THREE.Object3D | null = eHits[0].object;
            while (obj && !obj.userData.extraId) obj = obj.parent;
            if (obj?.userData.extraId && onWireAnchorClickRef.current) {
              onWireAnchorClickRef.current(obj.userData.extraId as string);
              return;
            }
          }
        }
      }

      // Click on a custom wire removes it cleanly (outside drag)
      if (!wireModeRef.current && extraWireMeshes.length > 0) {
        const wHits = raycaster.intersectObjects(extraWireMeshes, false);
        if (wHits.length > 0) {
          const wid = wHits[0].object.userData.wireId as string | undefined;
          if (wid && onRemoveWireRef.current) {
            onRemoveWireRef.current(wid);
            return;
          }
        }
      }

      // Priority 0.5: User-spawned free extra instruments — always draggable in XZ by hand/mouse!
      if (extraRoots.length > 0) {
        const eHits = raycaster.intersectObjects(extraRoots, true);
        if (eHits.length > 0) {
          let obj: THREE.Object3D | null = eHits[0].object;
          while (obj && !extraRoots.includes(obj as THREE.Group)) obj = obj.parent;
          if (obj && obj.userData.extraId) {
            draggingExtraRoot = obj as THREE.Group;
            draggingExtraId = obj.userData.extraId as string;
            extraDragStartX = draggingExtraRoot.position.x;
            extraDragStartZ = draggingExtraRoot.position.z;
            extraDragMoved = false;
            controls.enabled = false;
            raycaster.ray.intersectPlane(dragPlane, intersectPt);
            dragOffset.copy(draggingExtraRoot.position).sub(intersectPt);
            renderer.domElement.style.cursor = 'grabbing';
            renderer.domElement.setPointerCapture?.(ev.pointerId);
            onSelectExtraRef.current?.(draggingExtraId);
            return;
          }
        }
      }

      // Priority 1: Always-on direct manipulation of interactive instruments (rod, knife switch, 3-way switch, ground pad, Coulomb charges)
      if (interactiveHandles.length > 0) {
        const handleHits = raycaster.intersectObjects(interactiveHandles, false);
        if (handleHits.length > 0) {
          const hitObj = handleHits[0].object;
          const hType = hitObj.userData.interactiveType as string | undefined;
          if (hType) {
            activeHandleType = hType;
            pointerStartX = ev.clientX;
            pointerStartY = ev.clientY;
            pointerMoved = false;
            tapTracking = false;
            controls.enabled = false;
            renderer.domElement.style.cursor = 'grabbing';
            renderer.domElement.setPointerCapture?.(ev.pointerId);
            return;
          }
        }
      }

      // Record potential guided-apparatus tap target (does NOT block OrbitControls!)
      if (onInspectApparatusRef.current && appGroup.children.length > 0) {
        const appHits = raycaster.intersectObjects(appGroup.children, true);
        for (const h of appHits) {
          let obj: THREE.Object3D | null = h.object;
          while (obj && obj !== appGroup) {
            if (typeof obj.userData.inspectTag === 'string') {
              tapCandidateTag = obj.userData.inspectTag;
              break;
            }
            obj = obj.parent;
          }
          if (tapCandidateTag) break;
        }
        if (!tapCandidateTag && appHits.length > 0) {
          tapCandidateTag = 'default';
        }
      }

      // Priority 2: Optional whole-unit drag only when explicitly toggled on (RC visual mode)
      if (!dragEnabledRef.current || draggableObjects.length === 0) return;
      const hits = raycaster.intersectObjects(draggableObjects, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !draggableObjects.includes(obj)) obj = obj.parent;
        if (obj) {
          draggingObj = obj;
          tapTracking = false;
          controls.enabled = false;
          raycaster.ray.intersectPlane(dragPlane, intersectPt);
          dragOffset.copy(draggingObj.position).sub(intersectPt);
          renderer.domElement.style.cursor = 'grabbing';
        }
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      // Smooth continuous XZ dragging for any user-spawned extra instrument
      if (draggingExtraRoot && draggingExtraId) {
        getCanvasPointer(ev);
        raycaster.setFromCamera(pointer, camera);
        if (raycaster.ray.intersectPlane(dragPlane, intersectPt)) {
          const nx = THREE.MathUtils.clamp(intersectPt.x + dragOffset.x, -4.9, 4.9);
          const nz = THREE.MathUtils.clamp(intersectPt.z + dragOffset.z, -2.75, 2.75);
          if (Math.hypot(nx - extraDragStartX, nz - extraDragStartZ) > 0.08) {
            extraDragMoved = true;
          }
          draggingExtraRoot.position.x = nx;
          draggingExtraRoot.position.z = nz;
        }
        return;
      }

      // Active direct manipulation of a 3D instrument handle
      if (activeHandleType) {
        const dx = ev.clientX - pointerStartX;
        const dy = ev.clientY - pointerStartY;
        if (Math.hypot(dx, dy) > 6) pointerMoved = true;

        const emit = onDirectStateChangeRef.current;
        const mode = simModeRef.current;

        if (activeHandleType === 'charging_rod' && emit) {
          getCanvasPointer(ev);
          raycaster.setFromCamera(pointer, camera);
          if (raycaster.ray.intersectPlane(verticalPlane, intersectPt)) {
            const prog =
              experimentIdRef.current === 'ch1_charges_attraction_repulsion'
                ? THREE.MathUtils.clamp((2.75 - intersectPt.x) / 1.45, 0, 1)
                : mode === 'electroscope_lab'
                  ? THREE.MathUtils.clamp((intersectPt.x + 2.2) / 2.05, 0, 1)
                  : THREE.MathUtils.clamp((intersectPt.x + 2.3) / 1.15, 0, 1);
            emit({ chargeProgress: prog });
          }
          return;
        }

        if (activeHandleType === 'coulomb_charge' && emit) {
          getCanvasPointer(ev);
          raycaster.setFromCamera(pointer, camera);
          if (raycaster.ray.intersectPlane(verticalPlane, intersectPt)) {
            const half = THREE.MathUtils.clamp(Math.abs(intersectPt.x), 0.85, 3.3);
            const nextDist = Math.round(THREE.MathUtils.clamp((half / 3.0) * 30, 4, 30));
            emit({ distanceCm: nextDist });
          }
          return;
        }

        if (activeHandleType === 'ohm_switch' && emit && Math.abs(dy) > 16) {
          // Drag down/right closes switch; drag up/left opens switch
          emit({ switchClosed: dy > 0 });
          pointerStartY = ev.clientY;
          pointerMoved = true;
          return;
        }

        if (activeHandleType === 'oersted_switch' && emit && Math.abs(dy) > 16) {
          emit({ emCurrentA: dy > 0 ? Math.max(2.5, simStateRef.current.emCurrentA || 2.5) : 0 });
          pointerStartY = ev.clientY;
          pointerMoved = true;
          return;
        }

        if (activeHandleType === 'rc_switch' && emit && Math.abs(dx) > 26) {
          const cur = simStateRef.current.rcSwitch;
          const next: LabSimState['rcSwitch'] =
            dx < 0
              ? cur === 'discharge' ? 'off' : 'charge'
              : cur === 'charge' ? 'off' : 'discharge';
          emit({ rcSwitch: next });
          pointerStartX = ev.clientX;
          pointerMoved = true;
          return;
        }
        return;
      }

      if (draggingObj) {
        getCanvasPointer(ev);
        raycaster.setFromCamera(pointer, camera);
        if (raycaster.ray.intersectPlane(dragPlane, intersectPt)) {
          draggingObj.position.x = THREE.MathUtils.clamp(intersectPt.x + dragOffset.x, -4.4, 4.4);
          draggingObj.position.z = THREE.MathUtils.clamp(intersectPt.z + dragOffset.z, -2.3, 2.3);
        }
        return;
      }

      // Throttled hover cursor feedback on interactive 3D handles & extra instruments
      const now = performance.now();
      if (now - lastHoverCheck > 60) {
        lastHoverCheck = now;
        getCanvasPointer(ev);
        raycaster.setFromCamera(pointer, camera);
        const hitHandle =
          interactiveHandles.length > 0 && raycaster.intersectObjects(interactiveHandles, false).length > 0;
        const hitExtra = extraRoots.length > 0 && raycaster.intersectObjects(extraRoots, true).length > 0;
        const hitApparatus =
          dragEnabledRef.current &&
          draggableObjects.length > 0 &&
          raycaster.intersectObjects(draggableObjects, true).length > 0;
        const hitWire = !wireModeRef.current && extraWireMeshes.length > 0 && raycaster.intersectObjects(extraWireMeshes, false).length > 0;
        renderer.domElement.style.cursor = hitHandle || hitExtra || hitApparatus || hitWire ? 'grab' : 'default';
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (draggingExtraRoot && draggingExtraId) {
        const id = draggingExtraId;
        const nx = draggingExtraRoot.position.x;
        const nz = draggingExtraRoot.position.z;
        const moved = extraDragMoved;
        draggingExtraRoot = null;
        draggingExtraId = null;
        controls.enabled = true;
        renderer.domElement.releasePointerCapture?.(ev.pointerId);
        renderer.domElement.style.cursor = 'default';
        if (moved) {
          onUpdateExtraRef.current?.(id, { x: nx, z: nz });
        } else {
          const item = extraItemsRef.current.find((i) => i.id === id);
          const meta = item ? EXTRA_INSTRUMENT_LIST.find((m) => m.kind === item.kind) : undefined;
          if (item && meta?.toggleable) {
            onUpdateExtraRef.current?.(id, { on: !item.on });
          } else if (item && (item.kind === 'glass_rod' || item.kind === 'plastic_rod')) {
            onUpdateExtraRef.current?.(id, {
              kind: item.kind === 'glass_rod' ? 'plastic_rod' : 'glass_rod',
            });
          }
        }
        return;
      }

      if (activeHandleType) {
        const emit = onDirectStateChangeRef.current;
        const st = simStateRef.current;
        // Quick tap/click toggles state cleanly on switches, ground pads, and charging rod polarity!
        if (!pointerMoved && emit) {
          if (activeHandleType === 'ohm_switch') {
            emit({ switchClosed: !st.switchClosed });
          } else if (activeHandleType === 'oersted_switch') {
            emit({ emCurrentA: st.emCurrentA > 0 ? 0 : 2.5 });
          } else if (activeHandleType === 'rc_switch') {
            const next: LabSimState['rcSwitch'] =
              st.rcSwitch === 'off' ? 'charge' : st.rcSwitch === 'charge' ? 'discharge' : 'off';
            emit({ rcSwitch: next });
          } else if (activeHandleType === 'ground_toggle') {
            emit({ grounded: !st.grounded });
          } else if (activeHandleType === 'charging_rod') {
            if (experimentIdRef.current === 'ch1_charges_attraction_repulsion') {
              emit({ q2Uc: st.q2Uc > 0 ? -5 : 5 });
              setActiveCtrlId('rod2-pol');
              activeCtrlIdRef.current = 'rod2-pol';
              onInspectApparatusRef.current?.('rod2');
            } else {
              emit({ rodPolarity: st.rodPolarity === 'positive' ? 'negative' : 'positive' });
            }
          }
        }
        renderer.domElement.releasePointerCapture?.(ev.pointerId);
        activeHandleType = null;
        controls.enabled = true;
        renderer.domElement.style.cursor = 'default';
      }
      if (draggingObj) {
        draggingObj = null;
        controls.enabled = true;
        renderer.domElement.releasePointerCapture?.(ev.pointerId);
        renderer.domElement.style.cursor = 'default';
      }
      if (tapTracking) {
        tapTracking = false;
        if (Math.hypot(ev.clientX - tapDownX, ev.clientY - tapDownY) < 6) {
          onInspectApparatusRef.current?.(tapCandidateTag);
          if (tapCandidateTag && anchoredControlsRef.current.length > 0) {
            const rect = renderer.domElement.getBoundingClientRect();
            const tx = ev.clientX - rect.left;
            const ty = ev.clientY - rect.top;
            let bestId: string | null = null;
            let bestDist = Infinity;
            anchoredControlsRef.current.forEach((spec) => {
              const pt = new THREE.Vector3();
              if (spec.targetObj) {
                spec.targetObj.getWorldPosition(pt);
                pt.add(spec.anchor);
              } else {
                pt.copy(spec.anchor);
              }
              pt.project(camera);
              const px = (pt.x * 0.5 + 0.5) * rect.width;
              const py = (-pt.y * 0.5 + 0.5) * rect.height;
              const d = Math.hypot(px - tx, py - ty);
              if (d < bestDist) {
                bestDist = d;
                bestId = spec.id;
              }
            });
            setActiveCtrlId(bestId);
            activeCtrlIdRef.current = bestId;
          } else {
            setActiveCtrlId(null);
            activeCtrlIdRef.current = null;
          }
        }
        tapCandidateTag = null;
      }
    };

    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    // Resize observer
    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    // Animation loop paced properly for software WebGL
    let frameId = 0;
    let disposed = false;
    const _v = new THREE.Vector3();
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const wavelengthToCss = (nm: number): string => {
      if (nm < 380) return '#a855f7';
      if (nm < 450) return '#6366f1';
      if (nm < 495) return '#3b82f6';
      if (nm < 570) return '#22c55e';
      if (nm < 590) return '#eab308';
      if (nm < 620) return '#f97316';
      return '#ef4444';
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const st = simStateRef.current;
      const mode = simModeRef.current;
      const expId = experimentIdRef.current;

      controls.update();

      // Precompute curriculum physics kernels in real time
      const ohmsRes = simulateOhmsLawCircuit(
        st.circuitMode,
        st.circuitVoltage,
        st.r1Ohm,
        st.r2Ohm,
        st.switchClosed,
        st.wrongAmmeterParallel
      );

      const acIndL = st.inductorCoreIn ? 0.35 : 0.04;
      const acImp = calculateAcImpedance({
        voltageRms: st.isRunning ? 12 : 0,
        freqHz: Math.max(10, st.acFreqHz),
        resistanceOhm: 0.5,
        inductanceH: acIndL,
        capacitanceF: 0,
      });
      const acXl = acImp.xlOhm;
      const acIL = st.isRunning ? acImp.currentRmsA : 0;

      const trRes = calculateTransformerRealtime(
        st.trV1,
        st.trN1,
        st.trN2,
        st.trEfficiency,
        st.trSourceType === 'ac',
        100
      );

      const genRes = calculateFaradayInduction({
        turnsN: 120,
        deltaFluxWb: 0,
        deltaTSec: 0.05,
        coilAreaM2: 0.015,
        magneticFieldT: 0.45,
        rpm: st.isRunning ? st.genSpeedRpm : 0,
      });

      const workFuncEv = 2.2;
      const peRes = calculatePhotoelectricRealtime(
        st.opticsWavelengthNm,
        st.stoppingVoltage,
        st.sunIntensity,
        workFuncEv
      );
      const ePhEv = peRes.photonEnergyEv;
      const kMaxEv = peRes.kMaxEv;
      const photoCurrentUa = st.isRunning ? peRes.photocurrentUa : 0;

      const diodeMa = st.isRunning ? (st.diodeBias === 'forward' ? 24.5 : 0.0) : 0;
      const icMa = st.isRunning ? (st.transistorIbUa * 80) / 1000 : 0;

      let shieldFactor = 1.0;
      if (st.radiationShield === 'paper') shieldFactor = 0.65;
      else if (st.radiationShield === 'aluminum') shieldFactor = 0.32;
      else if (st.radiationShield === 'lead') shieldFactor = 0.05;
      const geigerCpm = st.isRunning ? Math.round(1280 * shieldFactor) : 0;

      // Update self-induction switch-break voltage spike
      if (mode === 'g6_self_induction') {
        if (dynamicRefs.lastSwitchFlag === undefined) {
          dynamicRefs.lastSwitchFlag = st.switchClosed;
          dynamicRefs.selfIndSpike = 0;
        }
        if (dynamicRefs.lastSwitchFlag && !st.switchClosed) {
          dynamicRefs.selfIndSpike = 1.0;
        }
        dynamicRefs.lastSwitchFlag = st.switchClosed;
        dynamicRefs.selfIndSpike = Math.max(0, (dynamicRefs.selfIndSpike ?? 0) - dt * 1.15);
      }

      // Update live digital instrument screens
      screens.forEach((s) => {
        if (s.kind === 'psu') {
          if (mode === 'g6_modern_physics_lab') {
            drawDigitalScreen(s.ctx, s.texture, 'STOP VOLTAGE', `${st.stoppingVoltage.toFixed(1)} V`, `λ = ${st.opticsWavelengthNm} nm`, '#38bdf8');
          } else if (mode === 'g6_spectra_laser_lab') {
            drawDigitalScreen(s.ctx, s.texture, 'HV PUMP', `${st.laserPumpPct}%`, expId === 'g6_laser_principle' ? 'POP INV' : 'H₂ GAS', '#f43f5e');
          } else if (mode === 'g6_electronics_lab') {
            if (expId === 'g6_transistor') {
              drawDigitalScreen(s.ctx, s.texture, 'V_CC SUPPLY', '12.0 V', `I_B = ${st.transistorIbUa} µA`, '#38bdf8');
            } else {
              drawDigitalScreen(
                s.ctx,
                s.texture,
                'PN BIAS',
                st.diodeBias === 'forward' ? 'FORWARD +' : 'REVERSE −',
                st.diodeBias === 'forward' ? 'V = +3.0 V' : 'V = −3.0 V',
                st.diodeBias === 'forward' ? '#34d399' : '#f87171'
              );
            }
          } else if (mode === 'g6_self_induction') {
            drawDigitalScreen(s.ctx, s.texture, 'DC 9V COIL', st.switchClosed ? '9.0 V' : 'OPEN 0 V', st.switchClosed ? 'MAGNETIZED' : 'FLUX DROP', '#f8fafc');
          } else if (mode === 'g6_eddy_currents') {
            drawDigitalScreen(
              s.ctx,
              s.texture,
              'ELECTROMAGNET',
              st.isRunning ? `${(st.magnetStrength * 4.0).toFixed(1)} A` : '0.0 A',
              st.eddyPlateType === 'solid' ? 'SOLID PLATE' : 'SLOTTED',
              '#38bdf8'
            );
          } else {
            const val = mode === 'circuit_rc_visual' ? `${st.rcVoltage.toFixed(0)} V` : `${st.circuitVoltage.toFixed(1)} V`;
            drawDigitalScreen(s.ctx, s.texture, 'DC POWER', val, st.switchClosed || mode === 'circuit_rc_visual' ? 'ACTIVE' : 'STANDBY', '#f8fafc');
          }
        } else if (s.kind === 'resistor') {
          drawDigitalScreen(s.ctx, s.texture, 'RESISTOR', `${st.rcResistanceKOhm} kΩ`, '', '#38bdf8');
        } else if (s.kind === 'voltmeter') {
          if (mode === 'circuit_rc_visual') {
            drawDigitalScreen(s.ctx, s.texture, 'DC VOLTMETER', `${st.rcVc.toFixed(2)} V`, `I = ${st.rcCurrentMa.toFixed(1)} mA`, '#38bdf8');
          } else {
            const vRead = st.switchClosed
              ? st.circuitMode === 'series'
                ? ohmsRes.vDrop1V
                : st.circuitVoltage
              : 0;
            const sub =
              st.circuitMode === 'series' && st.switchClosed
                ? `V₁=${ohmsRes.vDrop1V.toFixed(1)} · V₂=${ohmsRes.vDrop2V.toFixed(1)}`
                : 'PARALLEL';
            drawDigitalScreen(s.ctx, s.texture, 'VOLTMETER', `${vRead.toFixed(2)} V`, sub, '#38bdf8');
          }
        } else if (s.kind === 'ammeter') {
          const cur = ohmsRes.totalCurrentA;
          drawDigitalScreen(
            s.ctx,
            s.texture,
            st.wrongAmmeterParallel ? 'خطأ توصيل!' : 'AMMETER',
            `${cur.toFixed(2)} A`,
            st.wrongAmmeterParallel ? 'SHORT RISK' : `Req=${ohmsRes.reqOhm.toFixed(1)}Ω`,
            st.wrongAmmeterParallel ? '#ef4444' : '#fbbf24'
          );
        } else if (s.kind === 'galv') {
          const emf = st.cellType === 'lemon' ? 0.9 * st.acidConcentration : 1.1 * st.acidConcentration;
          drawDigitalScreen(s.ctx, s.texture, 'GALVANOMETER', `${emf.toFixed(2)} V`, st.cellType === 'lemon' ? 'LEMON' : 'H₂SO₄', '#34d399');
        } else if (s.kind === 'power') {
          const p =
            (st.mainsAppliances.heater ? 1600 : 0) +
            (st.mainsAppliances.iron ? 1000 : 0) +
            (st.mainsAppliances.washer ? 500 : 0) +
            (st.mainsAppliances.lamp ? 100 : 0) +
            (st.mainsAppliances.fan ? 200 : 0);
          const cur = st.fuseBlown ? 0 : p / 220;
          drawDigitalScreen(
            s.ctx,
            s.texture,
            st.fuseBlown ? 'انصهر الفاصم!' : '220V MAINS',
            `${cur.toFixed(1)} A`,
            `${p} W`,
            st.fuseBlown ? '#ef4444' : '#facc15'
          );
        } else if (s.kind === 'tr_in') {
          if (mode === 'g6_ac_inductor_lab') {
            drawDigitalScreen(s.ctx, s.texture, 'AC OSCILLATOR', `${st.acFreqHz} Hz`, 'V_rms = 12 V', '#f97316');
          } else {
            drawDigitalScreen(
              s.ctx,
              s.texture,
              st.trSourceType === 'ac' ? 'PRIMARY (AC)' : 'PRIMARY (DC)',
              `${st.trV1} V`,
              `N₁ = ${st.trN1}`,
              st.trSourceType === 'ac' ? '#f97316' : '#ef4444'
            );
          }
        } else if (s.kind === 'tr_out') {
          const v2 = trRes.v2;
          drawDigitalScreen(
            s.ctx,
            s.texture,
            st.trSourceType === 'ac' ? 'SECONDARY (AC)' : 'DC لا يعمل',
            `${v2.toFixed(1)} V`,
            st.trSourceType === 'ac' ? `η=${st.trEfficiency}% · I₂=${trRes.i2.toFixed(2)}A` : 'NO FLUX CHANGE',
            st.trSourceType === 'ac' ? '#38bdf8' : '#ef4444'
          );
        } else if (s.kind === 'energy_out') {
          const pKw =
            st.energySource === 'solar'
              ? (st.sunIntensity / 100) * 1.2
              : st.energySource === 'wind'
                ? st.windSpeedMs >= 5.4
                  ? Math.pow(st.windSpeedMs / 8, 2) * 1.4
                  : 0.08
                : (st.waterHeadM / 100) * 1.8;
          const srcName = st.energySource === 'solar' ? 'SOLAR PV' : st.energySource === 'wind' ? 'WIND GEN' : 'HYDRO GEN';
          drawDigitalScreen(s.ctx, s.texture, srcName, `${pKw.toFixed(2)} kW`, st.energySource === 'wind' && st.windSpeedMs < 5.4 ? 'V < 5.4 m/s' : 'ACTIVE', '#34d399');
        } else if (s.kind === 'self_ind') {
          const spike = dynamicRefs.selfIndSpike ?? 0;
          const peakV = spike > 0.08 ? 95 * spike : st.switchClosed ? 9.0 : 0.0;
          drawDigitalScreen(
            s.ctx,
            s.texture,
            spike > 0.15 ? 'NEON FLASH!' : 'e_ind METER',
            `${peakV.toFixed(1)} V`,
            spike > 0.15 ? 'SELF-EMF > 80V' : st.switchClosed ? 'STEADY I' : 'SWITCH OPEN',
            spike > 0.15 ? '#f97316' : '#38bdf8'
          );
        } else if (s.kind === 'ac_ammeter') {
          drawDigitalScreen(s.ctx, s.texture, 'AC AMMETER', `${(acIL * 1000).toFixed(1)} mA`, `X_L = ${acXl.toFixed(1)} Ω`, '#fbbf24');
        } else if (s.kind === 'ac_voltmeter') {
          drawDigitalScreen(s.ctx, s.texture, 'AC VOLTMETER', st.isRunning ? '12.0 V' : '0.0 V', `L = ${acIndL.toFixed(2)} H`, '#38bdf8');
        } else if (s.kind === 'photo_ammeter') {
          drawDigitalScreen(
            s.ctx,
            s.texture,
            ePhEv > workFuncEv ? 'PHOTO CURRENT' : 'BELOW f₀',
            `${photoCurrentUa.toFixed(1)} µA`,
            `Kmax=${kMaxEv.toFixed(2)}eV`,
            photoCurrentUa > 0.1 ? '#34d399' : '#f87171'
          );
        } else if (s.kind === 'diode_ammeter') {
          drawDigitalScreen(
            s.ctx,
            s.texture,
            st.diodeBias === 'forward' ? 'CONDUCTING' : 'BLOCKED',
            `${diodeMa.toFixed(1)} mA`,
            st.diodeBias === 'forward' ? 'THIN DEPL.' : 'WIDE DEPL.',
            st.diodeBias === 'forward' ? '#34d399' : '#f87171'
          );
        } else if (s.kind === 'transistor_meter') {
          drawDigitalScreen(s.ctx, s.texture, 'COLLECTOR I_C', `${icMa.toFixed(2)} mA`, `β=80 · I_B=${st.transistorIbUa}µA`, '#34d399');
        } else if (s.kind === 'geiger') {
          drawDigitalScreen(
            s.ctx,
            s.texture,
            'GEIGER CPM',
            `${geigerCpm} CPM`,
            `SHIELD: ${st.radiationShield.toUpperCase()}`,
            geigerCpm > 700 ? '#f87171' : geigerCpm > 200 ? '#fbbf24' : '#34d399'
          );
        }
      });

      // Mode-specific 3D animations
      if (dynamicRefs.switchLever) {
        const targetAngle = st.rcSwitch === 'charge' ? 0.58 : st.rcSwitch === 'discharge' ? -0.58 : 0;
        dynamicRefs.switchLever.rotation.z = THREE.MathUtils.damp(dynamicRefs.switchLever.rotation.z, targetAngle, 9, dt);
      }
      if (dynamicRefs.ohmSwitchLever) {
        const targetZ = st.switchClosed ? 0 : 0.72;
        dynamicRefs.ohmSwitchLever.rotation.z = THREE.MathUtils.damp(dynamicRefs.ohmSwitchLever.rotation.z, targetZ, 11, dt);
        const col = st.switchClosed ? 0x10b981 : 0xef4444;
        dynamicRefs.switchHandleMat?.color.setHex(col);
        if (dynamicRefs.switchLedMat) {
          dynamicRefs.switchLedMat.color.setHex(col);
          dynamicRefs.switchLedMat.emissive.setHex(col);
        }
      }
      if (dynamicRefs.oerstedSwitchLever) {
        const targetZ = st.emCurrentA > 0 ? 0 : 0.72;
        dynamicRefs.oerstedSwitchLever.rotation.z = THREE.MathUtils.damp(dynamicRefs.oerstedSwitchLever.rotation.z, targetZ, 11, dt);
        const col = st.emCurrentA > 0 ? 0x10b981 : 0xef4444;
        dynamicRefs.oerstedHandleMat?.color.setHex(col);
        if (dynamicRefs.oerstedLedMat) {
          dynamicRefs.oerstedLedMat.color.setHex(col);
          dynamicRefs.oerstedLedMat.emissive.setHex(col);
        }
      }

      if (dynamicRefs.electronFlow) {
        let speedScale = 0;
        if (mode === 'circuit_rc_visual') {
          speedScale = st.rcSwitch === 'off' ? 0 : THREE.MathUtils.clamp(st.rcCurrentMa * 0.65, -2.5, 2.5);
        } else if (mode === 'circuit_ohms_law') {
          const liveI = ohmsRes.totalCurrentA;
          speedScale = liveI > 0.01 ? THREE.MathUtils.clamp(liveI * 0.55, 0.18, 3.2) : 0;
        } else if (mode === 'battery_lemon_cell') {
          speedScale = st.isRunning ? 0.85 * st.acidConcentration : 0;
        } else if (mode === 'power_safety_lab') {
          const p =
            (st.mainsAppliances.heater ? 1600 : 0) +
            (st.mainsAppliances.iron ? 1000 : 0) +
            (st.mainsAppliances.washer ? 500 : 0) +
            (st.mainsAppliances.lamp ? 100 : 0) +
            (st.mainsAppliances.fan ? 200 : 0);
          speedScale = !st.fuseBlown && p > 0 ? THREE.MathUtils.clamp(p / 1200, 0.35, 2.6) : 0;
        } else if (mode === 'electromagnetism_oersted') {
          speedScale = st.emCurrentA > 0 ? THREE.MathUtils.clamp(st.emCurrentA * 0.4, 0.25, 2.5) * (st.emReversed ? -1 : 1) : 0;
        } else if (mode === 'electromagnetic_induction') {
          const spd = st.isRunning ? THREE.MathUtils.clamp(st.genSpeedRpm / 60, 0.2, 2.5) : 0;
          speedScale = st.genType === 'ac' ? spd * (Math.sin(elapsed * 5) >= 0 ? 1 : -1) : spd;
        } else if (mode === 'transformer_lab') {
          speedScale = st.isRunning ? 0.9 : 0;
        } else if (mode === 'energy_sources_lab') {
          speedScale = st.isRunning ? 0.95 : 0;
        } else if (mode === 'g6_eddy_currents') {
          speedScale = st.isRunning ? THREE.MathUtils.clamp(st.magnetStrength * 0.8, 0.4, 2.2) : 0;
        } else if (mode === 'g6_self_induction') {
          speedScale = st.switchClosed ? 1.1 : 0;
        } else if (mode === 'g6_ac_inductor_lab') {
          const oscDir = Math.sin(elapsed * Math.min(18, st.acFreqHz * 0.14)) >= 0 ? 1 : -1;
          speedScale = st.isRunning ? THREE.MathUtils.clamp(acIL * 3.5, 0.25, 2.6) * oscDir : 0;
        } else if (mode === 'g6_electronics_lab') {
          if (expId === 'g6_transistor') {
            speedScale = st.isRunning && st.transistorIbUa > 0 ? THREE.MathUtils.clamp(st.transistorIbUa / 40, 0.25, 2.6) : 0;
          } else {
            speedScale = st.isRunning && st.diodeBias === 'forward' ? 1.15 : 0;
          }
        }

        dynamicRefs.electronFlow.forEach((ef) => {
          let active = Math.abs(speedScale) > 0.02;
          let dir = 1;
          if (mode === 'battery_lemon_cell' && ef.cellTag) {
            active = active && ef.cellTag === st.cellType;
          } else if (mode === 'circuit_ohms_law' && ef.flowTag) {
            active = active && ef.flowTag === st.circuitMode;
          } else if (mode === 'circuit_rc_visual' && ef.flowTag) {
            if (ef.flowTag === 'rc_charge') active = active && st.rcSwitch === 'charge';
            else if (ef.flowTag === 'rc_discharge') active = active && st.rcSwitch === 'discharge';
            else if (ef.flowTag === 'rc_loop') {
              active = active && st.rcSwitch !== 'off';
              dir = st.rcSwitch === 'discharge' ? -1 : 1;
            }
          } else if (mode === 'transformer_lab' && ef.flowTag) {
            if (ef.flowTag === 'tr_sec') active = active && st.trSourceType === 'ac';
          } else if (mode === 'energy_sources_lab' && ef.flowTag) {
            if (ef.flowTag !== st.energySource) active = false;
            else if (ef.flowTag === 'wind' && st.windSpeedMs < 5.4) dir = 0.25;
            else if (ef.flowTag === 'solar' && st.sunIntensity < 5) active = false;
          } else if (mode === 'g6_electronics_lab' && ef.flowTag === 'g6_base') {
            dir = 0.65;
          }

          ef.mesh.visible = active;
          if (active) {
            ef.offset = (ef.offset + dt * ef.speed * speedScale * dir + 10) % 1;
            ef.curve.getPointAt(ef.offset, _v);
            ef.mesh.position.copy(_v);
          }
        });
      }

      // Sync realistic glass vs amber ebonite charging rod PBR appearance
      if (
        dynamicRefs.rodMat &&
        dynamicRefs.rodChargeRingMat &&
        dynamicRefs.rodClothMat &&
        expId !== 'ch1_charges_attraction_repulsion'
      ) {
        const isGlass = st.rodPolarity === 'positive';
        dynamicRefs.rodMat.color.setHex(isGlass ? 0xcbeafe : 0xd99b26);
        dynamicRefs.rodMat.emissive.setHex(isGlass ? 0xef4444 : 0x0284c7);
        dynamicRefs.rodMat.roughness = isGlass ? 0.08 : 0.32;
        dynamicRefs.rodMat.transparent = isGlass;
        dynamicRefs.rodMat.opacity = isGlass ? 0.82 : 1.0;
        dynamicRefs.rodChargeRingMat.color.setHex(isGlass ? 0xef4444 : 0x38bdf8);
        dynamicRefs.rodChargeRingMat.emissive.setHex(isGlass ? 0xef4444 : 0x38bdf8);
        dynamicRefs.rodClothMat.color.setHex(isGlass ? 0xbe123c : 0x7c2d12);
      }

      if (
        mode === 'electrostatics_charging' &&
        expId === 'ch1_charges_attraction_repulsion' &&
        dynamicRefs.hangingPivot &&
        dynamicRefs.rodObj
      ) {
        const r1Pos = st.q1Uc > 0;
        const r2Pos = st.q2Uc > 0;
        const sameSign = r1Pos === r2Pos;

        if (dynamicRefs.hangingRodMat && dynamicRefs.hangingRingMat && dynamicRefs.hangingClothMat) {
          dynamicRefs.hangingRodMat.color.setHex(r1Pos ? 0xcbeafe : 0xd99b26);
          dynamicRefs.hangingRodMat.emissive.setHex(r1Pos ? 0xef4444 : 0x0284c7);
          dynamicRefs.hangingRodMat.roughness = r1Pos ? 0.08 : 0.32;
          dynamicRefs.hangingRodMat.transparent = r1Pos;
          dynamicRefs.hangingRodMat.opacity = r1Pos ? 0.82 : 1.0;
          dynamicRefs.hangingRingMat.color.setHex(r1Pos ? 0xef4444 : 0x38bdf8);
          dynamicRefs.hangingRingMat.emissive.setHex(r1Pos ? 0xef4444 : 0x38bdf8);
          dynamicRefs.hangingClothMat.color.setHex(r1Pos ? 0xbe123c : 0x7c2d12);
        }
        if (dynamicRefs.rodMat && dynamicRefs.rodChargeRingMat && dynamicRefs.rodClothMat) {
          dynamicRefs.rodMat.color.setHex(r2Pos ? 0xcbeafe : 0xd99b26);
          dynamicRefs.rodMat.emissive.setHex(r2Pos ? 0xef4444 : 0x0284c7);
          dynamicRefs.rodMat.roughness = r2Pos ? 0.08 : 0.32;
          dynamicRefs.rodMat.transparent = r2Pos;
          dynamicRefs.rodMat.opacity = r2Pos ? 0.82 : 1.0;
          dynamicRefs.rodChargeRingMat.color.setHex(r2Pos ? 0xef4444 : 0x38bdf8);
          dynamicRefs.rodChargeRingMat.emissive.setHex(r2Pos ? 0xef4444 : 0x38bdf8);
          dynamicRefs.rodClothMat.color.setHex(r2Pos ? 0xbe123c : 0x7c2d12);
        }
        if (dynamicRefs.rodPosTex && dynamicRefs.rodNegTex) {
          dynamicRefs.hangingBadges?.forEach((sp) => {
            const mat = sp.material as THREE.SpriteMaterial;
            const targetTex = r1Pos ? dynamicRefs.rodPosTex! : dynamicRefs.rodNegTex!;
            if (mat.map !== targetTex) {
              mat.map = targetTex;
              mat.needsUpdate = true;
            }
          });
          dynamicRefs.rightBadges?.forEach((sp) => {
            const mat = sp.material as THREE.SpriteMaterial;
            const targetTex = r2Pos ? dynamicRefs.rodPosTex! : dynamicRefs.rodNegTex!;
            if (mat.map !== targetTex) {
              mat.map = targetTex;
              mat.needsUpdate = true;
            }
          });
        }

        const targetX2 = 2.75 - st.chargeProgress * 1.45;
        dynamicRefs.rodObj.position.x = THREE.MathUtils.damp(dynamicRefs.rodObj.position.x, targetX2, 12, dt);

        const strength = 0.07 + st.chargeProgress * 0.32;
        const sway = st.isRunning ? Math.sin(elapsed * 3.1) * 0.025 * (0.4 + st.chargeProgress) : 0;
        // Same sign -> repel (swing left, negative Z rotation); opposite sign -> attract (swing right, positive Z rotation)
        const targetAngle = (sameSign ? -strength : strength) + sway;
        dynamicRefs.hangingPivot.rotation.z = THREE.MathUtils.damp(
          dynamicRefs.hangingPivot.rotation.z,
          targetAngle,
          8,
          dt
        );

        if (dynamicRefs.forceArrow1 && dynamicRefs.forceArrow2) {
          const swingX = -1.05 + Math.sin(dynamicRefs.hangingPivot.rotation.z) * 1.25;
          const arrowLen = THREE.MathUtils.clamp(0.4 + st.chargeProgress * 0.65, 0.38, 1.05);
          const arrowColor = sameSign ? 0x38bdf8 : 0xf43f5e;
          dynamicRefs.forceArrow1.setColor(arrowColor);
          dynamicRefs.forceArrow2.setColor(arrowColor);
          dynamicRefs.forceArrow1.position.set(swingX, 2.55, 0);
          dynamicRefs.forceArrow1.setDirection(_p0.set(sameSign ? -1 : 1, 0, 0));
          dynamicRefs.forceArrow1.setLength(arrowLen, 0.22, 0.14);
          dynamicRefs.forceArrow2.position.set(dynamicRefs.rodObj.position.x - 0.15, 2.55, 0);
          dynamicRefs.forceArrow2.setDirection(_p1.set(sameSign ? 1 : -1, 0, 0));
          dynamicRefs.forceArrow2.setLength(arrowLen, 0.22, 0.14);
        }
      }

      if (mode === 'electrostatics_charging' && dynamicRefs.rodObj && dynamicRefs.chargeDots) {
        const targetX = -2.3 + st.chargeProgress * 1.15;
        dynamicRefs.rodObj.position.x = THREE.MathUtils.damp(dynamicRefs.rodObj.position.x, targetX, 12, dt);
        if (dynamicRefs.groundWire) dynamicRefs.groundWire.visible = st.grounded;

        const SPHERE_CX = 0.9;
        const SPHERE_CY = 2.16;
        const SPHERE_CZ = 0;
        const SURFACE_DOT_R = 0.912;
        const SURFACE_BADGE_R = 0.995;
        const t = st.chargeMethod === 'induction' ? THREE.MathUtils.clamp(st.chargeProgress, 0, 1) : 0;
        const dirTmp = new THREE.Vector3();

        dynamicRefs.chargeDots.forEach((cd) => {
          // Determine attracted hemisphere (−X near rod) vs repelled hemisphere (+X far from rod)
          const attractedToRod =
            (st.rodPolarity === 'negative' && cd.type === 'p') ||
            (st.rodPolarity === 'positive' && cd.type === 'e');
          const targetDir = attractedToRod ? cd.poleLeftDir : cd.poleRightDir;

          // Smoothly glide strictly along the spherical surface (normalize() prevents ANY floating or clipping!)
          dirTmp.lerpVectors(cd.restDir, targetDir, t).normalize();

          cd.dot.position.set(
            SPHERE_CX + dirTmp.x * SURFACE_DOT_R,
            SPHERE_CY + dirTmp.y * SURFACE_DOT_R,
            SPHERE_CZ + dirTmp.z * SURFACE_DOT_R
          );
          cd.mesh.position.set(
            SPHERE_CX + dirTmp.x * SURFACE_BADGE_R,
            SPHERE_CY + dirTmp.y * SURFACE_BADGE_R,
            SPHERE_CZ + dirTmp.z * SURFACE_BADGE_R
          );

          const isDrained =
            st.grounded &&
            cd.type === (st.rodPolarity === 'negative' ? 'e' : 'p') &&
            st.chargeProgress > 0.5;
          const isNeutralExcess =
            st.chargeMethod === 'contact' &&
            st.chargeProgress > 0.5 &&
            cd.type !== (st.rodPolarity === 'negative' ? 'e' : 'p');
          const vis = !isDrained && !isNeutralExcess;
          cd.mesh.visible = vis;
          cd.dot.visible = vis;
        });
      }

      if (mode === 'electroscope_lab' && dynamicRefs.leafLeft && dynamicRefs.leafRight) {
        const rodY = 4.2 - st.chargeProgress * 0.85;
        const rodX = -2.2 + st.chargeProgress * 2.05;
        if (dynamicRefs.rodObj) {
          dynamicRefs.rodObj.position.x = THREE.MathUtils.damp(dynamicRefs.rodObj.position.x, rodX, 12, dt);
          dynamicRefs.rodObj.position.y = THREE.MathUtils.damp(dynamicRefs.rodObj.position.y, rodY, 12, dt);
        }
        if (dynamicRefs.groundWire) dynamicRefs.groundWire.visible = st.grounded;
        let spread = 0.04;
        if (st.grounded) spread = 0.03;
        else if (st.electroscopeBaseCharge === 'neutral') spread = 0.04 + st.chargeProgress * 0.55;
        else if (st.electroscopeBaseCharge === st.rodPolarity) spread = 0.35 + st.chargeProgress * 0.48;
        else spread = Math.max(0.05, 0.42 - st.chargeProgress * 0.36);

        dynamicRefs.leafLeft.rotation.z = THREE.MathUtils.damp(dynamicRefs.leafLeft.rotation.z, -spread, 8, dt);
        dynamicRefs.leafRight.rotation.z = THREE.MathUtils.damp(dynamicRefs.leafRight.rotation.z, spread, 8, dt);
      }

      if (mode === 'coulomb_lab' && dynamicRefs.q1Obj && dynamicRefs.q2Obj) {
        const half = THREE.MathUtils.clamp((st.distanceCm / 30) * 3.0, 0.85, 3.3);
        dynamicRefs.q1Obj.position.x = -half;
        dynamicRefs.q2Obj.position.x = half;
        const cRes = calculateCoulombForce(st.q1Uc, st.q2Uc, st.distanceCm);
        const repel = cRes.repulsive;
        const mag = cRes.forceN;
        const arrowLen = THREE.MathUtils.clamp(Math.log10(mag + 1) * 0.65, 0.35, 1.9);
        if (dynamicRefs.forceArrow1 && dynamicRefs.forceArrow2) {
          dynamicRefs.forceArrow1.position.set(-half, 1.75, 0);
          dynamicRefs.forceArrow1.setDirection(_p0.set(repel ? -1 : 1, 0, 0));
          dynamicRefs.forceArrow1.setLength(arrowLen);
          dynamicRefs.forceArrow2.position.set(half, 1.75, 0);
          dynamicRefs.forceArrow2.setDirection(_p1.set(repel ? 1 : -1, 0, 0));
          dynamicRefs.forceArrow2.setLength(arrowLen);
        }
        if (dynamicRefs.fieldLinesGrp) dynamicRefs.fieldLinesGrp.visible = st.showFieldLines;
      }

      if (mode === 'magnetism_field') {
        const isHand = st.barrierType === 'hand';
        if (dynamicRefs.magShadowDisc) dynamicRefs.magShadowDisc.visible = !isHand;
        if (dynamicRefs.trayGrp) dynamicRefs.trayGrp.visible = isHand;
        if (dynamicRefs.handBarrierGrp) dynamicRefs.handBarrierGrp.visible = isHand;
        if (dynamicRefs.handFieldLoops) {
          dynamicRefs.handFieldLoops.visible = isHand && st.isRunning;
          dynamicRefs.handFieldLoops.scale.setScalar(0.92 + (st.magnetStrength - 0.8) * 0.14);
        }
        if (dynamicRefs.paperclipsGrp) {
          dynamicRefs.paperclipsGrp.visible = isHand;
          if (isHand) {
            const lifted = st.isRunning && st.magnetStrength >= 0.45;
            const liftFraction = lifted ? THREE.MathUtils.clamp((st.magnetStrength - 0.45) / 0.85, 0.18, 1.0) : 0;
            dynamicRefs.paperclipsGrp.children.forEach((child, idx) => {
              if ((child as THREE.Sprite).isSprite) return;
              const trayPos = child.userData.trayPos as THREE.Vector3 | undefined;
              const palmPos = child.userData.palmPos as THREE.Vector3 | undefined;
              if (!trayPos || !palmPos) return;
              const clipLifted = lifted && idx / 16 < liftFraction + 0.12;
              _clipTarget.copy(clipLifted ? palmPos : trayPos);
              child.position.x = THREE.MathUtils.damp(child.position.x, _clipTarget.x, 7, dt);
              child.position.y = THREE.MathUtils.damp(
                child.position.y,
                _clipTarget.y + (clipLifted ? Math.sin(elapsed * 2.2 + idx * 0.7) * 0.015 : 0),
                7,
                dt
              );
              child.position.z = THREE.MathUtils.damp(child.position.z, _clipTarget.z, 7, dt);
              const baseRz = (child.userData.baseRz as number) ?? 0;
              child.rotation.z = THREE.MathUtils.damp(child.rotation.z, clipLifted ? baseRz + Math.sin(elapsed * 1.8 + idx) * 0.04 : 0, 6, dt);
            });
          }
        }
        if (dynamicRefs.magGrp) {
          const targetY = isHand ? 1.85 : 0;
          dynamicRefs.magGrp.position.y = THREE.MathUtils.damp(dynamicRefs.magGrp.position.y, targetY, 8, dt);
        }
        if (dynamicRefs.filingsGroup) {
          dynamicRefs.filingsGroup.visible = st.showIronFilings && !isHand;
        }
        if (dynamicRefs.filingsLabel) {
          dynamicRefs.filingsLabel.visible = st.showIronFilings && !isHand;
        }
        if (dynamicRefs.fieldLinesGrp) {
          dynamicRefs.fieldLinesGrp.visible = !isHand;
          dynamicRefs.fieldLinesGrp.scale.setScalar(0.82 + st.magnetStrength * 0.22);
        }
        if (dynamicRefs.compassNeedle) {
          dynamicRefs.compassNeedle.rotation.y = Math.sin(elapsed * 1.4) * 0.05;
        }
        if (dynamicRefs.barrierMesh) {
          const showPanel = st.barrierType === 'cardboard' || st.barrierType === 'water';
          dynamicRefs.barrierMesh.visible = showPanel;
          const mat = dynamicRefs.barrierMesh.material as THREE.MeshStandardMaterial;
          if (st.barrierType === 'water') {
            mat.color.setHex(0x0ea5e9);
            mat.opacity = 0.42;
          } else {
            mat.color.setHex(0xb45309);
            mat.opacity = 0.88;
          }
        }
        if (dynamicRefs.cardboardLabel) dynamicRefs.cardboardLabel.visible = st.barrierType === 'cardboard';
        if (dynamicRefs.waterLabel) dynamicRefs.waterLabel.visible = st.barrierType === 'water';
      }

      if (mode === 'battery_lemon_cell') {
        if (dynamicRefs.lemonGrp) dynamicRefs.lemonGrp.visible = st.cellType === 'lemon';
        if (dynamicRefs.voltaicGrp) dynamicRefs.voltaicGrp.visible = st.cellType === 'voltaic';
      }

      if (mode === 'circuit_ohms_law' && dynamicRefs.bulbGlow1 && dynamicRefs.bulbGlow2) {
        if (dynamicRefs.wiresSingle) dynamicRefs.wiresSingle.visible = st.circuitMode === 'single';
        if (dynamicRefs.wiresSeries) dynamicRefs.wiresSeries.visible = st.circuitMode === 'series';
        if (dynamicRefs.wiresParallel) dynamicRefs.wiresParallel.visible = st.circuitMode === 'parallel';
        if (dynamicRefs.wiresShort) dynamicRefs.wiresShort.visible = st.circuitMode === 'short';
        if (dynamicRefs.wrongAmmJumper) dynamicRefs.wrongAmmJumper.visible = st.wrongAmmeterParallel;

        const liveI = ohmsRes.totalCurrentA;
        const b1Factor = st.switchClosed ? THREE.MathUtils.clamp(ohmsRes.branch1CurrentA / 1.5, 0.12, 2.2) : 0;
        const b2Factor = st.switchClosed ? THREE.MathUtils.clamp((ohmsRes.branch2CurrentA || liveI) / 1.5, 0.12, 2.2) : 0;
        const b1Int =
          !st.switchClosed || st.wrongAmmeterParallel ? 0 : st.circuitMode === 'short' ? 0 : st.circuitMode === 'series' ? b1Factor * 0.9 : b1Factor * 1.45;
        const b2Int =
          !st.switchClosed || st.wrongAmmeterParallel ? 0 : st.circuitMode === 'single' ? 0 : st.circuitMode === 'short' ? b2Factor * 2.3 : st.circuitMode === 'series' ? b2Factor * 0.9 : b2Factor * 1.45;
        const b1On = b1Int > 0.04;
        const b2On = b2Int > 0.04;
        dynamicRefs.bulbGlow1.color.setHex(b1On ? 0xffffff : 0x334155);
        dynamicRefs.bulbGlow1.emissiveIntensity = b1On ? Math.max(2.0, b1Int * 2.6) : 0;
        dynamicRefs.bulbGlow2.color.setHex(b2On ? 0xffffff : 0x334155);
        dynamicRefs.bulbGlow2.emissiveIntensity = b2On ? Math.max(2.0, b2Int * 2.6) : 0;
        if (dynamicRefs.bulbGlass1) {
          dynamicRefs.bulbGlass1.color.setHex(b1On ? 0xfef08a : 0xcbd5e1);
          dynamicRefs.bulbGlass1.emissiveIntensity = b1On ? Math.min(2.6, 1.3 + b1Int * 0.85) : 0;
          dynamicRefs.bulbGlass1.opacity = b1On ? Math.min(0.92, 0.72 + b1Int * 0.14) : 0.34;
        }
        if (dynamicRefs.bulbGlass2) {
          dynamicRefs.bulbGlass2.color.setHex(b2On ? 0xfef08a : 0xcbd5e1);
          dynamicRefs.bulbGlass2.emissiveIntensity = b2On ? Math.min(2.6, 1.3 + b2Int * 0.85) : 0;
          dynamicRefs.bulbGlass2.opacity = b2On ? Math.min(0.92, 0.72 + b2Int * 0.14) : 0.34;
        }
        if (dynamicRefs.bulbHalo1 && dynamicRefs.bulbHaloMat1) {
          dynamicRefs.bulbHalo1.visible = b1On;
          const s1 = 2.0 + Math.min(1.1, b1Int * 0.55);
          dynamicRefs.bulbHalo1.scale.set(s1, s1, 1);
          dynamicRefs.bulbHaloMat1.opacity = b1On ? Math.min(0.95, 0.62 + b1Int * 0.22) : 0;
        }
        if (dynamicRefs.bulbHalo2 && dynamicRefs.bulbHaloMat2) {
          dynamicRefs.bulbHalo2.visible = b2On;
          const s2 = 2.0 + Math.min(1.1, b2Int * 0.55);
          dynamicRefs.bulbHalo2.scale.set(s2, s2, 1);
          dynamicRefs.bulbHaloMat2.opacity = b2On ? Math.min(0.95, 0.62 + b2Int * 0.22) : 0;
        }
        if (dynamicRefs.bulbPool1 && dynamicRefs.bulbPoolMat1) {
          dynamicRefs.bulbPool1.visible = b1On;
          dynamicRefs.bulbPoolMat1.opacity = b1On ? Math.min(0.88, 0.45 + b1Int * 0.28) : 0;
        }
        if (dynamicRefs.bulbPool2 && dynamicRefs.bulbPoolMat2) {
          dynamicRefs.bulbPool2.visible = b2On;
          dynamicRefs.bulbPoolMat2.opacity = b2On ? Math.min(0.88, 0.45 + b2Int * 0.28) : 0;
        }
        if (dynamicRefs.bulbRingMat1) dynamicRefs.bulbRingMat1.color.setHex(b1On ? 0xfacc15 : 0x475569);
        if (dynamicRefs.bulbRingMat2) dynamicRefs.bulbRingMat2.color.setHex(b2On ? 0xfacc15 : 0x475569);
        if (dynamicRefs.bulbLight1) dynamicRefs.bulbLight1.intensity = b1On ? Math.max(2.2, b1Int * 3.8) : 0;
        if (dynamicRefs.bulbLight2) dynamicRefs.bulbLight2.intensity = b2On ? Math.max(2.2, b2Int * 3.8) : 0;
        if (dynamicRefs.shortLabel) dynamicRefs.shortLabel.visible = st.circuitMode === 'short';
      }

      if (mode === 'power_safety_lab' && dynamicRefs.fuseWire) {
        dynamicRefs.fuseWire.visible = !st.fuseBlown;
        const totalP =
          (st.mainsAppliances.heater ? 1600 : 0) +
          (st.mainsAppliances.iron ? 1000 : 0) +
          (st.mainsAppliances.washer ? 500 : 0) +
          (st.mainsAppliances.lamp ? 100 : 0) +
          (st.mainsAppliances.fan ? 200 : 0);
        const glow = !st.fuseBlown && totalP > 0 ? THREE.MathUtils.clamp(totalP / 1200, 0.35, 1.8) : 0;
        const glowOn = glow > 0.04;
        if (dynamicRefs.bulbGlow1) {
          dynamicRefs.bulbGlow1.color.setHex(glowOn ? 0xfef08a : 0x475569);
          dynamicRefs.bulbGlow1.emissiveIntensity = glowOn ? Math.max(1.8, glow * 2.2) : 0;
        }
        if (dynamicRefs.bulbLight1) dynamicRefs.bulbLight1.intensity = glowOn ? Math.max(1.8, glow * 2.8) : 0;
      }

      if (mode === 'electromagnetism_oersted' && dynamicRefs.compassNeedle && dynamicRefs.fieldLinesGrp) {
        const target = st.emCurrentA > 0 ? (st.emReversed ? -1.45 : 1.45) : 0;
        dynamicRefs.compassNeedle.rotation.y = THREE.MathUtils.damp(dynamicRefs.compassNeedle.rotation.y, target, 7, dt);
        dynamicRefs.fieldLinesGrp.visible = st.emCurrentA > 0;
        dynamicRefs.fieldLinesGrp.scale.setScalar(0.7 + (st.emCurrentA * st.emTurns) / 600);
      }

      if (mode === 'electromagnetic_induction' && dynamicRefs.rotorCoil) {
        if (dynamicRefs.slipRingsGrp) dynamicRefs.slipRingsGrp.visible = st.genType === 'ac';
        if (dynamicRefs.commutatorGrp) dynamicRefs.commutatorGrp.visible = st.genType === 'dc';
        const spd = st.isRunning ? (st.genSpeedRpm / 60) * 1.8 : 0;
        dynamicRefs.rotorCoil.rotation.z += dt * spd;
        if (dynamicRefs.oscCanvas) {
          const { ctx, texture } = dynamicRefs.oscCanvas;
          ctx.fillStyle = '#0f0b05';
          ctx.fillRect(0, 0, 400, 220);
          ctx.strokeStyle = 'rgba(250,204,21,0.24)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 110);
          ctx.lineTo(400, 110);
          ctx.stroke();

          ctx.strokeStyle = st.genType === 'ac' ? '#facc15' : '#34d399';
          ctx.lineWidth = 4;
          ctx.beginPath();
          for (let x = 0; x <= 400; x += 6) {
            const ph = (x / 65) * Math.PI + elapsed * spd * 1.6;
            const s = Math.sin(ph);
            const yVal = st.genType === 'ac' ? s : Math.abs(s);
            const py = 110 - yVal * 68;
            if (x === 0) ctx.moveTo(x, py);
            else ctx.lineTo(x, py);
          }
          ctx.stroke();
          ctx.fillStyle = '#e2e8f0';
          ctx.font = 'bold 19px monospace';
          ctx.fillText(
            `${st.genType === 'ac' ? 'AC' : 'DC'} εmax=${genRes.generatorPeakEmfV.toFixed(1)}V · ${genRes.freqHz.toFixed(1)}Hz`,
            18,
            30
          );
          texture.needsUpdate = true;
        }
      }

      if (mode === 'transformer_lab' && dynamicRefs.fluxRing && dynamicRefs.bulbGlow1) {
        const active = st.trSourceType === 'ac' && st.isRunning && trRes.v2 > 0;
        dynamicRefs.fluxRing.visible = active;
        if (active) {
          (dynamicRefs.fluxRing.material as THREE.MeshBasicMaterial).opacity = 0.25 + Math.abs(Math.sin(elapsed * 6.5)) * 0.5;
          const sc = 0.95 + Math.sin(elapsed * 6.5) * 0.08;
          dynamicRefs.fluxRing.scale.set(sc, sc, 1);
          dynamicRefs.bulbGlow1.color.setHex(0xfef08a);
          dynamicRefs.bulbGlow1.emissiveIntensity = THREE.MathUtils.clamp(trRes.v2 / 140, 1.4, 3.0);
        } else {
          dynamicRefs.bulbGlow1.color.setHex(0x475569);
          dynamicRefs.bulbGlow1.emissiveIntensity = 0;
        }
      }

      if (mode === 'energy_sources_lab') {
        if (dynamicRefs.solarMat) {
          dynamicRefs.solarMat.emissiveIntensity =
            (st.sunIntensity / 100) * (0.75 + Math.sin(elapsed * 3) * 0.15);
        }
        if (dynamicRefs.turbineBlades) {
          const spin = st.windSpeedMs >= 5.4 ? st.windSpeedMs * 0.52 : st.windSpeedMs * 0.1;
          dynamicRefs.turbineBlades.rotation.z -= dt * spin;
        }
        if (dynamicRefs.hydroWheel) {
          dynamicRefs.hydroWheel.rotation.z -= dt * (st.waterHeadM / 30);
        }
        const ePower =
          st.energySource === 'solar'
            ? (st.sunIntensity / 100) * 1.4
            : st.energySource === 'wind'
              ? st.windSpeedMs >= 5.4
                ? THREE.MathUtils.clamp(st.windSpeedMs / 8, 0.5, 1.8)
                : 0.1
              : THREE.MathUtils.clamp((st.waterHeadM / 100) * 1.7, 0.2, 1.8);
        const eOn = st.isRunning && ePower > 0.05;
        if (dynamicRefs.bulbGlow1) {
          dynamicRefs.bulbGlow1.color.setHex(eOn ? 0xfef08a : 0x475569);
          dynamicRefs.bulbGlow1.emissiveIntensity = eOn ? Math.max(1.6, ePower * 2.1) : 0;
        }
        if (dynamicRefs.bulbLight1) dynamicRefs.bulbLight1.intensity = eOn ? Math.max(1.8, ePower * 2.6) : 0;
      }

      if (mode === 'atmosphere_waves_lab' && dynamicRefs.probeMesh && dynamicRefs.waveArc) {
        const py = 0.45 + Math.min(2.7, (st.altitudeKm / 500) * 2.7);
        dynamicRefs.probeMesh.position.y = THREE.MathUtils.damp(dynamicRefs.probeMesh.position.y, py, 6, dt);
        const hApex = st.waveType === 'ground' ? 0.68 : st.waveType === 'sky' ? 2.65 : 3.8;
        _p0.set(-2.6, 0.45, 0);
        _p1.set(0, hApex, 0);
        _p2.set(2.6, 0.45, 0);
        dynamicRefs.waveArc.geometry.setFromPoints([_p0, _p1, _p2]);
        if (dynamicRefs.wavePulseMesh) {
          dynamicRefs.wavePulseMesh.visible = st.isRunning;
          if (st.isRunning) {
            const ph = (elapsed * 0.72) % 1;
            if (ph < 0.5) {
              dynamicRefs.wavePulseMesh.position.lerpVectors(_p0, _p1, ph * 2);
            } else {
              dynamicRefs.wavePulseMesh.position.lerpVectors(_p1, _p2, (ph - 0.5) * 2);
            }
          }
        }
      }

      // Grade 6 Ch 2: Eddy Currents (Solid plate damps fast, Slotted plate swings freely)
      if (mode === 'g6_eddy_currents' && dynamicRefs.eddyPendulum) {
        if (dynamicRefs.eddyPlateSolid) dynamicRefs.eddyPlateSolid.visible = st.eddyPlateType === 'solid';
        if (dynamicRefs.eddyPlateSlotted) dynamicRefs.eddyPlateSlotted.visible = st.eddyPlateType === 'slotted';
        let swing = 0;
        if (st.isRunning) {
          if (st.eddyPlateType === 'solid') {
            const cycle = elapsed % 4.0;
            const env = Math.exp(-cycle * (1.45 * st.magnetStrength));
            swing = Math.sin(cycle * 4.2) * 0.56 * env;
          } else {
            swing = Math.sin(elapsed * 2.6) * 0.55;
          }
        }
        dynamicRefs.eddyPendulum.rotation.z = THREE.MathUtils.damp(dynamicRefs.eddyPendulum.rotation.z, swing, 10, dt);
        if (dynamicRefs.eddyGlowRings) {
          const eddyActive = st.isRunning && st.eddyPlateType === 'solid';
          const pulse = eddyActive ? 0.35 + Math.abs(Math.cos(elapsed * 4.2)) * 0.6 : 0;
          dynamicRefs.eddyGlowRings.forEach((ring) => {
            ring.visible = eddyActive;
            (ring.material as THREE.MeshBasicMaterial).opacity = pulse;
          });
        }
      }

      // Grade 6 Ch 2: Self Induction Neon Lamp Flash
      if (mode === 'g6_self_induction' && dynamicRefs.neonGlowMat) {
        const spike = dynamicRefs.selfIndSpike ?? 0;
        const glow = spike > 0.08 ? spike * 2.8 : 0.05;
        dynamicRefs.neonGlowMat.emissiveIntensity = glow;
        if (dynamicRefs.bulbLight1) dynamicRefs.bulbLight1.intensity = spike > 0.08 ? spike * 2.4 : 0;
      }

      // Grade 6 Ch 3: AC Inductor Reactance & Sliding Core
      if (mode === 'g6_ac_inductor_lab' && dynamicRefs.acCoreObj) {
        const targetX = st.inductorCoreIn ? 0.15 : -2.65;
        dynamicRefs.acCoreObj.position.x = THREE.MathUtils.damp(dynamicRefs.acCoreObj.position.x, targetX, 7, dt);
      }

      // Grade 6 Ch 4: Hertz Electromagnetic Waves
      if (mode === 'g6_hertz_waves_lab') {
        const radAngle = THREE.MathUtils.degToRad(st.opticsAngleDeg);
        const coupling = st.isRunning ? Math.pow(Math.cos(radAngle), 2) : 0;
        if (dynamicRefs.hertzTxSpark) {
          dynamicRefs.hertzTxSpark.visible = st.isRunning;
          const flick = 0.8 + Math.abs(Math.sin(elapsed * 22)) * 0.5;
          dynamicRefs.hertzTxSpark.scale.setScalar(flick);
        }
        if (dynamicRefs.hertzWaveRings) {
          dynamicRefs.hertzWaveRings.forEach((ring, idx) => {
            ring.visible = st.isRunning;
            const prog = (elapsed * 0.85 + idx / 4) % 1;
            ring.position.x = -1.55 + prog * 3.95;
            ring.scale.setScalar(0.55 + prog * 0.65);
            (ring.material as THREE.MeshBasicMaterial).opacity = Math.sin(prog * Math.PI) * 0.85;
          });
        }
        if (dynamicRefs.hertzRxRing) {
          dynamicRefs.hertzRxRing.rotation.y = THREE.MathUtils.damp(dynamicRefs.hertzRxRing.rotation.y, radAngle, 8, dt);
        }
        if (dynamicRefs.hertzRxSpark) {
          dynamicRefs.hertzRxSpark.visible = coupling > 0.08;
          dynamicRefs.hertzRxSpark.scale.setScalar(0.35 + coupling * 0.95);
          (dynamicRefs.hertzRxSpark.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp(coupling, 0.1, 1);
        }
      }

      // Grade 6 Ch 5: Wave Optics (Young's Double Slit, Diffraction, Malus Polarization, Brewster)
      if (mode === 'g6_optics_lab') {
        const beamHex = wavelengthToCss(st.opticsWavelengthNm);
        if (dynamicRefs.laserBeam) {
          const bMat = dynamicRefs.laserBeam.material as THREE.MeshBasicMaterial;
          bMat.color.set(beamHex);
          const isPolar = expId === 'g6_polarization' || expId === 'g6_wave_polarization' || expId === 'g6_polarizer_intensity';
          const cos2 = Math.pow(Math.cos(THREE.MathUtils.degToRad(st.opticsAngleDeg)), 2);
          bMat.opacity = st.isRunning ? (isPolar ? 0.22 + cos2 * 0.68 : 0.78) : 0.05;
        }
        if (dynamicRefs.opticsAnalyzerGrp) {
          dynamicRefs.opticsAnalyzerGrp.rotation.x = THREE.MathUtils.damp(
            dynamicRefs.opticsAnalyzerGrp.rotation.x,
            THREE.MathUtils.degToRad(st.opticsAngleDeg),
            8,
            dt
          );
        }
        if (dynamicRefs.opticsSlitGap) {
          const w0 = dynamicRefs.opticsSlitGap.children[0];
          const w1 = dynamicRefs.opticsSlitGap.children[1];
          const mid = dynamicRefs.opticsSlitGap.children[2];
          if (w0 && w1) {
            const halfGap = 0.28 + st.opticsSlitMm * 0.26;
            w0.position.z = -halfGap;
            w1.position.z = halfGap;
          }
          if (mid) mid.visible = expId !== 'g6_diffraction';
        }
        if (dynamicRefs.opticsCanvas) {
          const { ctx, texture } = dynamicRefs.opticsCanvas;
          ctx.fillStyle = '#050b16';
          ctx.fillRect(0, 0, 400, 240);
          const isPolar = expId === 'g6_polarization' || expId === 'g6_wave_polarization' || expId === 'g6_polarizer_intensity';
          const isBrewster = expId === 'g6_brewster';
          if (isPolar) {
            const cos2 = Math.pow(Math.cos(THREE.MathUtils.degToRad(st.opticsAngleDeg)), 2);
            ctx.fillStyle = beamHex;
            ctx.globalAlpha = st.isRunning ? Math.max(0.06, cos2) : 0.05;
            ctx.beginPath();
            ctx.arc(200, 115, 62, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#e2e8f0';
            ctx.font = 'bold 20px monospace';
            ctx.fillText(`MALUS LAW: I = I₀ cos²(${st.opticsAngleDeg}°)`, 22, 32);
            ctx.fillStyle = '#38bdf8';
            ctx.fillText(`TRANSMITTED = ${Math.round(cos2 * 100)}%`, 22, 215);
          } else if (isBrewster) {
            const brewster = 56.3;
            const diff = Math.abs(st.opticsAngleDeg - brewster);
            const polPct = Math.max(15, Math.round(100 - diff * 1.9));
            ctx.strokeStyle = diff < 4 ? '#34d399' : beamHex;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(40, 195);
            ctx.lineTo(200, 120);
            ctx.lineTo(360, 45);
            ctx.stroke();
            ctx.fillStyle = '#e2e8f0';
            ctx.font = 'bold 19px monospace';
            ctx.fillText(`θ_p = arctan(n) ≈ 56.3°`, 24, 32);
            ctx.fillStyle = diff < 4 ? '#34d399' : '#fbbf24';
            ctx.fillText(`θ=${st.opticsAngleDeg}° · POLARIZATION ${polPct}%`, 24, 220);
          } else if (expId === 'g6_diffraction') {
            for (let x = 20; x < 380; x += 2) {
              const u = ((x - 200) / 35) * st.opticsSlitMm * (550 / st.opticsWavelengthNm);
              const sinc = Math.abs(u) < 0.05 ? 1 : Math.sin(u * Math.PI) / (u * Math.PI);
              const inten = st.isRunning ? sinc * sinc : 0.04;
              ctx.fillStyle = beamHex;
              ctx.globalAlpha = inten;
              ctx.fillRect(x, 54, 2, 132);
            }
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#e2e8f0';
            ctx.font = 'bold 18px monospace';
            ctx.fillText(`DIFFRACTION a=${st.opticsSlitMm.toFixed(1)}mm · λ=${st.opticsWavelengthNm}nm`, 16, 30);
          } else {
            const k = (st.opticsSlitMm / 0.25) * (580 / st.opticsWavelengthNm);
            for (let x = 20; x < 380; x += 2) {
              const dx = (x - 200) / 18;
              const env = Math.exp(-(dx * dx) / 36);
              const fr = Math.pow(Math.cos(dx * k * 1.4), 2);
              ctx.fillStyle = beamHex;
              ctx.globalAlpha = st.isRunning ? fr * env : 0.04;
              ctx.fillRect(x, 54, 2, 132);
            }
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#e2e8f0';
            ctx.font = 'bold 18px monospace';
            ctx.fillText(`YOUNG FRINGES d=${st.opticsSlitMm.toFixed(1)}mm · λ=${st.opticsWavelengthNm}nm`, 16, 30);
          }
          texture.needsUpdate = true;
        }
      }

      // Grade 6 Ch 6: Modern Physics (Photoelectric Effect & Heisenberg)
      if (mode === 'g6_modern_physics_lab') {
        const beamHex = wavelengthToCss(st.opticsWavelengthNm);
        if (expId === 'g6_heisenberg') {
          if (dynamicRefs.opticsSlitGap) {
            const s1 = dynamicRefs.opticsSlitGap.children[0];
            const s2 = dynamicRefs.opticsSlitGap.children[1];
            const half = 0.2 + st.opticsSlitMm * 0.22;
            if (s1 && s2) {
              s1.position.z = -half;
              s2.position.z = half;
            }
          }
          const spread = THREE.MathUtils.clamp(0.45 / Math.max(0.15, st.opticsSlitMm), 0.35, 2.2);
          if (dynamicRefs.laserBeam) {
            dynamicRefs.laserBeam.scale.set(1, spread, spread);
            (dynamicRefs.laserBeam.material as THREE.MeshBasicMaterial).color.set(beamHex);
          }
          if (dynamicRefs.opticsCanvas) {
            const { ctx, texture } = dynamicRefs.opticsCanvas;
            ctx.fillStyle = '#050b16';
            ctx.fillRect(0, 0, 400, 240);
            const sigma = 22 / Math.max(0.15, st.opticsSlitMm);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 4;
            ctx.beginPath();
            for (let x = 20; x <= 380; x += 4) {
              const d = (x - 200) / sigma;
              const y = 195 - Math.exp(-(d * d) * 0.5) * 135;
              if (x === 20) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.fillStyle = '#e2e8f0';
            ctx.font = 'bold 18px monospace';
            ctx.fillText(`Δx = ${st.opticsSlitMm.toFixed(2)} mm  ⇒  Δp ∝ ${(1 / Math.max(0.15, st.opticsSlitMm)).toFixed(2)}`, 22, 32);
            texture.needsUpdate = true;
          }
        } else {
          if (dynamicRefs.laserBeam) {
            const rayMat = dynamicRefs.laserBeam.material as THREE.MeshBasicMaterial;
            rayMat.color.set(beamHex);
            rayMat.opacity = st.isRunning ? 0.2 + (st.sunIntensity / 100) * 0.55 : 0.05;
          }
          if (dynamicRefs.photoElectrons) {
            const emitted = st.isRunning && ePhEv > workFuncEv;
            const reachRatio = emitted ? THREE.MathUtils.clamp(kMaxEv / Math.max(0.2, st.stoppingVoltage + kMaxEv), 0.12, 1.0) : 0;
            const canCross = emitted && st.stoppingVoltage < kMaxEv;
            dynamicRefs.photoElectrons.forEach((pe, idx) => {
              pe.visible = emitted;
              if (emitted) {
                const spd = THREE.MathUtils.clamp(0.45 + kMaxEv * 0.35, 0.3, 1.8);
                const ph = (elapsed * spd + idx / 8) % 1;
                const prog = canCross ? ph : Math.sin(ph * Math.PI) * reachRatio * 0.85;
                pe.position.x = -0.75 + prog * 1.52;
                pe.position.y = 1.15 + Math.sin(elapsed * 3 + idx) * 0.14;
              }
            });
          }
        }
      }

      // Grade 6 Ch 7: Electronics (PN Diode & NPN Transistor)
      if (mode === 'g6_electronics_lab') {
        if (expId === 'g6_transistor') {
          if (dynamicRefs.transistorLoadGlow) {
            dynamicRefs.transistorLoadGlow.emissiveIntensity = st.isRunning
              ? THREE.MathUtils.clamp(st.transistorIbUa / 45, 0.08, 2.2)
              : 0;
          }
        } else {
          if (dynamicRefs.diodeDepletion) {
            const targetScaleX = st.diodeBias === 'forward' ? 0.42 : 2.35;
            dynamicRefs.diodeDepletion.scale.x = THREE.MathUtils.damp(dynamicRefs.diodeDepletion.scale.x, targetScaleX, 8, dt);
          }
          if (dynamicRefs.diodeGlowMat) {
            dynamicRefs.diodeGlowMat.emissiveIntensity = st.isRunning && st.diodeBias === 'forward' ? 1.45 : 0.05;
          }
        }
      }

      // Grade 6 Ch 8: Atomic Spectra & Laser Population Inversion
      if (mode === 'g6_spectra_laser_lab') {
        if (dynamicRefs.laserBeam) {
          const isLaser = expId === 'g6_laser_principle';
          const bMat = dynamicRefs.laserBeam.material as THREE.MeshBasicMaterial;
          if (isLaser) {
            const aboveThreshold = st.laserPumpPct >= 55;
            bMat.color.setHex(0xf43f5e);
            bMat.opacity = st.isRunning && aboveThreshold ? 0.35 + (st.laserPumpPct / 100) * 0.65 : 0.08;
            const s = aboveThreshold ? 0.75 + Math.sin(elapsed * 6) * 0.08 : 0.35;
            dynamicRefs.laserBeam.scale.set(s, 1, s);
          } else {
            bMat.color.setHex(0xa855f7);
            bMat.opacity = st.isRunning ? 0.45 + (st.laserPumpPct / 100) * 0.45 : 0.08;
          }
        }
        if (dynamicRefs.spectraCanvas) {
          const { ctx, texture } = dynamicRefs.spectraCanvas;
          ctx.fillStyle = '#050b16';
          ctx.fillRect(0, 0, 400, 220);
          if (expId === 'g6_laser_principle') {
            const invRatio = THREE.MathUtils.clamp(st.laserPumpPct / 100, 0, 1);
            ctx.fillStyle = '#94a3b8';
            ctx.font = 'bold 17px monospace';
            ctx.fillText('E₁ (Ground)', 24, 178);
            ctx.fillText('E₂ (Metastable)', 24, 72);
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(195, 162, Math.max(12, (1 - invRatio) * 165), 20);
            ctx.fillStyle = invRatio >= 0.55 ? '#f43f5e' : '#fbbf24';
            ctx.fillRect(195, 56, Math.max(12, invRatio * 165), 20);
            ctx.fillStyle = invRatio >= 0.55 ? '#34d399' : '#f87171';
            ctx.font = 'bold 19px monospace';
            ctx.fillText(invRatio >= 0.55 ? `LASING ON (PUMP ${st.laserPumpPct}%)` : `BELOW THRESHOLD (${st.laserPumpPct}%)`, 24, 30);
          } else {
            const balmerLines = [
              { nm: '656 nm Hα', x: 330, color: '#ef4444' },
              { nm: '486 nm Hβ', x: 225, color: '#06b6d4' },
              { nm: '434 nm Hγ', x: 145, color: '#3b82f6' },
              { nm: '410 nm Hδ', x: 85, color: '#8b5cf6' },
            ];
            balmerLines.forEach((ln) => {
              ctx.fillStyle = ln.color;
              ctx.globalAlpha = st.isRunning ? Math.max(0.2, st.laserPumpPct / 100) : 0.08;
              ctx.fillRect(ln.x, 48, 8, 125);
              ctx.globalAlpha = 1;
              ctx.font = 'bold 12px monospace';
              ctx.fillText(ln.nm, ln.x - 24, 195);
            });
            ctx.fillStyle = '#e2e8f0';
            ctx.font = 'bold 18px monospace';
            ctx.fillText('HYDROGEN BALMER LINE SPECTRUM', 24, 28);
          }
          texture.needsUpdate = true;
        }
      }

      // Grade 6 Ch 9: Nuclear Decay & Radiation Shielding
      if (mode === 'g6_nuclear_lab') {
        if (dynamicRefs.radiationShieldObj) {
          const sh = dynamicRefs.radiationShieldObj;
          const sMat = sh.material as THREE.MeshStandardMaterial;
          if (st.radiationShield === 'none') {
            sh.visible = false;
          } else {
            sh.visible = true;
            if (st.radiationShield === 'paper') {
              sh.scale.x = 0.25;
              sMat.color.setHex(0xf8fafc);
              sMat.metalness = 0.05;
            } else if (st.radiationShield === 'aluminum') {
              sh.scale.x = 0.65;
              sMat.color.setHex(0xcbd5e1);
              sMat.metalness = 0.88;
            } else {
              sh.scale.x = 1.65;
              sMat.color.setHex(0x334155);
              sMat.metalness = 0.72;
            }
          }
        }
        if (dynamicRefs.nuclearParticles) {
          dynamicRefs.nuclearParticles.forEach((np) => {
            if (!st.isRunning) {
              np.mesh.visible = false;
              return;
            }
            const prog = (elapsed * 0.72 + np.phase) % 1;
            const maxReach =
              np.kind === 'alpha' && st.radiationShield !== 'none'
                ? 0.45
                : np.kind === 'beta' && (st.radiationShield === 'aluminum' || st.radiationShield === 'lead')
                  ? 0.46
                  : np.kind === 'gamma' && st.radiationShield === 'lead'
                    ? 0.56
                    : 1.0;
            np.mesh.visible = prog <= maxReach;
            if (np.mesh.visible) {
              np.mesh.position.x = -2.2 + prog * 3.85;
            }
          });
        }
      }

      // Animate all user-spawned dynamic instruments (turbines, motors, pendulums, pulses, compasses)
      if (st.isRunning) {
        extraRoots.forEach((r, idx) => {
          const spin = r.userData.spinTarget as THREE.Object3D | undefined;
          if (spin) spin.rotation.z -= dt * 4.4;
          const swing = r.userData.swingTarget as THREE.Object3D | undefined;
          if (swing) swing.rotation.z = Math.sin(elapsed * 3.1 + idx) * 0.48;
          const pulse = r.userData.pulseTarget as THREE.Mesh | undefined;
          if (pulse) {
            const sc = 0.9 + Math.abs(Math.sin(elapsed * 5.2 + idx)) * 0.28;
            pulse.scale.setScalar(sc);
          }
          const needle = r.userData.needleTarget as THREE.Object3D | undefined;
          if (needle) {
            needle.rotation.y = Math.sin(elapsed * 1.8 + idx) * 0.14;
          }
        });
      }
      extraWirePulses.forEach((wp) => {
        wp.mesh.visible = st.isRunning;
        if (st.isRunning) {
          const t = (elapsed * 0.48 + wp.phase) % 1;
          wp.curve.getPointAt(t, _v);
          wp.mesh.position.copy(_v);
        }
      });

      // Sync 3D-projected in-instrument controls with zero React per-frame overhead
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      if (cw > 0 && ch > 0) {
        anchoredControlsRef.current.forEach((spec) => {
          const el = ctrlElRefs.current[spec.id];
          if (!el) return;
          if (activeCtrlIdRef.current !== spec.id) {
            el.style.display = 'none';
            return;
          }
          if (spec.targetObj) {
            spec.targetObj.getWorldPosition(_worldTmp);
            _projVec.copy(_worldTmp).add(spec.anchor);
          } else {
            _projVec.copy(spec.anchor);
          }
          _projVec.project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            el.style.display = 'none';
            return;
          }
          const px = (_projVec.x * 0.5 + 0.5) * cw;
          const py = (-_projVec.y * 0.5 + 0.5) * ch;
          if (px < -40 || px > cw + 40 || py < -30 || py > ch + 30) {
            el.style.display = 'none';
            return;
          }
          el.style.display = 'flex';
          el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`;

          const lbl = spec.getValueLabel(st);
          const valEl = ctrlValRefs.current[spec.id];
          if (valEl && valEl.textContent !== lbl) {
            valEl.textContent = lbl;
          }
          const btnEl = ctrlBtnRefs.current[spec.id];
          if (btnEl) {
            if (btnEl.textContent !== lbl) btnEl.textContent = lbl;
            const active = spec.isActive ? spec.isActive(st) : true;
            btnEl.dataset.active = active ? '1' : '0';
          }
        });
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      disposeGroup(appGroup);
      disposeGroupMeshes(extraGroup);
      disposeGroupMeshes(extraWireGroup);
      disposeGroupMeshes(extraRailGroup);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#061020] p-6 text-center text-sky-100">
        <div className="rounded-3xl border border-sky-500/35 bg-[#09162b] p-6 shadow-2xl">
          <p className="text-lg font-extrabold text-sky-50">تعذّر تشغيل الرسوميات ثلاثية الأبعاد</p>
          <p className="mt-2 text-sm text-sky-300/80">يمكنك التبديل إلى زر «المخطط» في أعلى المختبر لمتابعة التجربة التفاعلية.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div
        ref={mountRef}
        className={`h-full w-full touch-none ${isSmartBoard ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
        aria-label="طاولة المختبر ثلاثية الأبعاد"
      />
      {/* Projected In-Instrument +/- & Toggle Controls anchored directly inside each 3D apparatus */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {anchoredSpecs.map((spec) => (
          <div
            key={spec.id}
            ref={(el) => {
              ctrlElRefs.current[spec.id] = el;
            }}
            dir="rtl"
            style={{ display: 'none', left: 0, top: 0 }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className={`pointer-events-auto absolute items-center gap-0.5 rounded-lg border px-1.5 py-0.5 shadow-lg select-none ${
              isLight
                ? 'border-slate-300 bg-white/95 text-slate-900'
                : 'border-sky-400/60 bg-[#061020]/95 text-sky-100'
            }`}
          >
            {spec.kind === 'stepper' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (spec.onDec) applyDirectPatch(spec.onDec(simStateRef.current));
                  }}
                  className={`flex h-5 w-5 items-center justify-center rounded text-xs font-black active:scale-95 ${
                    isLight
                      ? 'bg-blue-50 text-blue-700 hover:bg-[#2563eb] hover:text-white'
                      : 'bg-[#10254a] text-sky-200 hover:bg-[#2563eb] hover:text-white'
                  }`}
                  title={`إنقاص ${spec.title}`}
                >
                  −
                </button>
                <span
                  ref={(el) => {
                    ctrlValRefs.current[spec.id] = el;
                  }}
                  className="min-w-[38px] px-1 text-center font-mono-num text-[10px] font-extrabold whitespace-nowrap"
                >
                  {spec.getValueLabel(simState)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (spec.onInc) applyDirectPatch(spec.onInc(simStateRef.current));
                  }}
                  className={`flex h-5 w-5 items-center justify-center rounded text-xs font-black active:scale-95 ${
                    isLight
                      ? 'bg-blue-50 text-blue-700 hover:bg-[#2563eb] hover:text-white'
                      : 'bg-[#10254a] text-sky-200 hover:bg-[#2563eb] hover:text-white'
                  }`}
                  title={`زيادة ${spec.title}`}
                >
                  +
                </button>
              </>
            ) : (
              <button
                ref={(el) => {
                  ctrlBtnRefs.current[spec.id] = el;
                }}
                type="button"
                data-active={spec.isActive ? (spec.isActive(simState) ? '1' : '0') : '1'}
                onClick={() => {
                  if (spec.onToggle) applyDirectPatch(spec.onToggle(simStateRef.current));
                }}
                className="rounded px-2 py-0.5 text-[10px] font-extrabold whitespace-nowrap transition data-[active=1]:bg-[#2563eb] data-[active=1]:text-white data-[active=0]:bg-slate-200 data-[active=0]:text-slate-700 hover:brightness-110"
                title={spec.title}
              >
                {spec.getValueLabel(simState)}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveCtrlId(null);
                activeCtrlIdRef.current = null;
              }}
              className="mr-0.5 rounded px-1 text-[11px] font-bold text-slate-400 hover:text-red-500"
              title="إغلاق"
              aria-label="إغلاق"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
