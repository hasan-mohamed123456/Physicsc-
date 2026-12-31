import React, { useEffect, useMemo, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  createCapacitorLabelTexture,
  createContactShadowTexture,
  createDigitalScreenCanvas,
  createGlowHaloTexture,
  createLabelPlateTexture,
  drawDigitalScreen,
} from '../labTextures';
import { INSTRUMENT_MAP, InstrumentKind, WireTerminal } from './workbenchCatalog';
import {
  createBeakerGeometry,
  createBellJarGeometry,
  createBeveledChassisGeometry,
  createCompassRoseTexture,
  createDrapedClothGeometry,
  createFilamentCoilGeometry,
  createKnobGeometry,
  createPearBulbGeometry,
  createPetriDishGeometry,
  createResistorBodyGeometry,
  createSolarCellTexture,
  createTurnedHandleGeometry,
  createUShapeMagnetGeometry,
} from '../realisticModels';

export interface InstrumentLiveState {
  displayValue?: string;
  displaySub?: string;
  displayAccent?: string;
  bulbGlow?: number;
  circuitClosed?: boolean;
  compassAngleRad?: number;
  fieldActive?: boolean;
  leafAngleDeg?: number;
  motorSpeed?: number;
  heatGlow?: number;
  ironAngleRad?: number;
  buzzerActive?: boolean;
  lightFactor?: number;
}

interface InstrumentModelProps {
  kind: InstrumentKind;
  value: number;
  selected: boolean;
  wireHighlight?: boolean;
  showTerminals?: boolean;
  activeTerminal?: WireTerminal;
  running: boolean;
  liveState?: InstrumentLiveState;
  onClick: () => void;
  onAdjustValue?: (nextValue: number) => void;
  onStartDrag?: (point: THREE.Vector3, pointerId: number, clientX?: number, clientY?: number) => void;
}

const IN_MODEL_TOGGLE_KINDS = new Set<InstrumentKind>([
  'knife_switch',
  'switch_3way',
  'push_button',
  'relay_switch',
  'circuit_breaker',
  'pn_diode',
  'laser_pointer',
]);

function getControlAnchor(kind: InstrumentKind): [number, number, number] {
  switch (kind) {
    case 'knife_switch':
    case 'switch_3way':
    case 'push_button':
    case 'relay_switch':
    case 'circuit_breaker':
    case 'fuse_holder':
    case 'pn_diode':
    case 'fixed_resistor':
      return [0, 0.24, 0.52];
    case 'bar_magnet':
    case 'horseshoe_magnet':
    case 'iron_filings':
    case 'compass':
      return [0, 0.28, 0.48];
    case 'glass_rod':
    case 'rubber_rod':
    case 'ebonite_rod':
    case 'silk_cloth':
    case 'fur_cloth':
      return [0, 0.26, 0.42];
    case 'van_de_graaff':
    case 'electroscope':
    case 'wind_turbine':
    case 'eddy_pendulum':
      return [0, 0.46, 0.58];
    case 'psu':
    case 'high_voltage_psu':
    case 'car_battery':
    case 'ac_generator':
    case 'signal_generator':
    case 'transformer':
    case 'resistor_box':
    case 'rheostat':
      return [0, 0.36, 0.62];
    default:
      return [0, 0.34, 0.55];
  }
}

const BeveledBox: React.FC<{
  args: [number, number, number];
  bevel?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  color: string;
  roughness?: number;
  metalness?: number;
  clearcoat?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}> = ({
  args,
  bevel = 0.04,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  color,
  roughness = 0.42,
  metalness = 0.35,
  clearcoat,
  castShadow = true,
  receiveShadow = true,
}) => {
  const [w, h, d] = args;
  const geo = useMemo(() => createBeveledChassisGeometry(w, h, d, bevel), [w, h, d, bevel]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh
      geometry={geo}
      position={[position[0], position[1] - h / 2, position[2]]}
      rotation={rotation}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    >
      {clearcoat !== undefined ? (
        <meshPhysicalMaterial color={color} roughness={roughness} metalness={metalness} clearcoat={clearcoat} clearcoatRoughness={0.14} />
      ) : (
        <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
      )}
    </mesh>
  );
};

const RubberFeet: React.FC<{ w: number; d: number }> = ({ w, d }) => {
  const positions: [number, number, number][] = [
    [-w / 2 + 0.16, 0.03, -d / 2 + 0.16],
    [w / 2 - 0.16, 0.03, -d / 2 + 0.16],
    [-w / 2 + 0.16, 0.03, d / 2 - 0.16],
    [w / 2 - 0.16, 0.03, d / 2 - 0.16],
  ];
  return (
    <>
      {positions.map((p, idx) => (
        <mesh key={idx} position={p}>
          <cylinderGeometry args={[0.075, 0.09, 0.06, 12]} />
          <meshStandardMaterial color="#0b0f19" roughness={0.92} />
        </mesh>
      ))}
    </>
  );
};

const BananaJack: React.FC<{ position: [number, number, number]; color: string; pulse?: boolean }> = ({
  position,
  color,
  pulse = false,
}) => (
  <group position={position}>
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.078, 0.09, 0.088, 18]} />
      <meshPhysicalMaterial
        color={color}
        emissive={pulse ? color : '#000000'}
        emissiveIntensity={pulse ? 1.1 : 0}
        roughness={0.26}
        metalness={0.2}
        clearcoat={0.55}
      />
    </mesh>
    <mesh position={[0, 0, 0.046]}>
      <torusGeometry args={[0.055, 0.015, 10, 22]} />
      <meshStandardMaterial color="#e6d3a3" metalness={0.94} roughness={0.18} />
    </mesh>
    <mesh position={[0, 0, 0.048]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.024, 0.024, 0.032, 14]} />
      <meshStandardMaterial color="#facc15" metalness={0.96} roughness={0.14} />
    </mesh>
    {pulse && (
      <mesh position={[0, 0, 0.058]}>
        <ringGeometry args={[0.09, 0.138, 20]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
    )}
  </group>
);

const DigitalScreen: React.FC<{
  title: string;
  valueText: string;
  subtitle?: string;
  accent?: string;
  size: [number, number];
  position: [number, number, number];
}> = ({ title, valueText, subtitle = '', accent = '#facc15', size, position }) => {
  const screen = useMemo(() => createDigitalScreenCanvas(448, 192), []);

  useEffect(() => {
    drawDigitalScreen(screen.ctx, screen.texture, title, valueText, subtitle, accent);
  }, [screen, title, valueText, subtitle, accent]);

  useEffect(() => () => screen.texture.dispose(), [screen]);

  return (
    <group position={position}>
      {/* Outer machined dark-bronze bezel */}
      <mesh position={[0, 0, -0.008]}>
        <boxGeometry args={[size[0] + 0.09, size[1] + 0.09, 0.022]} />
        <meshStandardMaterial color="#1a1409" roughness={0.34} metalness={0.76} />
      </mesh>
      {/* Anti-glare angled top visor hood */}
      <mesh position={[0, size[1] / 2 + 0.042, 0.022]} rotation={[0.24, 0, 0]}>
        <boxGeometry args={[size[0] + 0.095, 0.022, 0.068]} />
        <meshStandardMaterial color="#111827" roughness={0.38} metalness={0.62} />
      </mesh>
      {/* Inner hairline brass trim */}
      <mesh position={[0, 0, -0.001]}>
        <boxGeometry args={[size[0] + 0.032, size[1] + 0.032, 0.01]} />
        <meshStandardMaterial color="#b8923a" roughness={0.26} metalness={0.88} />
      </mesh>
      {/* Recessed OLED screen plane */}
      <mesh position={[0, 0, 0.007]}>
        <planeGeometry args={size} />
        <meshBasicMaterial map={screen.texture} />
      </mesh>
      {/* 4 corner brass hex bezel screws */}
      {[
        [-size[0] / 2 - 0.028, size[1] / 2 + 0.028],
        [size[0] / 2 + 0.028, size[1] / 2 + 0.028],
        [-size[0] / 2 - 0.028, -size[1] / 2 - 0.028],
        [size[0] / 2 + 0.028, -size[1] / 2 - 0.028],
      ].map(([sx, sy], idx) => (
        <mesh key={idx} position={[sx, sy, 0.006]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.013, 0.013, 0.01, 6]} />
          <meshStandardMaterial color="#d4a020" metalness={0.92} roughness={0.2} />
        </mesh>
      ))}
    </group>
  );
};

const BenchChassisTrim: React.FC<{ w: number; topY: number; d: number; accent?: string }> = ({
  w,
  topY,
  d,
  accent = '#94a3b8',
}) => (
  <group>
    {/* Brushed aluminum top carry handle */}
    {[-w * 0.24, w * 0.24].map((hx, idx) => (
      <mesh key={idx} position={[hx, topY + 0.045, -d * 0.1]}>
        <cylinderGeometry args={[0.024, 0.028, 0.09, 10]} />
        <meshStandardMaterial color="#64748b" metalness={0.88} roughness={0.24} />
      </mesh>
    ))}
    <mesh position={[0, topY + 0.088, -d * 0.1]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.026, 0.026, w * 0.54, 14]} />
      <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.2} />
    </mesh>
    {/* Side cooling louver slots */}
    {[-1, 1].map((side) =>
      [-0.14, 0, 0.14].map((vz, idx) => (
        <mesh key={`${side}-${idx}`} position={[side * (w / 2 + 0.003), topY * 0.58, vz]}>
          <boxGeometry args={[0.012, 0.22, 0.042]} />
          <meshStandardMaterial color="#090d16" roughness={0.65} />
        </mesh>
      ))
    )}
    {/* Top front anodized accent trim */}
    <mesh position={[0, topY - 0.012, d * 0.34]}>
      <boxGeometry args={[w * 0.72, 0.022, 0.036]} />
      <meshStandardMaterial color={accent} metalness={0.75} roughness={0.28} />
    </mesh>
  </group>
);

const LabelPlate: React.FC<{
  text: string;
  bg?: string;
  fg?: string;
  size: [number, number];
  position: [number, number, number];
  rotation?: [number, number, number];
}> = ({ text, bg = '#1b1408', fg = '#fef08a', size, position, rotation = [0, 0, 0] }) => {
  const tex = useMemo(() => createLabelPlateTexture(text, bg, fg), [text, bg, fg]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} />
    </mesh>
  );
};

const ContactShadow: React.FC<{ sx: number; sz: number }> = ({ sx, sz }) => {
  const tex = useMemo(() => createContactShadowTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[sx, sz]} />
      <meshBasicMaterial map={tex} transparent opacity={0.55} depthWrite={false} />
    </mesh>
  );
};

const MagneticFieldRings: React.FC<{ active: boolean; scale?: number }> = ({ active, scale = 1 }) => {
  const grpRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!grpRef.current || !active) return;
    const s = scale * (0.94 + Math.sin(state.clock.elapsedTime * 3) * 0.06);
    grpRef.current.scale.set(s, s, s);
  });
  if (!active) return null;
  return (
    <group ref={grpRef} position={[0, 0.28, 0]}>
      {[0.72, 1.05, 1.38].map((r, idx) => (
        <mesh key={idx} rotation={[0, Math.PI / 2, 0]} position={[0, 0.06, 0]}>
          <torusGeometry args={[r, 0.016, 8, 36]} />
          <meshBasicMaterial color={idx % 2 === 0 ? '#38bdf8' : '#ef4444'} transparent opacity={0.34} />
        </mesh>
      ))}
    </group>
  );
};

export const InstrumentModelR3F: React.FC<InstrumentModelProps> = ({
  kind,
  value,
  selected,
  wireHighlight = false,
  showTerminals = false,
  activeTerminal = 'pos',
  running,
  liveState,
  onClick,
  onAdjustValue,
  onStartDrag,
}) => {
  const switchPivotRef = useRef<THREE.Group>(null);
  const knifePivotRef = useRef<THREE.Group>(null);
  const compassRef = useRef<THREE.Group>(null);
  const filingsRef = useRef<THREE.Group>(null);
  const leafLRef = useRef<THREE.Group>(null);
  const leafRRef = useRef<THREE.Group>(null);
  const fluxRef = useRef<THREE.Mesh>(null);
  const rotorRef = useRef<THREE.Group>(null);
  const turbineRef = useRef<THREE.Group>(null);
  const motorShaftRef = useRef<THREE.Group>(null);
  const fanRef = useRef<THREE.Group>(null);
  const buzzerRef = useRef<THREE.Mesh>(null);
  const handCrankRef = useRef<THREE.Group>(null);
  const sparkRef = useRef<THREE.Mesh>(null);
  const eddyPendulumRef = useRef<THREE.Group>(null);
  const hydroWheelRef = useRef<THREE.Group>(null);
  const earthInductorRef = useRef<THREE.Group>(null);
  const dipNeedleRef = useRef<THREE.Group>(null);
  const sparkGapArcRef = useRef<THREE.Mesh>(null);
  const activeAuraRef = useRef<THREE.Mesh>(null);

  const spec = INSTRUMENT_MAP[kind];
  const capTex = useMemo(
    () => (kind === 'capacitor' ? createCapacitorLabelTexture(`${Math.round(value)} µF`) : null),
    [kind, value]
  );
  useEffect(() => () => capTex?.dispose(), [capTex]);

  // Shared realistic procedural geometries memoized per instrument kind
  const pearGeo = useMemo(() => (kind === 'bulb' ? createPearBulbGeometry() : null), [kind]);
  const filamentGeo = useMemo(() => (kind === 'bulb' ? createFilamentCoilGeometry() : null), [kind]);
  const bellJarGeo = useMemo(() => (kind === 'electroscope' ? createBellJarGeometry(0.55, 1.24) : null), [kind]);
  const switchHandleGeo = useMemo(
    () => (kind === 'knife_switch' || kind === 'switch_3way' ? createTurnedHandleGeometry(0.32, 0.088) : null),
    [kind]
  );
  const switchBaseGeo = useMemo(
    () =>
      kind === 'knife_switch'
        ? createBeveledChassisGeometry(1.44, 0.22, 0.8, 0.028)
        : kind === 'switch_3way'
          ? createBeveledChassisGeometry(1.72, 0.26, 0.96, 0.03)
          : null,
    [kind]
  );
  const beakerGeo = useMemo(() => (kind === 'lemon_cell' ? createBeakerGeometry(0.58, 0.52, 1.38) : null), [kind]);
  const uMagnetGeo = useMemo(() => (kind === 'horseshoe_magnet' ? createUShapeMagnetGeometry() : null), [kind]);
  const clothGeo = useMemo(
    () => (kind === 'silk_cloth' || kind === 'fur_cloth' ? createDrapedClothGeometry(1.12, 0.84) : null),
    [kind]
  );
  const petriGeo = useMemo(() => (kind === 'iron_filings' ? createPetriDishGeometry(0.72, 0.14) : null), [kind]);
  const resBodyGeo = useMemo(() => (kind === 'fixed_resistor' ? createResistorBodyGeometry() : null), [kind]);
  const knobGeo = useMemo(
    () =>
      kind === 'multimeter' ||
      kind === 'oscilloscope' ||
      kind === 'resistor_box' ||
      kind === 'milliammeter' ||
      kind === 'microammeter' ||
      kind === 'millivoltmeter' ||
      kind === 'signal_generator' ||
      kind === 'capacitance_meter' ||
      kind === 'high_voltage_psu' ||
      kind === 'kilovoltmeter' ||
      kind === 'potentiometer' ||
      kind === 'electrometer'
        ? createKnobGeometry(0.15, 0.1)
        : null,
    [kind]
  );
  const solarTex = useMemo(() => (kind === 'solar_panel' ? createSolarCellTexture() : null), [kind]);
  const compassTex = useMemo(() => (kind === 'compass' ? createCompassRoseTexture() : null), [kind]);
  const bulbHaloTex = useMemo(
    () =>
      kind === 'bulb'
        ? createGlowHaloTexture('rgba(255, 252, 200, 1)', 'rgba(250, 204, 21, 0.7)', 'rgba(245, 158, 11, 0)')
        : kind === 'neon_lamp'
          ? createGlowHaloTexture('rgba(255, 237, 213, 1)', 'rgba(251, 146, 60, 0.75)', 'rgba(234, 88, 12, 0)')
          : kind === 'led_diode'
            ? createGlowHaloTexture('rgba(220, 252, 231, 1)', 'rgba(34, 197, 94, 0.75)', 'rgba(22, 163, 74, 0)')
            : null,
    [kind]
  );
  useEffect(
    () => () => {
      pearGeo?.dispose();
      filamentGeo?.dispose();
      bellJarGeo?.dispose();
      switchHandleGeo?.dispose();
      switchBaseGeo?.dispose();
      beakerGeo?.dispose();
      uMagnetGeo?.dispose();
      clothGeo?.dispose();
      petriGeo?.dispose();
      resBodyGeo?.dispose();
      knobGeo?.dispose();
      solarTex?.dispose();
      compassTex?.dispose();
      bulbHaloTex?.dispose();
    },
    [
      pearGeo,
      filamentGeo,
      bellJarGeo,
      switchHandleGeo,
      switchBaseGeo,
      beakerGeo,
      uMagnetGeo,
      clothGeo,
      petriGeo,
      resBodyGeo,
      knobGeo,
      solarTex,
      compassTex,
      bulbHaloTex,
    ]
  );

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    if (switchPivotRef.current) {
      const targetAngle = value > 0 ? 0.56 : value < 0 ? -0.56 : 0;
      switchPivotRef.current.rotation.z = THREE.MathUtils.damp(switchPivotRef.current.rotation.z, targetAngle, 9, dt);
    }
    if (knifePivotRef.current) {
      const target = value > 0 ? 0 : 0.82;
      knifePivotRef.current.rotation.z = THREE.MathUtils.damp(knifePivotRef.current.rotation.z, target, 10, dt);
    }
    if (compassRef.current) {
      const target =
        liveState?.compassAngleRad !== undefined
          ? liveState.compassAngleRad
          : THREE.MathUtils.degToRad(value);
      // Smooth shortest-angle rotation
      let diff = target - compassRef.current.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      compassRef.current.rotation.y += diff * Math.min(1, dt * 8);
    }
    if (filingsRef.current && liveState?.ironAngleRad !== undefined) {
      filingsRef.current.rotation.y = THREE.MathUtils.damp(
        filingsRef.current.rotation.y,
        liveState.ironAngleRad,
        6,
        dt
      );
    }
    if (leafLRef.current && leafRRef.current) {
      const deg = liveState?.leafAngleDeg !== undefined ? liveState.leafAngleDeg : value;
      const spread = THREE.MathUtils.degToRad(Math.max(2, Math.min(58, deg)));
      leafLRef.current.rotation.z = THREE.MathUtils.damp(leafLRef.current.rotation.z, -spread, 8, dt);
      leafRRef.current.rotation.z = THREE.MathUtils.damp(leafRRef.current.rotation.z, spread, 8, dt);
    }
    if (fluxRef.current && running) {
      const mat = fluxRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.16 + Math.abs(Math.sin(state.clock.elapsedTime * 5)) * 0.42;
    }
    if (rotorRef.current && running) {
      rotorRef.current.rotation.z += dt * (value / 60) * 1.8;
    }
    if (handCrankRef.current && running && value > 0) {
      handCrankRef.current.rotation.z -= dt * (value * 0.45);
    }
    if (turbineRef.current && running) {
      const spd = value >= 5.4 ? value * 0.45 : value * 0.08;
      turbineRef.current.rotation.z -= dt * spd;
    }
    if (motorShaftRef.current && liveState?.motorSpeed) {
      motorShaftRef.current.rotation.z += dt * liveState.motorSpeed;
    }
    if (fanRef.current && liveState?.motorSpeed) {
      fanRef.current.rotation.z -= dt * liveState.motorSpeed * 1.5;
    }
    if (buzzerRef.current) {
      if (liveState?.buzzerActive) {
        const sc = 1 + Math.abs(Math.sin(state.clock.elapsedTime * 22)) * 0.35;
        buzzerRef.current.scale.set(sc, sc, sc);
      } else {
        buzzerRef.current.scale.set(0.01, 0.01, 0.01);
      }
    }
    if (sparkRef.current) {
      sparkRef.current.visible = running && value >= 15;
      if (sparkRef.current.visible) {
        const s = 0.7 + Math.random() * 0.65;
        sparkRef.current.scale.set(s, s, s);
      }
    }
    if (eddyPendulumRef.current) {
      if (running) {
        const amp = value > 0 ? 0.14 : 0.48;
        eddyPendulumRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 3.2) * amp;
      } else {
        eddyPendulumRef.current.rotation.z = THREE.MathUtils.damp(eddyPendulumRef.current.rotation.z, 0, 6, dt);
      }
    }
    if (hydroWheelRef.current && running) {
      hydroWheelRef.current.rotation.z -= dt * (value / 15);
    }
    if (earthInductorRef.current && running && value > 0) {
      earthInductorRef.current.rotation.x += dt * (value / 30);
    }
    if (dipNeedleRef.current) {
      const targetDip =
        liveState?.compassAngleRad !== undefined
          ? THREE.MathUtils.clamp(liveState.compassAngleRad, -1.2, 1.2)
          : THREE.MathUtils.degToRad(value);
      dipNeedleRef.current.rotation.z = THREE.MathUtils.damp(dipNeedleRef.current.rotation.z, targetDip, 7, dt);
    }
    if (sparkGapArcRef.current) {
      const activeArc = Boolean(liveState?.circuitClosed && (liveState?.bulbGlow ?? 0) > 0.05);
      sparkGapArcRef.current.visible = activeArc;
      if (activeArc) {
        const s = 0.75 + Math.random() * 0.55;
        sparkGapArcRef.current.scale.set(1, s, s);
      }
    }
    if (activeAuraRef.current) {
      const energized =
        running &&
        Boolean(
          liveState?.circuitClosed ||
            liveState?.fieldActive ||
            (liveState?.bulbGlow ?? 0) > 0.05 ||
            (liveState?.motorSpeed ?? 0) > 0.05
        );
      activeAuraRef.current.visible = energized;
      if (energized) {
        const pulse = 0.94 + Math.sin(state.clock.elapsedTime * 3.8) * 0.08;
        activeAuraRef.current.scale.set(pulse, pulse, 1);
        const auraMat = activeAuraRef.current.material as THREE.MeshBasicMaterial;
        auraMat.opacity = 0.24 + Math.abs(Math.sin(state.clock.elapsedTime * 3.8)) * 0.28;
      }
    }
  });

  const ringColor = wireHighlight ? '#ef4444' : selected ? '#facc15' : null;
  const glowVal = liveState?.bulbGlow ?? 0;
  const motorSpd = liveState?.motorSpeed ?? 0;
  const heatVal = liveState?.heatGlow ?? 0;
  const isToggleKind = IN_MODEL_TOGGLE_KINDS.has(kind);
  const hasStepperRange = !isToggleKind && spec.maxValue > spec.minValue;
  const controlAnchor = useMemo(() => getControlAnchor(kind), [kind]);
  const formatEmbeddedValue = (v: number) => {
    const rounded = Number(v.toFixed(spec.stepValue < 1 ? 1 : 0));
    return spec.unitLabel ? `${rounded} ${spec.unitLabel}` : `${rounded}`;
  };

  return (
    <group
      onPointerDown={(e) => {
        if (onStartDrag) {
          e.stopPropagation();
          onStartDrag(e.point, e.pointerId, e.clientX, e.clientY);
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (!onStartDrag) {
          onClick();
        }
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = showTerminals ? 'crosshair' : onStartDrag ? 'grab' : 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {ringColor && (
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.78, 0.92, 40]} />
          <meshBasicMaterial color={ringColor} transparent opacity={0.92} depthWrite={false} />
        </mesh>
      )}

      {/* Subtle energized electric-blue aura ring when instrument is actively carrying current/flux */}
      <mesh ref={activeAuraRef} position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.64, 0.74, 36]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.35} depthWrite={false} />
      </mesh>

      {/* Optional pulsing terminal jack overlays when wiring */}
      {showTerminals && spec.posOffset && (
        <BananaJack position={spec.posOffset} color="#ef4444" pulse={activeTerminal === 'pos'} />
      )}
      {showTerminals && spec.negOffset && (
        <BananaJack position={spec.negOffset} color="#2563eb" pulse={activeTerminal === 'neg'} />
      )}

      {/* ───────── POWER & SOURCES ───────── */}
      {kind === 'psu' && (
        <group>
          <ContactShadow sx={2.05} sz={1.4} />
          <RubberFeet w={1.65} d={1.08} />
          <BeveledBox args={[1.65, 1.18, 1.08]} bevel={0.045} position={[0, 0.62, 0]} color="#1f2d42" roughness={0.44} metalness={0.42} />
          <BenchChassisTrim w={1.65} topY={1.21} d={1.08} accent="#22c55e" />
          <mesh position={[0, 0.66, 0.525]}>
            <boxGeometry args={[1.48, 0.96, 0.04]} />
            <meshStandardMaterial color="#0f172a" roughness={0.38} metalness={0.55} />
          </mesh>
          <mesh position={[0, 1.03, 0.548]}>
            <boxGeometry args={[0.16, 0.055, 0.03]} />
            <meshStandardMaterial color={running ? '#22c55e' : '#f59e0b'} emissive={running ? '#22c55e' : '#f59e0b'} emissiveIntensity={0.85} />
          </mesh>
          <DigitalScreen
            title="DC POWER"
            valueText={liveState?.displayValue ?? `${value.toFixed(0)} V`}
            subtitle={liveState?.displaySub ?? (running ? 'ACTIVE' : 'STANDBY')}
            accent={liveState?.displayAccent ?? '#f8fafc'}
            size={[1.32, 0.56]}
            position={[0, 0.78, 0.554]}
          />
          <BananaJack position={[-0.45, 0.25, 0.548]} color="#ef4444" />
          <BananaJack position={[0.45, 0.25, 0.548]} color="#2563eb" />
        </group>
      )}

      {kind === 'high_voltage_psu' && (
        <group>
          <ContactShadow sx={2.05} sz={1.4} />
          <RubberFeet w={1.68} d={1.08} />
          <BeveledBox args={[1.68, 1.18, 1.08]} bevel={0.045} position={[0, 0.62, 0]} color="#3b1120" roughness={0.36} metalness={0.44} clearcoat={0.4} />
          <BenchChassisTrim w={1.68} topY={1.21} d={1.08} accent="#fb7185" />
          <mesh position={[0, 0.66, 0.525]}>
            <boxGeometry args={[1.5, 0.94, 0.04]} />
            <meshStandardMaterial color="#180810" roughness={0.36} metalness={0.5} />
          </mesh>
          <mesh position={[-0.55, 1.02, 0.548]}>
            <boxGeometry args={[0.18, 0.055, 0.03]} />
            <meshStandardMaterial color={running ? '#ef4444' : '#f59e0b'} emissive={running ? '#ef4444' : '#f59e0b'} emissiveIntensity={1.0} />
          </mesh>
          <DigitalScreen
            title="EHT HIGH VOLTAGE"
            valueText={`${value.toFixed(1)} kV`}
            subtitle={liveState?.displaySub ?? (running ? 'EHT ACTIVE' : 'STANDBY')}
            accent="#fb7185"
            size={[1.08, 0.52]}
            position={[-0.16, 0.74, 0.554]}
          />
          {knobGeo && (
            <group position={[0.54, 0.74, 0.55]}>
              <mesh position={[0, 0, -0.008]}>
                <ringGeometry args={[0.135, 0.168, 20]} />
                <meshBasicMaterial color="#fda4af" />
              </mesh>
              <mesh geometry={knobGeo} scale={0.85} rotation={[Math.PI / 2, 0, 0]}>
                <meshStandardMaterial color="#e11d48" roughness={0.28} metalness={0.45} />
              </mesh>
            </group>
          )}
          <BananaJack position={[-0.46, 0.24, 0.548]} color="#ef4444" />
          <BananaJack position={[0.46, 0.24, 0.548]} color="#2563eb" />
        </group>
      )}

      {kind === 'battery_1_5v' && (
        <group>
          <ContactShadow sx={1.45} sz={0.85} />
          <mesh position={[0, 0.3, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.28, 0.28, 0.98, 28]} />
            <meshPhysicalMaterial color="#111827" roughness={0.28} metalness={0.48} clearcoat={0.65} />
          </mesh>
          <mesh position={[-0.28, 0.3, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.286, 0.286, 0.38, 28]} />
            <meshPhysicalMaterial color="#d99b26" metalness={0.78} roughness={0.22} clearcoat={0.5} />
          </mesh>
          <mesh position={[-0.5, 0.3, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.26, 0.26, 0.04, 24]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0.5, 0.3, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.26, 0.26, 0.04, 24]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.94} roughness={0.22} />
          </mesh>
          <mesh position={[-0.55, 0.3, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.1, 0.11, 0.1, 18]} />
            <meshStandardMaterial color="#eab308" metalness={0.95} roughness={0.16} />
          </mesh>
          <LabelPlate text="1.5V +" bg="#b91c1c" fg="#fff" size={[0.38, 0.18]} position={[-0.25, 0.6, 0]} rotation={[-Math.PI / 2, 0, 0]} />
          <LabelPlate text="−" bg="#1d4ed8" fg="#fff" size={[0.24, 0.18]} position={[0.3, 0.6, 0]} rotation={[-Math.PI / 2, 0, 0]} />
        </group>
      )}

      {kind === 'battery_9v' && (
        <group>
          <ContactShadow sx={1.2} sz={0.95} />
          <BeveledBox args={[0.88, 0.96, 0.52]} bevel={0.04} position={[0, 0.49, 0]} color="#111827" roughness={0.34} metalness={0.45} clearcoat={0.5} />
          <mesh position={[0, 0.68, 0.264]}>
            <planeGeometry args={[0.78, 0.44]} />
            <meshStandardMaterial color="#eab308" roughness={0.32} metalness={0.4} />
          </mesh>
          <LabelPlate text="9V DC" bg="#eab308" fg="#071120" size={[0.68, 0.28]} position={[0, 0.68, 0.27]} />
          <mesh position={[0, 0.98, 0]}>
            <boxGeometry args={[0.76, 0.04, 0.42]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.22} />
          </mesh>
          <BananaJack position={[-0.22, 1.01, 0.08]} color="#ef4444" />
          <BananaJack position={[0.22, 1.01, 0.08]} color="#2563eb" />
        </group>
      )}

      {kind === 'car_battery' && (
        <group>
          <ContactShadow sx={1.75} sz={1.25} />
          <RubberFeet w={1.42} d={0.92} />
          <BeveledBox args={[1.42, 0.88, 0.92]} bevel={0.04} position={[0, 0.47, 0]} color="#1e293b" roughness={0.46} metalness={0.28} />
          <BeveledBox args={[1.48, 0.12, 0.96]} bevel={0.025} position={[0, 0.94, 0]} color="#334155" roughness={0.38} metalness={0.25} />
          {/* Side molded grab ledges */}
          {[-0.74, 0.74].map((gx, i) => (
            <mesh key={i} position={[gx, 0.82, 0]}>
              <boxGeometry args={[0.06, 0.08, 0.54]} />
              <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.35} />
            </mesh>
          ))}
          {[-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].map((cx, i) => (
            <mesh key={i} position={[cx, 1.015, -0.16]}>
              <cylinderGeometry args={[0.065, 0.07, 0.045, 14]} />
              <meshStandardMaterial color="#eab308" roughness={0.35} metalness={0.25} />
            </mesh>
          ))}
          {/* Heavy lead-alloy battery post collars */}
          {[-0.45, 0.45].map((px, i) => (
            <mesh key={i} position={[px, 1.03, 0.25]}>
              <cylinderGeometry args={[0.085, 0.1, 0.08, 16]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.26} />
            </mesh>
          ))}
          <DigitalScreen
            title="12V LEAD-ACID"
            valueText={`${value.toFixed(0)} V`}
            subtitle={liveState?.displaySub ?? 'HIGH CURRENT'}
            accent="#facc15"
            size={[1.06, 0.42]}
            position={[0, 0.48, 0.468]}
          />
          <BananaJack position={[-0.45, 1.0, 0.25]} color="#ef4444" />
          <BananaJack position={[0.45, 1.0, 0.25]} color="#2563eb" />
        </group>
      )}

      {kind === 'lemon_cell' && beakerGeo && (
        <group>
          <ContactShadow sx={1.35} sz={1.35} />
          <mesh position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.5, 0.48, 0.9, 28]} />
            <meshPhysicalMaterial color="#0ea5e9" transparent opacity={0.58} roughness={0.1} clearcoat={0.9} />
          </mesh>
          <mesh position={[0, 0.95, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.495, 0.015, 8, 32]} />
            <meshBasicMaterial color="#7dd3fc" transparent opacity={0.7} />
          </mesh>
          <mesh position={[-0.24, 0.96, 0]} castShadow>
            <boxGeometry args={[0.15, 1.42, 0.048]} />
            <meshStandardMaterial color="#c2410c" metalness={0.94} roughness={0.2} />
          </mesh>
          <mesh position={[0.24, 0.96, 0]} castShadow>
            <boxGeometry args={[0.15, 1.42, 0.048]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.94} roughness={0.22} />
          </mesh>
          <mesh geometry={beakerGeo} position={[0, 0.02, 0]} renderOrder={2}>
            <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.28} roughness={0.06} clearcoat={1.0} depthWrite={false} />
          </mesh>
          <LabelPlate text="Cu+" bg="#ef4444" fg="#fff" size={[0.3, 0.16]} position={[-0.24, 1.75, 0]} />
          <LabelPlate text="Zn−" bg="#2563eb" fg="#fff" size={[0.3, 0.16]} position={[0.24, 1.75, 0]} />
        </group>
      )}

      {kind === 'hand_generator' && (
        <group>
          <ContactShadow sx={1.55} sz={1.1} />
          <RubberFeet w={1.16} d={0.72} />
          <BeveledBox args={[1.18, 0.72, 0.74]} bevel={0.035} position={[0, 0.42, 0]} color="#334155" roughness={0.4} metalness={0.5} />
          <mesh position={[0.6, 0.46, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.22, 0.22, 0.08, 20]} />
            <meshStandardMaterial color="#eab308" metalness={0.92} roughness={0.22} />
          </mesh>
          <group ref={handCrankRef} position={[0.66, 0.46, 0]}>
            <mesh position={[0, 0.22, 0]}>
              <boxGeometry args={[0.075, 0.48, 0.075]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.2} />
            </mesh>
            <mesh position={[0.14, 0.44, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.068, 0.058, 0.26, 16]} />
              <meshPhysicalMaterial color="#dc2626" roughness={0.28} clearcoat={0.6} />
            </mesh>
          </group>
          <DigitalScreen
            title="DYNAMO"
            valueText={`${value.toFixed(0)} V`}
            subtitle="HAND CRANK"
            accent="#fbbf24"
            size={[0.88, 0.36]}
            position={[0, 0.49, 0.376]}
          />
          <BananaJack position={[-0.4, 0.22, 0.372]} color="#ef4444" />
          <BananaJack position={[0.4, 0.22, 0.372]} color="#2563eb" />
        </group>
      )}

      {kind === 'ac_generator' && (
        <group>
          <ContactShadow sx={1.8} sz={1.25} />
          <BeveledBox args={[1.76, 0.16, 1.1]} bevel={0.025} position={[0, 0.09, 0]} color="#1e293b" roughness={0.48} metalness={0.35} />
          {/* 4 brass base mounting bolts */}
          {[
            [-0.74, -0.42],
            [0.74, -0.42],
            [-0.74, 0.42],
            [0.74, 0.42],
          ].map(([bx, bz], i) => (
            <mesh key={i} position={[bx, 0.175, bz]}>
              <cylinderGeometry args={[0.032, 0.032, 0.02, 6]} />
              <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
            </mesh>
          ))}
          <BeveledBox args={[0.38, 1.0, 0.92]} bevel={0.03} position={[-0.65, 0.66, 0]} color="#ef4444" roughness={0.32} metalness={0.25} clearcoat={0.4} />
          <BeveledBox args={[0.38, 1.0, 0.92]} bevel={0.03} position={[0.65, 0.66, 0]} color="#2563eb" roughness={0.32} metalness={0.25} clearcoat={0.4} />
          <LabelPlate text="N" bg="#b91c1c" fg="#fff" size={[0.24, 0.24]} position={[-0.65, 1.18, 0]} rotation={[-Math.PI / 2, 0, 0]} />
          <LabelPlate text="S" bg="#1d4ed8" fg="#fff" size={[0.24, 0.24]} position={[0.65, 1.18, 0]} rotation={[-Math.PI / 2, 0, 0]} />
          {/* Carbon brush holders flanking the slip-ring axle */}
          {[-0.14, 0.14].map((bx, i) => (
            <mesh key={i} position={[bx, 0.44, -0.36]}>
              <boxGeometry args={[0.07, 0.22, 0.14]} />
              <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.28} />
            </mesh>
          ))}
          <group ref={rotorRef} position={[0, 0.66, 0]}>
            <mesh rotation={[0, 0, Math.PI / 4]}>
              <torusGeometry args={[0.4, 0.045, 10, 4]} />
              <meshStandardMaterial color="#d97706" metalness={0.93} roughness={0.18} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.045, 0.045, 1.28, 14]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.94} roughness={0.18} />
            </mesh>
            {[-0.42, -0.3].map((zo, i) => (
              <mesh key={i} position={[0, 0, zo]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.11, 0.11, 0.06, 18]} />
                <meshStandardMaterial color="#eab308" metalness={0.95} roughness={0.18} />
              </mesh>
            ))}
          </group>
          <BananaJack position={[-0.45, 0.24, 0.45]} color="#ef4444" />
          <BananaJack position={[0.45, 0.24, 0.45]} color="#2563eb" />
        </group>
      )}

      {kind === 'signal_generator' && (
        <group>
          <ContactShadow sx={2.05} sz={1.38} />
          <RubberFeet w={1.72} d={1.04} />
          <BeveledBox args={[1.74, 1.16, 1.04]} bevel={0.045} position={[0, 0.62, 0]} color="#16283d" roughness={0.38} metalness={0.46} clearcoat={0.35} />
          <BenchChassisTrim w={1.74} topY={1.2} d={1.04} accent="#22d3ee" />
          <mesh position={[0, 0.66, 0.506]}>
            <boxGeometry args={[1.56, 0.92, 0.04]} />
            <meshStandardMaterial color="#091322" roughness={0.36} metalness={0.5} />
          </mesh>
          <mesh position={[-0.6, 1.01, 0.53]}>
            <boxGeometry args={[0.16, 0.05, 0.025]} />
            <meshStandardMaterial color={running ? '#06b6d4' : '#64748b'} emissive={running ? '#06b6d4' : '#000000'} emissiveIntensity={0.95} />
          </mesh>
          <DigitalScreen
            title="SIGNAL GEN (AC)"
            valueText={`${value.toFixed(0)} Hz`}
            subtitle={liveState?.displaySub ?? (running ? '12V SINE WAVE' : 'STANDBY')}
            accent="#22d3ee"
            size={[1.08, 0.54]}
            position={[-0.18, 0.74, 0.534]}
          />
          {knobGeo && (
            <group position={[0.56, 0.74, 0.53]}>
              <mesh position={[0, 0, -0.006]}>
                <ringGeometry args={[0.145, 0.176, 20]} />
                <meshBasicMaterial color="#67e8f9" />
              </mesh>
              <mesh geometry={knobGeo} scale={0.9} rotation={[Math.PI / 2, 0, 0]}>
                <meshStandardMaterial color="#0284c7" roughness={0.26} metalness={0.48} />
              </mesh>
            </group>
          )}
          <mesh position={[0.56, 0.74, 0.585]}>
            <boxGeometry args={[0.028, 0.11, 0.02]} />
            <meshStandardMaterial color="#f8fafc" />
          </mesh>
          <BananaJack position={[-0.46, 0.24, 0.53]} color="#ef4444" />
          <BananaJack position={[0.46, 0.24, 0.53]} color="#2563eb" />
        </group>
      )}

      {kind === 'step_up_coil' && (
        <group>
          <ContactShadow sx={1.7} sz={1.15} />
          <BeveledBox args={[1.5, 0.2, 0.92]} bevel={0.03} position={[0, 0.1, 0]} color="#3b2618" roughness={0.48} metalness={0.14} />
          <mesh position={[0, 0.52, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.32, 0.32, 1.05, 24]} />
            <meshPhysicalMaterial color="#7c2d12" roughness={0.28} metalness={0.5} clearcoat={0.45} />
          </mesh>
          {[-0.35, -0.18, 0, 0.18, 0.35].map((x, idx) => (
            <mesh key={idx} position={[x, 0.52, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.33, 0.025, 8, 24]} />
              <meshStandardMaterial color="#d97706" metalness={0.92} roughness={0.2} />
            </mesh>
          ))}
          {[-0.28, 0.28].map((px, i) => (
            <mesh key={i} position={[px, 0.95, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 0.4, 12]} />
              <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
            </mesh>
          ))}
          {[-0.14, 0.14].map((px, i) => (
            <mesh key={i} position={[px, 1.15, 0]}>
              <sphereGeometry args={[0.075, 16, 16]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.96} roughness={0.14} />
            </mesh>
          ))}
          {running && (
            <mesh position={[0, 1.15, 0]}>
              <boxGeometry args={[0.2, 0.04, 0.04]} />
              <meshBasicMaterial color="#38bdf8" />
            </mesh>
          )}
          <BananaJack position={[-0.52, 0.22, 0.42]} color="#ef4444" />
          <BananaJack position={[0.52, 0.22, 0.42]} color="#2563eb" />
        </group>
      )}

      {kind === 'thermoelectric_gen' && (
        <group>
          <ContactShadow sx={1.5} sz={1.1} />
          <BeveledBox args={[1.3, 0.18, 0.88]} bevel={0.025} position={[0, 0.09, 0]} color="#1e293b" roughness={0.44} metalness={0.4} />
          <BeveledBox args={[0.85, 0.12, 0.62]} bevel={0.015} position={[0, 0.24, 0]} color="#2563eb" roughness={0.34} metalness={0.45} />
          <BeveledBox args={[0.78, 0.14, 0.56]} bevel={0.015} position={[0, 0.37, 0]} color="#f8fafc" roughness={0.28} />
          <BeveledBox args={[0.85, 0.12, 0.62]} bevel={0.015} position={[0, 0.5, 0]} color="#ef4444" roughness={0.34} metalness={0.45} />
          {[-0.28, -0.1, 0.1, 0.28].map((fx, i) => (
            <mesh key={i} position={[fx, 0.68, 0]}>
              <boxGeometry args={[0.04, 0.24, 0.54]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.2} />
            </mesh>
          ))}
          <LabelPlate text="SEEBECK" bg="#7c2d12" fg="#fed7aa" size={[0.56, 0.2]} position={[0, 0.38, 0.3]} />
          <BananaJack position={[-0.42, 0.22, 0.36]} color="#ef4444" />
          <BananaJack position={[0.42, 0.22, 0.36]} color="#2563eb" />
        </group>
      )}

      {kind === 'transformer' && (
        <group>
          <ContactShadow sx={1.9} sz={1.15} />
          <BeveledBox args={[1.64, 0.14, 0.88]} bevel={0.025} position={[0, 0.07, 0]} color="#1e293b" roughness={0.46} metalness={0.35} />
          <BeveledBox args={[1.55, 0.28, 0.54]} bevel={0.025} position={[0, 1.4, 0]} color="#475569" metalness={0.88} roughness={0.32} />
          <BeveledBox args={[1.55, 0.26, 0.54]} bevel={0.025} position={[0, 0.25, 0]} color="#475569" metalness={0.88} roughness={0.32} />
          <BeveledBox args={[0.32, 0.96, 0.54]} bevel={0.02} position={[-0.6, 0.82, 0]} color="#475569" metalness={0.88} roughness={0.32} />
          <BeveledBox args={[0.32, 0.96, 0.54]} bevel={0.02} position={[0.6, 0.82, 0]} color="#475569" metalness={0.88} roughness={0.32} />
          {/* Laminated silicon-steel core seam lines & clamping strap */}
          {[-0.14, 0, 0.14].map((lz, i) => (
            <mesh key={i} position={[0, 1.4, lz]}>
              <boxGeometry args={[1.56, 0.29, 0.015]} />
              <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.45} />
            </mesh>
          ))}
          <mesh position={[0, 1.4, 0]}>
            <boxGeometry args={[0.22, 0.31, 0.58]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
          </mesh>
          {/* Insulated coil bobbin end-flanges */}
          {[-0.6, 0.6].map((cx, ci) =>
            [0.41, 1.22].map((cy, fi) => (
              <mesh key={`${ci}-${fi}`} position={[cx, cy, 0]}>
                <boxGeometry args={[0.68, 0.036, 0.68]} />
                <meshStandardMaterial color="#3b2618" roughness={0.5} metalness={0.15} />
              </mesh>
            ))
          )}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <React.Fragment key={i}>
              <mesh position={[-0.6, 0.46 + i * 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.32, 0.036, 10, 24]} />
                <meshStandardMaterial color="#d97706" metalness={0.93} roughness={0.2} />
              </mesh>
              <mesh position={[0.6, 0.46 + i * 0.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.32, 0.036, 10, 24]} />
                <meshStandardMaterial color="#0284c7" metalness={0.9} roughness={0.22} />
              </mesh>
            </React.Fragment>
          ))}
          <BananaJack position={[-0.55, 0.16, 0.44]} color="#ef4444" />
          <BananaJack position={[0.55, 0.16, 0.44]} color="#2563eb" />
          <mesh ref={fluxRef} position={[0, 0.82, 0]}>
            <boxGeometry args={[1.3, 0.9, 0.1]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.22} wireframe />
          </mesh>
        </group>
      )}

      {/* ───────── MEASURING INSTRUMENTS ───────── */}
      {kind === 'voltmeter' && (
        <group>
          <ContactShadow sx={2.05} sz={1.4} />
          <RubberFeet w={1.68} d={1.08} />
          <BeveledBox args={[1.68, 1.22, 1.08]} bevel={0.045} position={[0, 0.64, 0]} color="#24354e" roughness={0.42} metalness={0.42} />
          <BenchChassisTrim w={1.68} topY={1.25} d={1.08} accent="#38bdf8" />
          <mesh position={[0, 0.68, 0.525]}>
            <boxGeometry args={[1.5, 0.96, 0.04]} />
            <meshStandardMaterial color="#0f172a" roughness={0.38} metalness={0.5} />
          </mesh>
          <DigitalScreen
            title="DC VOLTMETER"
            valueText={liveState?.displayValue ?? '0.00 V'}
            subtitle={liveState?.displaySub ?? 'UNWIRED'}
            accent={liveState?.displayAccent ?? '#38bdf8'}
            size={[1.36, 0.58]}
            position={[0, 0.8, 0.554]}
          />
          <BananaJack position={[-0.46, 0.24, 0.548]} color="#ef4444" />
          <BananaJack position={[0.46, 0.24, 0.548]} color="#2563eb" />
        </group>
      )}

      {kind === 'millivoltmeter' && (
        <group>
          <ContactShadow sx={1.95} sz={1.32} />
          <RubberFeet w={1.58} d={1.0} />
          <BeveledBox args={[1.58, 1.14, 1.0]} bevel={0.045} position={[0, 0.61, 0]} color="#1e3a5f" roughness={0.36} metalness={0.44} clearcoat={0.4} />
          <mesh position={[0, 0.65, 0.486]}>
            <boxGeometry args={[1.42, 0.88, 0.04]} />
            <meshStandardMaterial color="#091529" roughness={0.36} metalness={0.5} />
          </mesh>
          <DigitalScreen
            title="MILLIVOLTMETER (mV)"
            valueText={liveState?.displayValue ?? '0 mV'}
            subtitle={liveState?.displaySub ?? 'UNWIRED'}
            accent={liveState?.displayAccent ?? '#60a5fa'}
            size={[1.06, 0.52]}
            position={[-0.14, 0.75, 0.514]}
          />
          {knobGeo && (
            <mesh geometry={knobGeo} scale={0.78} position={[0.53, 0.73, 0.51]} rotation={[Math.PI / 2, 0, 0]}>
              <meshStandardMaterial color="#38bdf8" roughness={0.28} metalness={0.45} />
            </mesh>
          )}
          <BananaJack position={[-0.42, 0.24, 0.512]} color="#ef4444" />
          <BananaJack position={[0.42, 0.24, 0.512]} color="#2563eb" />
        </group>
      )}

      {kind === 'ac_voltmeter' && (
        <group>
          <ContactShadow sx={2.05} sz={1.38} />
          <RubberFeet w={1.66} d={1.06} />
          <BeveledBox args={[1.66, 1.2, 1.06]} bevel={0.045} position={[0, 0.63, 0]} color="#16354d" roughness={0.38} metalness={0.44} clearcoat={0.38} />
          <mesh position={[0, 0.67, 0.515]}>
            <boxGeometry args={[1.48, 0.94, 0.04]} />
            <meshStandardMaterial color="#0b1826" roughness={0.36} metalness={0.5} />
          </mesh>
          <mesh position={[0, 1.24, 0]}>
            <boxGeometry args={[1.22, 0.04, 0.66]} />
            <meshStandardMaterial color="#22d3ee" metalness={0.6} roughness={0.3} />
          </mesh>
          <DigitalScreen
            title="AC VOLTMETER (RMS)"
            valueText={liveState?.displayValue ?? '0.00 V~'}
            subtitle={liveState?.displaySub ?? 'UNWIRED'}
            accent={liveState?.displayAccent ?? '#22d3ee'}
            size={[1.34, 0.56]}
            position={[0, 0.78, 0.544]}
          />
          <BananaJack position={[-0.44, 0.24, 0.54]} color="#ef4444" />
          <BananaJack position={[0.44, 0.24, 0.54]} color="#2563eb" />
        </group>
      )}

      {kind === 'kilovoltmeter' && (
        <group>
          <ContactShadow sx={2.05} sz={1.38} />
          <RubberFeet w={1.66} d={1.04} />
          <BeveledBox args={[1.68, 1.22, 1.04]} bevel={0.045} position={[0, 0.64, 0]} color="#3b1224" roughness={0.36} metalness={0.46} clearcoat={0.4} />
          <mesh position={[0, 0.68, 0.506]}>
            <boxGeometry args={[1.48, 0.92, 0.04]} />
            <meshStandardMaterial color="#180810" roughness={0.36} metalness={0.5} />
          </mesh>
          {[-0.36, 0.36].map((ix, i) => (
            <mesh key={i} position={[ix, 1.34, 0]}>
              <cylinderGeometry args={[0.09, 0.12, 0.24, 18]} />
              <meshPhysicalMaterial color="#f8fafc" roughness={0.22} clearcoat={0.8} />
            </mesh>
          ))}
          <DigitalScreen
            title="KILOVOLTMETER (kV)"
            valueText={liveState?.displayValue ?? '0.00 kV'}
            subtitle={liveState?.displaySub ?? 'HIGH VOLTAGE'}
            accent={liveState?.displayAccent ?? '#fb7185'}
            size={[1.08, 0.54]}
            position={[-0.14, 0.78, 0.534]}
          />
          {knobGeo && (
            <mesh geometry={knobGeo} scale={0.78} position={[0.54, 0.76, 0.52]} rotation={[Math.PI / 2, 0, 0]}>
              <meshStandardMaterial color="#f43f5e" roughness={0.28} metalness={0.45} />
            </mesh>
          )}
          <BananaJack position={[-0.44, 0.24, 0.52]} color="#ef4444" />
          <BananaJack position={[0.44, 0.24, 0.52]} color="#2563eb" />
        </group>
      )}

      {kind === 'ammeter' && (
        <group>
          <ContactShadow sx={2.0} sz={1.36} />
          <RubberFeet w={1.62} d={1.04} />
          <BeveledBox args={[1.62, 1.12, 1.04]} bevel={0.045} position={[0, 0.6, 0]} color="#1d3557" roughness={0.42} metalness={0.44} />
          <BenchChassisTrim w={1.62} topY={1.16} d={1.04} accent="#fbbf24" />
          <mesh position={[0, 0.64, 0.505]}>
            <boxGeometry args={[1.44, 0.88, 0.04]} />
            <meshStandardMaterial color="#0f172a" roughness={0.38} metalness={0.5} />
          </mesh>
          <DigitalScreen
            title="AMMETER"
            valueText={liveState?.displayValue ?? '0.00 A'}
            subtitle={liveState?.displaySub ?? 'UNWIRED'}
            accent={liveState?.displayAccent ?? '#fbbf24'}
            size={[1.3, 0.55]}
            position={[0, 0.74, 0.534]}
          />
          <BananaJack position={[-0.44, 0.24, 0.528]} color="#ef4444" />
          <BananaJack position={[0.44, 0.24, 0.528]} color="#2563eb" />
        </group>
      )}

      {kind === 'ac_ammeter' && (
        <group>
          <ContactShadow sx={2.0} sz={1.36} />
          <RubberFeet w={1.62} d={1.04} />
          <BeveledBox args={[1.64, 1.14, 1.04]} bevel={0.045} position={[0, 0.61, 0]} color="#16324f" roughness={0.38} metalness={0.44} clearcoat={0.38} />
          <mesh position={[0, 0.65, 0.506]}>
            <boxGeometry args={[1.46, 0.9, 0.04]} />
            <meshStandardMaterial color="#091624" roughness={0.36} metalness={0.5} />
          </mesh>
          <mesh position={[-0.56, 1.02, 0.53]}>
            <boxGeometry args={[0.16, 0.05, 0.025]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.85} />
          </mesh>
          <DigitalScreen
            title="AC AMMETER (RMS)"
            valueText={liveState?.displayValue ?? '0.00 A~'}
            subtitle={liveState?.displaySub ?? 'UNWIRED'}
            accent={liveState?.displayAccent ?? '#38bdf8'}
            size={[1.3, 0.55]}
            position={[0, 0.75, 0.534]}
          />
          <BananaJack position={[-0.44, 0.24, 0.54]} color="#ef4444" />
          <BananaJack position={[0.44, 0.24, 0.54]} color="#2563eb" />
        </group>
      )}

      {kind === 'milliammeter' && (
        <group>
          <ContactShadow sx={1.95} sz={1.32} />
          <RubberFeet w={1.58} d={1.0} />
          <BeveledBox args={[1.58, 1.12, 1.0]} bevel={0.045} position={[0, 0.6, 0]} color="#0f3b4a" roughness={0.36} metalness={0.44} clearcoat={0.4} />
          <mesh position={[0, 0.64, 0.486]}>
            <boxGeometry args={[1.42, 0.88, 0.04]} />
            <meshStandardMaterial color="#071822" roughness={0.36} metalness={0.5} />
          </mesh>
          <mesh position={[-0.52, 0.99, 0.51]}>
            <cylinderGeometry args={[0.036, 0.036, 0.025, 14]} />
            <meshStandardMaterial color="#14b8a6" emissive="#14b8a6" emissiveIntensity={0.8} />
          </mesh>
          <DigitalScreen
            title="MILLIAMMETER (mA)"
            valueText={liveState?.displayValue ?? '0.0 mA'}
            subtitle={liveState?.displaySub ?? 'UNWIRED'}
            accent={liveState?.displayAccent ?? '#2dd4bf'}
            size={[1.06, 0.52]}
            position={[-0.14, 0.74, 0.514]}
          />
          {knobGeo && (
            <mesh geometry={knobGeo} scale={0.78} position={[0.53, 0.72, 0.51]} rotation={[Math.PI / 2, 0, 0]}>
              <meshStandardMaterial color="#14b8a6" roughness={0.28} metalness={0.45} />
            </mesh>
          )}
          <BananaJack position={[-0.42, 0.24, 0.512]} color="#ef4444" />
          <BananaJack position={[0.42, 0.24, 0.512]} color="#2563eb" />
        </group>
      )}

      {kind === 'microammeter' && (
        <group>
          <ContactShadow sx={1.95} sz={1.32} />
          <RubberFeet w={1.58} d={1.0} />
          <BeveledBox args={[1.58, 1.12, 1.0]} bevel={0.045} position={[0, 0.6, 0]} color="#0b3b2e" roughness={0.34} metalness={0.48} clearcoat={0.42} />
          <mesh position={[0, 0.64, 0.486]}>
            <boxGeometry args={[1.42, 0.88, 0.04]} />
            <meshStandardMaterial color="#061914" roughness={0.36} metalness={0.5} />
          </mesh>
          <mesh position={[0, 1.17, 0]}>
            <boxGeometry args={[1.18, 0.035, 0.68]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.86} roughness={0.24} />
          </mesh>
          <DigitalScreen
            title="MICROAMMETER (µA)"
            valueText={liveState?.displayValue ?? '0 µA'}
            subtitle={liveState?.displaySub ?? 'ULTRA SENSITIVE'}
            accent={liveState?.displayAccent ?? '#34d399'}
            size={[1.06, 0.52]}
            position={[-0.14, 0.74, 0.514]}
          />
          {knobGeo && (
            <mesh geometry={knobGeo} scale={0.78} position={[0.53, 0.72, 0.51]} rotation={[Math.PI / 2, 0, 0]}>
              <meshStandardMaterial color="#d4a020" roughness={0.24} metalness={0.8} />
            </mesh>
          )}
          <BananaJack position={[-0.42, 0.24, 0.512]} color="#ef4444" />
          <BananaJack position={[0.42, 0.24, 0.512]} color="#2563eb" />
        </group>
      )}

      {kind === 'galvanometer' && (
        <group>
          <ContactShadow sx={2.0} sz={1.36} />
          <RubberFeet w={1.58} d={1.02} />
          <BeveledBox args={[1.58, 1.1, 1.02]} bevel={0.045} position={[0, 0.58, 0]} color="#134e4a" roughness={0.42} metalness={0.38} />
          <mesh position={[0, 0.62, 0.495]}>
            <boxGeometry args={[1.4, 0.86, 0.04]} />
            <meshStandardMaterial color="#092320" roughness={0.4} metalness={0.4} />
          </mesh>
          <DigitalScreen
            title="GALVANOMETER"
            valueText={liveState?.displayValue ?? '0 mA'}
            subtitle={liveState?.displaySub ?? 'CENTER ZERO'}
            accent={liveState?.displayAccent ?? '#34d399'}
            size={[1.28, 0.54]}
            position={[0, 0.74, 0.524]}
          />
          <BananaJack position={[-0.44, 0.22, 0.518]} color="#ef4444" />
          <BananaJack position={[0.44, 0.22, 0.518]} color="#2563eb" />
        </group>
      )}

      {kind === 'ohmmeter' && (
        <group>
          <ContactShadow sx={2.0} sz={1.36} />
          <RubberFeet w={1.58} d={1.02} />
          <BeveledBox args={[1.58, 1.1, 1.02]} bevel={0.045} position={[0, 0.58, 0]} color="#431407" roughness={0.44} metalness={0.38} />
          <mesh position={[0, 0.62, 0.495]}>
            <boxGeometry args={[1.4, 0.86, 0.04]} />
            <meshStandardMaterial color="#1f0a05" roughness={0.42} metalness={0.35} />
          </mesh>
          <DigitalScreen
            title="OHMMETER"
            valueText={liveState?.displayValue ?? '0 Ω'}
            subtitle={liveState?.displaySub ?? 'RESISTANCE'}
            accent="#fb923c"
            size={[1.28, 0.54]}
            position={[0, 0.74, 0.524]}
          />
          <BananaJack position={[-0.44, 0.22, 0.518]} color="#ef4444" />
          <BananaJack position={[0.44, 0.22, 0.518]} color="#2563eb" />
        </group>
      )}

      {kind === 'multimeter' && (
        <group>
          <ContactShadow sx={1.45} sz={1.05} />
          <BeveledBox args={[1.22, 1.24, 0.7]} bevel={0.055} position={[0, 0.63, 0]} color="#eab308" roughness={0.34} metalness={0.18} clearcoat={0.4} />
          {/* Ruggedized rubber corner bumpers */}
          {[-0.6, 0.6].map((bx, i) => (
            <mesh key={i} position={[bx, 0.63, 0]}>
              <boxGeometry args={[0.06, 1.12, 0.58]} />
              <meshStandardMaterial color="#111827" roughness={0.85} />
            </mesh>
          ))}
          <BeveledBox args={[1.06, 1.08, 0.06]} bevel={0.02} position={[0, 0.64, 0.34]} color="#1e293b" roughness={0.45} metalness={0.3} />
          <DigitalScreen
            title="MULTIMETER"
            valueText={liveState?.displayValue ?? '0.00 A'}
            subtitle={liveState?.displaySub ?? 'DMM'}
            accent={liveState?.displayAccent ?? '#f8fafc'}
            size={[0.92, 0.42]}
            position={[0, 0.9, 0.376]}
          />
          {knobGeo && (
            <group position={[0, 0.46, 0.365]}>
              <mesh position={[0, 0, -0.005]}>
                <ringGeometry args={[0.165, 0.205, 24]} />
                <meshBasicMaterial color="#fbbf24" />
              </mesh>
              <mesh geometry={knobGeo} rotation={[Math.PI / 2, 0, 0]}>
                <meshStandardMaterial color="#0f172a" roughness={0.32} metalness={0.3} />
              </mesh>
            </group>
          )}
          <mesh position={[0, 0.46, 0.475]} rotation={[0, 0, 0.5]}>
            <boxGeometry args={[0.03, 0.16, 0.02]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
          <BananaJack position={[-0.34, 0.2, 0.37]} color="#ef4444" />
          <BananaJack position={[0.34, 0.2, 0.37]} color="#2563eb" />
        </group>
      )}

      {kind === 'wattmeter' && (
        <group>
          <ContactShadow sx={2.0} sz={1.36} />
          <RubberFeet w={1.62} d={1.04} />
          <BeveledBox args={[1.64, 1.16, 1.04]} bevel={0.045} position={[0, 0.62, 0]} color="#3b1627" roughness={0.38} metalness={0.46} clearcoat={0.38} />
          <mesh position={[0, 0.66, 0.506]}>
            <boxGeometry args={[1.46, 0.9, 0.04]} />
            <meshStandardMaterial color="#180912" roughness={0.36} metalness={0.52} />
          </mesh>
          <mesh position={[0, 1.2, 0]}>
            <boxGeometry args={[1.28, 0.045, 0.72]} />
            <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.28} />
          </mesh>
          <DigitalScreen
            title="WATTMETER (P = V·I)"
            valueText={liveState?.displayValue ?? '0.00 W'}
            subtitle={liveState?.displaySub ?? 'UNWIRED'}
            accent={liveState?.displayAccent ?? '#fb7185'}
            size={[1.3, 0.56]}
            position={[0, 0.77, 0.534]}
          />
          <BananaJack position={[-0.44, 0.24, 0.528]} color="#ef4444" />
          <BananaJack position={[0.44, 0.24, 0.528]} color="#2563eb" />
        </group>
      )}

      {kind === 'capacitance_meter' && (
        <group>
          <ContactShadow sx={1.85} sz={1.25} />
          <RubberFeet w={1.52} d={0.98} />
          <BeveledBox args={[1.54, 1.1, 0.98]} bevel={0.045} position={[0, 0.59, 0]} color="#0c3448" roughness={0.36} metalness={0.42} clearcoat={0.4} />
          <mesh position={[0, 0.63, 0.476]}>
            <boxGeometry args={[1.38, 0.84, 0.04]} />
            <meshStandardMaterial color="#071926" roughness={0.38} metalness={0.45} />
          </mesh>
          {[-0.22, 0.22].map((cx, i) => (
            <mesh key={i} position={[cx, 1.16, 0]}>
              <cylinderGeometry args={[0.06, 0.07, 0.08, 16]} />
              <meshStandardMaterial color="#d4a020" metalness={0.92} roughness={0.2} />
            </mesh>
          ))}
          <DigitalScreen
            title="CAPACITANCE (µF)"
            valueText={liveState?.displayValue ?? '0.0 µF'}
            subtitle={liveState?.displaySub ?? 'CONNECT CAP'}
            accent="#22d3ee"
            size={[1.02, 0.5]}
            position={[-0.14, 0.73, 0.504]}
          />
          {knobGeo && (
            <mesh geometry={knobGeo} scale={0.75} position={[0.5, 0.72, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
              <meshStandardMaterial color="#0ea5e9" roughness={0.28} metalness={0.45} />
            </mesh>
          )}
          <BananaJack position={[-0.4, 0.24, 0.5]} color="#ef4444" />
          <BananaJack position={[0.4, 0.24, 0.5]} color="#2563eb" />
        </group>
      )}

      {kind === 'teslameter' && (
        <group>
          <ContactShadow sx={1.8} sz={1.2} />
          <RubberFeet w={1.48} d={0.94} />
          <BeveledBox args={[1.5, 1.04, 0.94]} bevel={0.045} position={[0, 0.56, 0]} color="#242754" roughness={0.36} metalness={0.44} clearcoat={0.42} />
          <mesh position={[0, 0.6, 0.456]}>
            <boxGeometry args={[1.34, 0.8, 0.04]} />
            <meshStandardMaterial color="#0d1026" roughness={0.38} metalness={0.45} />
          </mesh>
          <DigitalScreen
            title="TESLAMETER (B)"
            valueText={liveState?.displayValue ?? '0.0 mT'}
            subtitle={liveState?.displaySub ?? 'HALL PROBE'}
            accent="#a5b4fc"
            size={[1.24, 0.52]}
            position={[0, 0.68, 0.484]}
          />
          {/* Extended Hall-effect magnetic field probe wand */}
          <mesh position={[0.92, 0.52, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.042, 0.052, 0.64, 16]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[1.27, 0.52, 0]}>
            <boxGeometry args={[0.14, 0.09, 0.05]} />
            <meshStandardMaterial color="#6366f1" emissive="#818cf8" emissiveIntensity={0.65} roughness={0.25} />
          </mesh>
        </group>
      )}

      {kind === 'frequency_meter' && (
        <group>
          <ContactShadow sx={1.85} sz={1.25} />
          <RubberFeet w={1.52} d={0.98} />
          <BeveledBox args={[1.54, 1.08, 0.98]} bevel={0.045} position={[0, 0.58, 0]} color="#162e42" roughness={0.38} metalness={0.46} clearcoat={0.38} />
          <mesh position={[0, 0.62, 0.476]}>
            <boxGeometry args={[1.38, 0.84, 0.04]} />
            <meshStandardMaterial color="#091522" roughness={0.36} metalness={0.5} />
          </mesh>
          <DigitalScreen
            title="FREQUENCY (Hz)"
            valueText={liveState?.displayValue ?? '0 Hz'}
            subtitle={liveState?.displaySub ?? 'AC COUNTER'}
            accent="#38bdf8"
            size={[1.24, 0.52]}
            position={[0, 0.72, 0.504]}
          />
          <BananaJack position={[-0.42, 0.24, 0.5]} color="#ef4444" />
          <BananaJack position={[0.42, 0.24, 0.5]} color="#2563eb" />
        </group>
      )}

      {kind === 'thermometer' && (
        <group>
          <ContactShadow sx={1.65} sz={1.15} />
          <RubberFeet w={1.36} d={0.86} />
          <BeveledBox args={[1.38, 1.02, 0.88]} bevel={0.045} position={[0, 0.54, 0]} color="#3b2314" roughness={0.38} metalness={0.36} clearcoat={0.35} />
          <mesh position={[0, 0.58, 0.426]}>
            <boxGeometry args={[1.22, 0.78, 0.04]} />
            <meshStandardMaterial color="#1a0f08" roughness={0.4} metalness={0.4} />
          </mesh>
          <DigitalScreen
            title="THERMOMETER (°C)"
            valueText={liveState?.displayValue ?? '25.0 °C'}
            subtitle={liveState?.displaySub ?? 'THERMOCOUPLE'}
            accent="#fb923c"
            size={[1.1, 0.5]}
            position={[0, 0.64, 0.454]}
          />
          {/* Stainless steel thermocouple sensor probe */}
          <mesh position={[0.85, 0.48, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.032, 0.04, 0.56, 14]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.16} />
          </mesh>
          <mesh position={[1.16, 0.48, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.022, 0.032, 0.12, 14]} />
            <meshStandardMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.5} metalness={0.7} roughness={0.22} />
          </mesh>
        </group>
      )}

      {kind === 'electrometer' && (
        <group>
          <ContactShadow sx={1.85} sz={1.25} />
          <RubberFeet w={1.52} d={0.98} />
          <BeveledBox args={[1.54, 1.1, 0.98]} bevel={0.045} position={[0, 0.59, 0]} color="#311a4a" roughness={0.36} metalness={0.44} clearcoat={0.42} />
          <mesh position={[0, 0.63, 0.476]}>
            <boxGeometry args={[1.38, 0.84, 0.04]} />
            <meshStandardMaterial color="#140922" roughness={0.36} metalness={0.5} />
          </mesh>
          <mesh position={[0, 1.24, 0]}>
            <cylinderGeometry args={[0.05, 0.06, 0.22, 14]} />
            <meshStandardMaterial color="#d4a020" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0, 1.38, 0]}>
            <sphereGeometry args={[0.16, 20, 20]} />
            <meshPhysicalMaterial color="#e2e8f0" metalness={0.94} roughness={0.12} clearcoat={0.8} />
          </mesh>
          <DigitalScreen
            title="ELECTROMETER (nC)"
            valueText={liveState?.displayValue ?? '0.0 nC'}
            subtitle={liveState?.displaySub ?? 'CHARGE SENSOR'}
            accent="#c084fc"
            size={[1.04, 0.5]}
            position={[-0.14, 0.72, 0.504]}
          />
          {knobGeo && (
            <mesh geometry={knobGeo} scale={0.75} position={[0.5, 0.72, 0.5]} rotation={[Math.PI / 2, 0, 0]}>
              <meshStandardMaterial color="#a855f7" roughness={0.28} metalness={0.45} />
            </mesh>
          )}
        </group>
      )}

      {kind === 'spectrometer' && (
        <group>
          <ContactShadow sx={1.9} sz={1.25} />
          <RubberFeet w={1.58} d={0.98} />
          <BeveledBox args={[1.6, 1.06, 0.98]} bevel={0.045} position={[0, 0.57, 0]} color="#281642" roughness={0.38} metalness={0.46} clearcoat={0.4} />
          <mesh position={[0, 0.61, 0.476]}>
            <boxGeometry args={[1.42, 0.8, 0.04]} />
            <meshStandardMaterial color="#110820" roughness={0.36} metalness={0.5} />
          </mesh>
          <mesh position={[-0.92, 0.58, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.1, 0.12, 0.36, 18]} />
            <meshStandardMaterial color="#334155" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[-1.12, 0.58, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.085, 0.085, 0.04, 18]} />
            <meshPhysicalMaterial color="#a855f7" transparent opacity={0.7} roughness={0.08} clearcoat={1.0} />
          </mesh>
          <DigitalScreen
            title="SPECTROMETER (λ)"
            valueText={liveState?.displayValue ?? `${value.toFixed(0)} nm`}
            subtitle={liveState?.displaySub ?? 'WAVELENGTH'}
            accent="#c084fc"
            size={[1.26, 0.52]}
            position={[0, 0.68, 0.504]}
          />
        </group>
      )}

      {kind === 'oscilloscope' && (
        <group>
          <ContactShadow sx={2.05} sz={1.38} />
          <RubberFeet w={1.74} d={1.0} />
          <BeveledBox args={[1.76, 1.24, 1.0]} bevel={0.045} position={[0, 0.66, 0]} color="#1e293b" roughness={0.4} metalness={0.48} />
          <BenchChassisTrim w={1.76} topY={1.28} d={1.0} accent="#22d3ee" />
          <mesh position={[-0.2, 0.72, 0.488]}>
            <boxGeometry args={[1.18, 0.82, 0.04]} />
            <meshStandardMaterial color="#091322" roughness={0.38} metalness={0.4} />
          </mesh>
          <DigitalScreen
            title="OSCILLOSCOPE"
            valueText={liveState?.displayValue ?? `${value} Hz`}
            subtitle={liveState?.displaySub ?? 'WAVEFORM'}
            accent="#22d3ee"
            size={[1.08, 0.7]}
            position={[-0.2, 0.72, 0.514]}
          />
          {knobGeo &&
            [0.98, 0.72, 0.46].map((ky, i) => (
              <mesh key={i} geometry={knobGeo} scale={0.58} position={[0.62, ky, 0.495]} rotation={[Math.PI / 2, 0, 0]}>
                <meshStandardMaterial color={i === 0 ? '#0ea5e9' : i === 1 ? '#eab308' : '#cbd5e1'} roughness={0.28} metalness={0.4} />
              </mesh>
            ))}
          <BananaJack position={[-0.46, 0.2, 0.505]} color="#ef4444" />
          <BananaJack position={[0.46, 0.2, 0.505]} color="#2563eb" />
        </group>
      )}

      {kind === 'lux_meter' && (
        <group>
          <ContactShadow sx={1.25} sz={0.95} />
          <BeveledBox args={[1.02, 0.92, 0.64]} bevel={0.04} position={[0, 0.48, 0]} color="#334155" roughness={0.4} metalness={0.4} />
          <mesh position={[0, 0.96, 0]}>
            <cylinderGeometry args={[0.28, 0.3, 0.09, 24]} />
            <meshStandardMaterial color="#d4a020" metalness={0.92} roughness={0.22} />
          </mesh>
          <mesh position={[0, 1.0, 0]}>
            <sphereGeometry args={[0.24, 24, 18, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshPhysicalMaterial
              color="#fef9c3"
              emissive="#fde047"
              emissiveIntensity={Math.max(0.1, (liveState?.lightFactor ?? 0.2) * 0.9)}
              roughness={0.18}
              clearcoat={0.9}
            />
          </mesh>
          <DigitalScreen
            title="LUX METER"
            valueText={liveState?.displayValue ?? `${value} lx`}
            subtitle="LIGHT SENSOR"
            accent="#fde047"
            size={[0.8, 0.36]}
            position={[0, 0.56, 0.326]}
          />
        </group>
      )}

      {/* ───────── CIRCUIT ELEMENTS & LOADS ───────── */}
      {kind === 'resistor_box' && (
        <group>
          <ContactShadow sx={1.85} sz={1.25} />
          <RubberFeet w={1.5} d={0.96} />
          <BeveledBox args={[1.52, 0.78, 0.98]} bevel={0.04} position={[0, 0.43, 0]} color="#94a3b8" roughness={0.34} metalness={0.58} />
          <DigitalScreen
            title="RESISTOR"
            valueText={`${value.toFixed(0)} Ω`}
            subtitle="OHMS"
            accent="#38bdf8"
            size={[1.12, 0.42]}
            position={[0, 0.5, 0.496]}
          />
          {knobGeo && (
            <mesh geometry={knobGeo} scale={1.15} position={[0, 0.82, 0]}>
              <meshStandardMaterial color="#0f172a" roughness={0.32} metalness={0.35} />
            </mesh>
          )}
          <mesh position={[0, 0.95, 0.08]}>
            <boxGeometry args={[0.04, 0.02, 0.1]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.7} />
          </mesh>
          <BananaJack position={[-0.46, 0.2, 0.492]} color="#ef4444" />
          <BananaJack position={[0.46, 0.2, 0.492]} color="#2563eb" />
        </group>
      )}

      {kind === 'rheostat' && (
        <group>
          <ContactShadow sx={1.95} sz={0.95} />
          <BeveledBox args={[1.6, 0.18, 0.72]} bevel={0.025} position={[0, 0.1, 0]} color="#1e293b" roughness={0.48} metalness={0.28} />
          {/* Graduated resistance scale ticks along base front */}
          {[-0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45].map((sx, idx) => (
            <mesh key={idx} position={[sx, 0.195, 0.29]}>
              <boxGeometry args={[0.02, 0.01, 0.08]} />
              <meshStandardMaterial color="#facc15" metalness={0.85} roughness={0.22} />
            </mesh>
          ))}
          {[-0.68, 0.68].map((px, i) => (
            <BeveledBox key={i} args={[0.14, 0.82, 0.56]} bevel={0.02} position={[px, 0.5, 0]} color="#334155" roughness={0.42} metalness={0.55} />
          ))}
          {/* Brushed brass end-caps on ceramic cylinder */}
          {[-0.61, 0.61].map((cx, i) => (
            <mesh key={i} position={[cx, 0.52, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.245, 0.245, 0.06, 22]} />
              <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
            </mesh>
          ))}
          <mesh position={[0, 0.52, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.23, 0.23, 1.24, 24]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.62} metalness={0.1} />
          </mesh>
          {[-0.5, -0.38, -0.26, -0.14, -0.02, 0.1, 0.22, 0.34, 0.46].map((tx, i) => (
            <mesh key={i} position={[tx, 0.52, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.238, 0.018, 8, 24]} />
              <meshStandardMaterial color="#64748b" metalness={0.92} roughness={0.28} />
            </mesh>
          ))}
          <mesh position={[0, 0.88, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.032, 0.032, 1.38, 12]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
          </mesh>
          {(() => {
            const sliderX = THREE.MathUtils.clamp(((value - 2) / 58 - 0.5) * 1.1, -0.52, 0.52);
            return (
              <group position={[sliderX, 0.9, 0]}>
                <BeveledBox args={[0.28, 0.22, 0.36]} bevel={0.035} position={[0, 0, 0]} color="#dc2626" roughness={0.28} clearcoat={0.6} />
                {/* Copper wiper contact shoe touching coil windings */}
                <mesh position={[0, -0.16, 0]}>
                  <boxGeometry args={[0.14, 0.1, 0.18]} />
                  <meshStandardMaterial color="#d97706" metalness={0.94} roughness={0.18} />
                </mesh>
              </group>
            );
          })()}
          <BananaJack position={[-0.62, 0.24, 0.35]} color="#ef4444" />
          <BananaJack position={[0.62, 0.24, 0.35]} color="#2563eb" />
        </group>
      )}

      {kind === 'potentiometer' && (
        <group>
          <ContactShadow sx={1.4} sz={1.05} />
          <BeveledBox args={[1.16, 0.28, 0.88]} bevel={0.03} position={[0, 0.14, 0]} color="#1e293b" roughness={0.42} metalness={0.38} />
          <mesh position={[0, 0.38, 0]}>
            <cylinderGeometry args={[0.38, 0.4, 0.2, 28]} />
            <meshStandardMaterial color="#0ea5e9" metalness={0.72} roughness={0.24} />
          </mesh>
          {knobGeo && (
            <mesh geometry={knobGeo} scale={1.35} position={[0, 0.54, 0]}>
              <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.36} />
            </mesh>
          )}
          <mesh position={[0, 0.69, 0]} rotation={[0, -THREE.MathUtils.clamp(((value - 1) / 99) * 4.4 - 2.2, -2.2, 2.2), 0]}>
            <boxGeometry args={[0.04, 0.03, 0.18]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.7} />
          </mesh>
          <BananaJack position={[-0.42, 0.2, 0.36]} color="#ef4444" />
          <BananaJack position={[0.42, 0.2, 0.36]} color="#2563eb" />
        </group>
      )}

      {kind === 'fixed_resistor' && resBodyGeo && (
        <group>
          <ContactShadow sx={1.4} sz={0.65} />
          <mesh position={[0, 0.32, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.032, 0.032, 1.18, 12]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh geometry={resBodyGeo} position={[0, 0.32, 0]} castShadow>
            <meshPhysicalMaterial color="#d6b98c" roughness={0.32} clearcoat={0.7} />
          </mesh>
          {[-0.23, -0.07, 0.08, 0.24].map((x, idx) => (
            <mesh key={idx} position={[x, 0.32, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[idx === 0 || idx === 3 ? 0.214 : 0.182, idx === 0 || idx === 3 ? 0.214 : 0.182, 0.055, 22]} />
              <meshStandardMaterial color={['#78350f', '#0f172a', '#ef4444', '#eab308'][idx]} roughness={0.3} />
            </mesh>
          ))}
          <BananaJack position={[-0.56, 0.28, 0]} color="#ef4444" />
          <BananaJack position={[0.56, 0.28, 0]} color="#2563eb" />
        </group>
      )}

      {kind === 'capacitor' && (
        <group>
          <ContactShadow sx={1.45} sz={1.45} />
          <mesh position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.6, 0.62, 0.12, 32]} />
            <meshStandardMaterial color="#0f172a" roughness={0.45} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.56, 0.56, 1.32, 36]} />
            <meshPhysicalMaterial map={capTex} roughness={0.26} metalness={0.22} clearcoat={0.65} />
          </mesh>
          <mesh position={[0, 1.38, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.54, 0.036, 12, 36]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.16} />
          </mesh>
          <mesh position={[0, 1.4, 0]}>
            <cylinderGeometry args={[0.52, 0.52, 0.04, 32]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.18} />
          </mesh>
          {/* Safety pressure-relief K-seam cross + live charge ring */}
          {[0, Math.PI / 2].map((ang, i) => (
            <mesh key={i} position={[0, 1.425, 0]} rotation={[0, ang, 0]}>
              <boxGeometry args={[0.68, 0.01, 0.025]} />
              <meshStandardMaterial color="#475569" roughness={0.5} />
            </mesh>
          ))}
          <mesh position={[0, 1.426, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.28, 0.36, 28]} />
            <meshBasicMaterial color={liveState?.circuitClosed ? '#22d3ee' : '#334155'} />
          </mesh>
          <BananaJack position={[-0.28, 0.24, 0.56]} color="#ef4444" />
          <BananaJack position={[0.28, 0.24, 0.56]} color="#2563eb" />
        </group>
      )}

      {kind === 'capacitor_bank' && (
        <group>
          <ContactShadow sx={1.65} sz={1.1} />
          <BeveledBox args={[1.48, 0.18, 0.88]} bevel={0.025} position={[0, 0.09, 0]} color="#0f2942" roughness={0.4} metalness={0.35} />
          {[-0.42, 0, 0.42].map((cx, i) => (
            <group key={i} position={[cx, 0.56, -0.05]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.19, 0.19, 0.76, 24]} />
                <meshPhysicalMaterial color="#0284c7" roughness={0.24} metalness={0.28} clearcoat={0.6} />
              </mesh>
              <mesh position={[0, 0.39, 0]}>
                <cylinderGeometry args={[0.18, 0.18, 0.03, 20]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.94} roughness={0.18} />
              </mesh>
            </group>
          ))}
          {/* Anodized copper busbar linking capacitor bank terminals */}
          <mesh position={[0, 0.98, -0.05]}>
            <boxGeometry args={[1.02, 0.032, 0.08]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
          </mesh>
          <LabelPlate text={`${Math.round(value)} µF BANK`} bg="#082f49" fg="#7dd3fc" size={[0.88, 0.22]} position={[0, 0.22, 0.3]} />
          <BananaJack position={[-0.52, 0.22, 0.36]} color="#ef4444" />
          <BananaJack position={[0.52, 0.22, 0.36]} color="#2563eb" />
        </group>
      )}

      {kind === 'parallel_plate_cap' && (() => {
        const d = THREE.MathUtils.clamp((value / 24) * 0.45, 0.08, 0.48);
        return (
          <group>
            <ContactShadow sx={1.55} sz={1.1} />
            <BeveledBox args={[1.38, 0.16, 0.88]} bevel={0.025} position={[0, 0.08, 0]} color="#1e293b" roughness={0.48} metalness={0.32} />
            <BeveledBox args={[0.09, 1.14, 0.76]} bevel={0.015} position={[-d, 0.72, 0]} color="#e2e8f0" metalness={0.94} roughness={0.16} />
            <BeveledBox args={[0.09, 1.14, 0.76]} bevel={0.015} position={[d, 0.72, 0]} color="#cbd5e1" metalness={0.94} roughness={0.18} />
            <mesh position={[-d, 1.32, 0]}>
              <cylinderGeometry args={[0.055, 0.055, 0.08, 12]} />
              <meshStandardMaterial color="#ef4444" roughness={0.35} />
            </mesh>
            <mesh position={[d, 1.32, 0]}>
              <cylinderGeometry args={[0.055, 0.055, 0.08, 12]} />
              <meshStandardMaterial color="#2563eb" roughness={0.35} />
            </mesh>
            <BananaJack position={[-0.48, 0.22, 0.4]} color="#ef4444" />
            <BananaJack position={[0.48, 0.22, 0.4]} color="#2563eb" />
          </group>
        );
      })()}

      {kind === 'inductor_coil' && (
        <group>
          <ContactShadow sx={1.65} sz={1.0} />
          <BeveledBox args={[1.44, 0.18, 0.76]} bevel={0.025} position={[0, 0.09, 0]} color="#1e293b" roughness={0.46} metalness={0.32} />
          <mesh position={[0, 0.56, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.2, 0.2, 1.16, 20]} />
            <meshStandardMaterial color="#64748b" metalness={0.92} roughness={0.28} />
          </mesh>
          {[-0.48, 0.48].map((cx, i) => (
            <mesh key={i} position={[cx, 0.56, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.37, 0.37, 0.055, 24]} />
              <meshStandardMaterial color="#3b2618" roughness={0.58} metalness={0.12} />
            </mesh>
          ))}
          {[-0.4, -0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4].map((x, i) => (
            <mesh key={i} position={[x, 0.56, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.28, 0.044, 10, 24]} />
              <meshStandardMaterial color="#d97706" metalness={0.94} roughness={0.19} />
            </mesh>
          ))}
          <BananaJack position={[-0.56, 0.22, 0.36]} color="#ef4444" />
          <BananaJack position={[0.56, 0.22, 0.36]} color="#2563eb" />
        </group>
      )}

      {kind === 'knife_switch' && switchBaseGeo && switchHandleGeo && (
        <group>
          <ContactShadow sx={1.65} sz={1.0} />
          <RubberFeet w={1.4} d={0.76} />
          <mesh geometry={switchBaseGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#1e2530" roughness={0.42} metalness={0.15} />
          </mesh>
          <mesh position={[0, 0.24, 0]}>
            <boxGeometry args={[1.14, 0.045, 0.5]} />
            <meshStandardMaterial color="#2b3445" roughness={0.52} metalness={0.22} />
          </mesh>
          {/* Left hinge yoke */}
          {[-0.055, 0.055].map((zo, i) => (
            <mesh key={i} position={[-0.44, 0.35, zo]} castShadow>
              <boxGeometry args={[0.13, 0.22, 0.03]} />
              <meshStandardMaterial color="#eab308" metalness={0.93} roughness={0.18} />
            </mesh>
          ))}
          {/* Right copper clip jaws */}
          {[-0.048, 0.048].map((zo, i) => (
            <mesh key={i} position={[0.44, 0.36, zo]} castShadow>
              <boxGeometry args={[0.14, 0.24, 0.025]} />
              <meshStandardMaterial color="#d9822b" metalness={0.93} roughness={0.19} />
            </mesh>
          ))}
          {/* High-visibility ON/OFF status LED */}
          <mesh position={[0, 0.16, 0.405]}>
            <sphereGeometry args={[0.068, 14, 14]} />
            <meshStandardMaterial
              color={value > 0 ? '#22c55e' : '#ef4444'}
              emissive={value > 0 ? '#16a34a' : '#dc2626'}
              emissiveIntensity={1.6}
              roughness={0.2}
            />
          </mesh>
          <BananaJack position={[-0.46, 0.13, 0.4]} color="#ef4444" />
          <BananaJack position={[0.46, 0.13, 0.4]} color="#ef4444" />
          <group ref={knifePivotRef} position={[-0.44, 0.39, 0]}>
            <mesh position={[0.46, 0, 0]} castShadow>
              <boxGeometry args={[0.94, 0.075, 0.04]} />
              <meshStandardMaterial color="#d9822b" metalness={0.93} roughness={0.19} />
            </mesh>
            <mesh position={[0.96, 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.052, 0.045, 0.1, 14]} />
              <meshStandardMaterial color="#eab308" metalness={0.94} roughness={0.18} />
            </mesh>
            <mesh geometry={switchHandleGeo} position={[1.14, 0.04, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <meshPhysicalMaterial
                color={value > 0 ? '#10b981' : '#ef4444'}
                roughness={0.26}
                clearcoat={0.7}
              />
            </mesh>
            <mesh position={[1.14, 0.04, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.11, 0.014, 8, 20]} />
              <meshBasicMaterial color="#38bdf8" transparent opacity={0.7} />
            </mesh>
          </group>
        </group>
      )}

      {kind === 'switch_3way' && switchBaseGeo && switchHandleGeo && (
        <group>
          <ContactShadow sx={1.95} sz={1.2} />
          <RubberFeet w={1.68} d={0.92} />
          <mesh geometry={switchBaseGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#1e293b" roughness={0.44} metalness={0.35} />
          </mesh>
          {[-0.56, 0, 0.56].map((px, idx) => (
            <group key={idx} position={[px, 0, 0]}>
              <mesh position={[0, 0.36, 0]}>
                <cylinderGeometry args={[0.068, 0.068, 0.24, 16]} />
                <meshStandardMaterial color="#eab308" metalness={0.94} roughness={0.18} />
              </mesh>
              <LabelPlate
                text={idx === 0 ? 'شحن' : idx === 1 ? 'فصل' : 'تفريغ'}
                size={[0.48, 0.16]}
                position={[0, 0.3, 0.33]}
                rotation={[-Math.PI / 2.2, 0, 0]}
              />
            </group>
          ))}
          <group ref={switchPivotRef} position={[0, 0.38, 0]}>
            <mesh position={[0, 0.25, 0]} castShadow>
              <boxGeometry args={[0.065, 0.5, 0.05]} />
              <meshStandardMaterial color="#d9822b" metalness={0.92} roughness={0.18} />
            </mesh>
            <mesh geometry={switchHandleGeo} position={[0, 0.54, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <meshPhysicalMaterial
                color={value === 0 ? '#ef4444' : value > 0 ? '#10b981' : '#f97316'}
                roughness={0.26}
                clearcoat={0.7}
              />
            </mesh>
            <mesh position={[0, 0.54, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.11, 0.014, 8, 20]} />
              <meshBasicMaterial color="#38bdf8" transparent opacity={0.7} />
            </mesh>
          </group>
        </group>
      )}

      {kind === 'push_button' && (
        <group>
          <ContactShadow sx={1.15} sz={0.85} />
          <BeveledBox args={[1.02, 0.28, 0.7]} bevel={0.03} position={[0, 0.14, 0]} color="#334155" roughness={0.42} metalness={0.35} />
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.25, 0.28, 0.08, 24]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0, value > 0 ? 0.34 : 0.42, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.21, 0.18, 24]} />
            <meshPhysicalMaterial
              color={value > 0 ? '#22c55e' : '#ef4444'}
              emissive={value > 0 ? '#16a34a' : '#000'}
              emissiveIntensity={value > 0 ? 0.65 : 0}
              roughness={0.24}
              clearcoat={0.75}
            />
          </mesh>
          <BananaJack position={[-0.42, 0.2, 0.32]} color="#ef4444" />
          <BananaJack position={[0.42, 0.2, 0.32]} color="#2563eb" />
        </group>
      )}

      {kind === 'relay_switch' && (
        <group>
          <ContactShadow sx={1.45} sz={0.95} />
          <BeveledBox args={[1.28, 0.2, 0.82]} bevel={0.025} position={[0, 0.1, 0]} color="#1e293b" roughness={0.44} metalness={0.36} />
          <mesh position={[-0.22, 0.44, -0.06]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.18, 0.18, 0.56, 20]} />
            <meshStandardMaterial color="#d97706" metalness={0.92} roughness={0.22} />
          </mesh>
          <BeveledBox
            args={[0.52, 0.08, 0.24]}
            bevel={0.015}
            position={[0.28, value > 0 ? 0.34 : 0.48, -0.06]}
            rotation={[0, 0, value > 0 ? 0 : 0.28]}
            color="#cbd5e1"
            metalness={0.9}
            roughness={0.2}
          />
          <mesh position={[0, 0.26, 0.35]}>
            <sphereGeometry args={[0.048, 12, 12]} />
            <meshStandardMaterial
              color={value > 0 ? '#10b981' : '#ef4444'}
              emissive={value > 0 ? '#10b981' : '#ef4444'}
              emissiveIntensity={0.85}
            />
          </mesh>
          <BananaJack position={[-0.46, 0.22, 0.36]} color="#ef4444" />
          <BananaJack position={[0.46, 0.22, 0.36]} color="#2563eb" />
        </group>
      )}

      {kind === 'fuse_holder' && (
        <group>
          <ContactShadow sx={1.75} sz={0.95} />
          <BeveledBox args={[1.56, 0.38, 0.72]} bevel={0.03} position={[0, 0.19, 0]} color="#334155" roughness={0.44} metalness={0.38} />
          {[-0.5, 0.5].map((cx, i) => (
            <mesh key={i} position={[cx, 0.46, 0]}>
              <boxGeometry args={[0.18, 0.24, 0.28]} />
              <meshStandardMaterial color="#d4a020" metalness={0.92} roughness={0.2} />
            </mesh>
          ))}
          <mesh position={[0, 0.62, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={2}>
            <cylinderGeometry args={[0.18, 0.18, 0.96, 24]} />
            <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.34} roughness={0.08} clearcoat={1.0} depthWrite={false} />
          </mesh>
          <mesh position={[-0.5, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.2, 0.2, 0.2, 20]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0.5, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.2, 0.2, 0.2, 20]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.94} roughness={0.18} />
          </mesh>
          {liveState?.circuitClosed !== false && (
            <mesh position={[0, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.024, 0.024, 0.92, 10]} />
              <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={0.55} metalness={0.9} />
            </mesh>
          )}
          <BananaJack position={[-0.56, 0.19, 0.35]} color="#ef4444" />
          <BananaJack position={[0.56, 0.19, 0.35]} color="#2563eb" />
        </group>
      )}

      {kind === 'circuit_breaker' && (
        <group>
          <ContactShadow sx={1.15} sz={0.95} />
          <BeveledBox args={[0.92, 1.1, 0.74]} bevel={0.035} position={[0, 0.56, 0]} color="#e2e8f0" roughness={0.34} metalness={0.16} />
          <mesh position={[0, 0.62, 0.36]}>
            <boxGeometry args={[0.54, 0.42, 0.04]} />
            <meshStandardMaterial color="#334155" roughness={0.45} />
          </mesh>
          <BeveledBox
            args={[0.42, 0.2, 0.18]}
            bevel={0.025}
            position={[0, 0.62, 0.42]}
            rotation={[value > 0 ? -0.35 : 0.35, 0, 0]}
            color={value > 0 ? '#10b981' : '#ef4444'}
            roughness={0.28}
            clearcoat={0.6}
          />
          <BananaJack position={[-0.32, 0.2, 0.37]} color="#ef4444" />
          <BananaJack position={[0.32, 0.2, 0.37]} color="#2563eb" />
        </group>
      )}

      {kind === 'bulb' && pearGeo && filamentGeo && (
        <group>
          <ContactShadow sx={1.35} sz={1.35} />
          {/* Vivid warm golden light pool across the bench mat when LIT (unmistakable from top-down!) */}
          {glowVal > 0.04 && bulbHaloTex && (
            <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
              <planeGeometry args={[2.5 + glowVal * 0.65, 2.5 + glowVal * 0.65]} />
              <meshBasicMaterial
                map={bulbHaloTex}
                transparent
                opacity={Math.min(0.88, 0.42 + glowVal * 0.3)}
                depthWrite={false}
              />
            </mesh>
          )}
          <mesh position={[0, 0.09, 0]} castShadow>
            <cylinderGeometry args={[0.48, 0.54, 0.18, 28]} />
            <meshStandardMaterial color="#162032" roughness={0.4} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.3, 0.36, 0.15, 24]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.28} metalness={0.05} />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <cylinderGeometry args={[0.2, 0.19, 0.2, 22]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.2} />
          </mesh>
          {/* Status indicator LED ring on bulb base */}
          <mesh position={[0, 0.185, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.37, 0.44, 28]} />
            <meshBasicMaterial color={glowVal > 0.04 ? '#facc15' : '#475569'} />
          </mesh>
          {/* Coiled tungsten filament — white-hot when ON, dark charcoal when OFF */}
          <mesh geometry={filamentGeo} position={[0, 0.42, 0]}>
            <meshStandardMaterial
              color={glowVal > 0.04 ? '#ffffff' : '#334155'}
              emissive={glowVal > 0.04 ? '#ffaa00' : '#000000'}
              emissiveIntensity={glowVal > 0.04 ? Math.max(2.2, glowVal * 3.6) : 0}
              roughness={0.2}
              metalness={glowVal > 0.04 ? 0.1 : 0.7}
            />
          </mesh>
          {/* Pear-shaped borosilicate glass envelope */}
          <mesh geometry={pearGeo} position={[0, 0.41, 0]} renderOrder={3}>
            <meshPhysicalMaterial
              color={glowVal > 0.04 ? '#fef08a' : '#cbd5e1'}
              emissive={glowVal > 0.04 ? '#f59e0b' : '#000000'}
              emissiveIntensity={glowVal > 0.04 ? Math.min(2.6, 1.35 + glowVal * 0.9) : 0}
              roughness={0.08}
              clearcoat={1.0}
              transparent
              opacity={glowVal > 0.04 ? Math.min(0.92, 0.72 + glowVal * 0.15) : 0.34}
              depthWrite={glowVal > 0.04}
            />
          </mesh>
          {/* Bright radial bloom halo sprite visible from EVERY camera angle */}
          {glowVal > 0.04 && bulbHaloTex && (
            <sprite
              position={[0, 0.92, 0]}
              scale={[2.25 + glowVal * 0.7, 2.25 + glowVal * 0.7, 1]}
              renderOrder={10}
            >
              <spriteMaterial
                map={bulbHaloTex}
                transparent
                opacity={Math.min(0.95, 0.6 + glowVal * 0.25)}
                depthWrite={false}
              />
            </sprite>
          )}
          {glowVal > 0.04 && (
            <pointLight position={[0, 1.0, 0]} color="#fde047" intensity={Math.max(2.2, glowVal * 4.4)} distance={6.4} />
          )}
          <BananaJack position={[-0.42, 0.14, 0.32]} color="#ef4444" />
          <BananaJack position={[0.42, 0.14, 0.32]} color="#2563eb" />
        </group>
      )}

      {kind === 'neon_lamp' && (
        <group>
          <ContactShadow sx={1.15} sz={1.15} />
          {glowVal > 0.04 && bulbHaloTex && (
            <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
              <planeGeometry args={[2.1 + glowVal * 0.5, 2.1 + glowVal * 0.5]} />
              <meshBasicMaterial
                map={bulbHaloTex}
                transparent
                opacity={Math.min(0.85, 0.45 + glowVal * 0.28)}
                depthWrite={false}
              />
            </mesh>
          )}
          <mesh position={[0, 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.4, 0.46, 0.22, 26]} />
            <meshStandardMaterial color="#1e293b" roughness={0.42} metalness={0.35} />
          </mesh>
          {[-0.08, 0.08].map((ex, i) => (
            <mesh key={i} position={[ex, 0.56, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.48, 12]} />
              <meshStandardMaterial
                color={glowVal > 0.04 ? '#fff7ed' : '#475569'}
                emissive={glowVal > 0.04 ? '#f97316' : '#000000'}
                emissiveIntensity={glowVal > 0.04 ? Math.max(2.0, glowVal * 3.0) : 0}
                metalness={0.4}
              />
            </mesh>
          ))}
          <mesh position={[0, 0.58, 0]} renderOrder={2}>
            <capsuleGeometry args={[0.24, 0.4, 12, 24]} />
            <meshPhysicalMaterial
              color={glowVal > 0.04 ? '#fdba74' : '#cbd5e1'}
              emissive={glowVal > 0.04 ? '#ea580c' : '#000000'}
              emissiveIntensity={glowVal > 0.04 ? Math.max(1.4, glowVal * 2.1) : 0}
              transparent
              opacity={glowVal > 0.04 ? 0.88 : 0.34}
              roughness={0.08}
              clearcoat={1.0}
              depthWrite={glowVal > 0.04}
            />
          </mesh>
          {glowVal > 0.04 && bulbHaloTex && (
            <sprite position={[0, 0.68, 0]} scale={[1.9 + glowVal * 0.5, 1.9 + glowVal * 0.5, 1]} renderOrder={10}>
              <spriteMaterial map={bulbHaloTex} transparent opacity={Math.min(0.92, 0.58 + glowVal * 0.25)} depthWrite={false} />
            </sprite>
          )}
          {glowVal > 0.04 && (
            <pointLight position={[0, 0.8, 0]} color="#fb923c" intensity={Math.max(1.8, glowVal * 3.8)} distance={5.2} />
          )}
          <BananaJack position={[-0.36, 0.18, 0.28]} color="#ef4444" />
          <BananaJack position={[0.36, 0.18, 0.28]} color="#2563eb" />
        </group>
      )}

      {kind === 'spark_gap' && (
        <group>
          <ContactShadow sx={1.45} sz={0.95} />
          <BeveledBox args={[1.34, 0.18, 0.72]} bevel={0.025} position={[0, 0.09, 0]} color="#1e293b" roughness={0.44} metalness={0.35} />
          {[-0.36, 0.36].map((px, i) => (
            <group key={i} position={[px, 0.5, 0]}>
              <mesh>
                <cylinderGeometry args={[0.045, 0.055, 0.62, 16]} />
                <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
              </mesh>
              <mesh position={[i === 0 ? 0.2 : -0.2, 0.28, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.03, 0.03, 0.4, 12]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.94} roughness={0.18} />
              </mesh>
              <mesh position={[i === 0 ? 0.22 : -0.22, 0.28, 0]}>
                <sphereGeometry args={[0.11, 18, 18]} />
                <meshPhysicalMaterial color="#fbbf24" metalness={0.96} roughness={0.12} clearcoat={0.7} />
              </mesh>
            </group>
          ))}
          <mesh ref={sparkGapArcRef} position={[0, 0.78, 0]} visible={false}>
            <boxGeometry args={[0.26, 0.05, 0.05]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          <BananaJack position={[-0.52, 0.2, 0.28]} color="#ef4444" />
          <BananaJack position={[0.52, 0.2, 0.28]} color="#2563eb" />
        </group>
      )}

      {kind === 'led_diode' && (
        <group>
          <ContactShadow sx={0.95} sz={0.95} />
          {glowVal > 0.04 && bulbHaloTex && (
            <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
              <planeGeometry args={[1.95 + glowVal * 0.5, 1.95 + glowVal * 0.5]} />
              <meshBasicMaterial
                map={bulbHaloTex}
                transparent
                opacity={Math.min(0.85, 0.45 + glowVal * 0.28)}
                depthWrite={false}
              />
            </mesh>
          )}
          <mesh position={[0, 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.34, 0.4, 0.22, 24]} />
            <meshStandardMaterial color="#1e293b" roughness={0.44} metalness={0.25} />
          </mesh>
          {/* Internal metal lead flags */}
          <mesh position={[-0.07, 0.48, 0]}>
            <boxGeometry args={[0.045, 0.36, 0.08]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0.07, 0.52, 0]}>
            <boxGeometry args={[0.06, 0.42, 0.08]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.27, 0]}>
            <cylinderGeometry args={[0.29, 0.29, 0.08, 24]} />
            <meshPhysicalMaterial
              color={glowVal > 0.04 ? '#4ade80' : '#14532d'}
              emissive={glowVal > 0.04 ? '#22c55e' : '#000000'}
              emissiveIntensity={glowVal > 0.04 ? Math.max(1.2, glowVal * 1.9) : 0}
              roughness={0.14}
              clearcoat={1.0}
              transparent
              opacity={0.9}
            />
          </mesh>
          <mesh position={[0, 0.6, 0]} renderOrder={2}>
            <capsuleGeometry args={[0.23, 0.34, 12, 24]} />
            <meshPhysicalMaterial
              color={glowVal > 0.04 ? '#86efac' : '#166534'}
              emissive={glowVal > 0.04 ? '#22c55e' : '#000000'}
              emissiveIntensity={glowVal > 0.04 ? Math.max(1.6, glowVal * 2.8) : 0}
              roughness={0.1}
              clearcoat={1.0}
              transparent
              opacity={glowVal > 0.04 ? 0.92 : 0.48}
              depthWrite={glowVal > 0.04}
            />
          </mesh>
          {glowVal > 0.04 && bulbHaloTex && (
            <sprite position={[0, 0.68, 0]} scale={[1.8 + glowVal * 0.5, 1.8 + glowVal * 0.5, 1]} renderOrder={10}>
              <spriteMaterial map={bulbHaloTex} transparent opacity={Math.min(0.92, 0.6 + glowVal * 0.25)} depthWrite={false} />
            </sprite>
          )}
          {glowVal > 0.04 && (
            <pointLight position={[0, 0.8, 0]} color="#4ade80" intensity={Math.max(1.8, glowVal * 3.4)} distance={4.8} />
          )}
          <BananaJack position={[-0.28, 0.16, 0.28]} color="#ef4444" />
          <BananaJack position={[0.28, 0.16, 0.28]} color="#2563eb" />
        </group>
      )}

      {kind === 'pn_diode' && (
        <group>
          <ContactShadow sx={1.4} sz={0.7} />
          <BeveledBox args={[1.28, 0.16, 0.56]} bevel={0.025} position={[0, 0.08, 0]} color="#1e293b" roughness={0.48} metalness={0.3} />
          <mesh position={[-0.2, 0.34, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.2, 0.2, 0.38, 24]} />
            <meshPhysicalMaterial color="#ef4444" roughness={0.28} clearcoat={0.6} transparent opacity={0.9} />
          </mesh>
          <mesh position={[0.2, 0.34, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.2, 0.2, 0.38, 24]} />
            <meshPhysicalMaterial color="#2563eb" roughness={0.28} clearcoat={0.6} transparent opacity={0.9} />
          </mesh>
          <mesh position={[0, 0.34, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.205, 0.205, 0.04, 24]} />
            <meshStandardMaterial color="#facc15" emissive={value > 0 ? '#22c55e' : '#ef4444'} emissiveIntensity={0.75} />
          </mesh>
          {[-0.42, 0.42].map((cx, i) => (
            <mesh key={i} position={[cx, 0.34, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.17, 0.17, 0.07, 18]} />
              <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
            </mesh>
          ))}
          <LabelPlate text={value > 0 ? 'P→N أمامي' : 'عكسي ✕'} bg={value > 0 ? '#065f46' : '#7f1d1d'} fg="#fff" size={[0.8, 0.22]} position={[0, 0.66, 0]} />
          <BananaJack position={[-0.54, 0.24, 0]} color="#ef4444" />
          <BananaJack position={[0.54, 0.24, 0]} color="#2563eb" />
        </group>
      )}

      {kind === 'bridge_rectifier' && (
        <group>
          <ContactShadow sx={1.5} sz={0.98} />
          <BeveledBox args={[1.32, 0.18, 0.78]} bevel={0.025} position={[0, 0.09, 0]} color="#1e293b" roughness={0.44} metalness={0.38} />
          <BeveledBox args={[0.62, 0.46, 0.38]} bevel={0.02} position={[0, 0.4, 0]} color="#0f172a" roughness={0.32} metalness={0.42} clearcoat={0.45} />
          {[-0.22, -0.07, 0.07, 0.22].map((fx, i) => (
            <mesh key={i} position={[fx, 0.68, -0.05]}>
              <boxGeometry args={[0.04, 0.16, 0.36]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.92} roughness={0.2} />
            </mesh>
          ))}
          {/* 4 visible rectifier diodes arranged along top edges */}
          {[
            [-0.18, 0.3, 0.24],
            [0.18, 0.3, 0.24],
            [-0.18, 0.3, -0.24],
            [0.18, 0.3, -0.24],
          ].map(([dx, dy, dz], i) => (
            <mesh key={i} position={[dx, dy, dz]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.06, 0.06, 0.22, 14]} />
              <meshStandardMaterial color="#111827" roughness={0.3} metalness={0.4} />
            </mesh>
          ))}
          <LabelPlate text="BRIDGE AC→DC" bg="#1e1b4b" fg="#a5b4fc" size={[0.58, 0.2]} position={[0, 0.42, 0.2]} />
          <BananaJack position={[-0.52, 0.22, 0.34]} color="#ef4444" />
          <BananaJack position={[0.52, 0.22, 0.34]} color="#2563eb" />
        </group>
      )}

      {kind === 'dc_motor' && (
        <group>
          <ContactShadow sx={1.45} sz={1.05} />
          <BeveledBox args={[1.1, 0.16, 0.88]} bevel={0.025} position={[0, 0.08, 0]} color="#1e293b" roughness={0.46} metalness={0.35} />
          <mesh position={[0, 0.48, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.38, 0.38, 0.82, 28]} />
            <meshPhysicalMaterial color="#0284c7" metalness={0.78} roughness={0.22} clearcoat={0.5} />
          </mesh>
          <mesh position={[0, 0.48, -0.42]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.34, 0.38, 0.1, 24]} />
            <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.48, 0.42]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.14, 0.16, 0.09, 18]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
          </mesh>
          <group ref={motorShaftRef} position={[0, 0.48, 0.54]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.055, 0.055, 0.28, 16]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.18} />
            </mesh>
            <mesh position={[0, 0, 0.12]} rotation={[0.18, 0, 0]}>
              <boxGeometry args={[0.54, 0.095, 0.032]} />
              <meshPhysicalMaterial color="#fbbf24" roughness={0.25} clearcoat={0.6} />
            </mesh>
          </group>
          <BananaJack position={[-0.42, 0.18, 0.42]} color="#ef4444" />
          <BananaJack position={[0.42, 0.18, 0.42]} color="#2563eb" />
        </group>
      )}

      {kind === 'fan_load' && (
        <group>
          <ContactShadow sx={1.25} sz={1.25} />
          <mesh position={[0, 0.08, 0]} castShadow>
            <cylinderGeometry args={[0.46, 0.52, 0.14, 28]} />
            <meshStandardMaterial color="#1e293b" roughness={0.42} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0.56, -0.06]} castShadow>
            <cylinderGeometry args={[0.068, 0.11, 0.96, 18]} />
            <meshStandardMaterial color="#64748b" metalness={0.86} roughness={0.26} />
          </mesh>
          <mesh position={[0, 1.02, -0.08]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.14, 0.11, 0.34, 20]} />
            <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.28} />
          </mesh>
          <group ref={fanRef} position={[0, 1.02, 0.1]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <sphereGeometry args={[0.09, 16, 16]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
            </mesh>
            {[0, 1, 2, 3].map((b) => (
              <group key={b} rotation={[0, 0, (b * Math.PI) / 2]}>
                <mesh position={[0, 0.28, 0]} rotation={[0, 0.22, 0]}>
                  <boxGeometry args={[0.13, 0.44, 0.025]} />
                  <meshPhysicalMaterial
                    color={motorSpd > 0.1 ? '#38bdf8' : '#cbd5e1'}
                    roughness={0.22}
                    clearcoat={0.65}
                  />
                </mesh>
              </group>
            ))}
          </group>
          <BananaJack position={[-0.36, 0.14, 0.36]} color="#ef4444" />
          <BananaJack position={[0.36, 0.14, 0.36]} color="#2563eb" />
        </group>
      )}

      {kind === 'buzzer' && (
        <group>
          <ContactShadow sx={1.15} sz={1.15} />
          <mesh position={[0, 0.34, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.46, 0.64, 28]} />
            <meshPhysicalMaterial color="#0f172a" roughness={0.32} metalness={0.45} clearcoat={0.5} />
          </mesh>
          <mesh position={[0, 0.67, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.32, 0.045, 10, 28]} />
            <meshStandardMaterial color="#f43f5e" roughness={0.28} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.67, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 0.05, 18]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
          <mesh ref={buzzerRef} position={[0, 0.85, 0]}>
            <sphereGeometry args={[0.26, 16, 16]} />
            <meshBasicMaterial color="#fb7185" transparent opacity={0.45} wireframe />
          </mesh>
          <BananaJack position={[-0.36, 0.2, 0.36]} color="#ef4444" />
          <BananaJack position={[0.36, 0.2, 0.36]} color="#2563eb" />
        </group>
      )}

      {kind === 'heater_coil' && (
        <group>
          <ContactShadow sx={1.65} sz={0.95} />
          <BeveledBox args={[1.44, 0.22, 0.72]} bevel={0.03} position={[0, 0.11, 0]} color="#1e293b" roughness={0.54} metalness={0.22} />
          {[-0.56, 0.56].map((px, i) => (
            <mesh key={i} position={[px, 0.36, 0]}>
              <cylinderGeometry args={[0.075, 0.09, 0.36, 16]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.3} metalness={0.05} />
            </mesh>
          ))}
          {[-0.44, -0.3, -0.16, -0.02, 0.12, 0.26, 0.4].map((x, idx) => (
            <mesh key={idx} position={[x, 0.49, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.17, 0.034, 10, 22]} />
              <meshStandardMaterial
                color={heatVal > 0.08 ? '#f97316' : '#64748b'}
                emissive="#ef4444"
                emissiveIntensity={heatVal * 2.4}
                metalness={0.85}
                roughness={0.26}
              />
            </mesh>
          ))}
          {heatVal > 0.1 && (
            <pointLight position={[0, 0.65, 0]} color="#f97316" intensity={heatVal * 2.0} distance={4.0} />
          )}
          <BananaJack position={[-0.5, 0.18, 0.35]} color="#ef4444" />
          <BananaJack position={[0.5, 0.18, 0.35]} color="#2563eb" />
        </group>
      )}

      {/* ───────── ELECTROSTATICS ───────── */}
      {kind === 'electroscope' && bellJarGeo && (
        <group>
          <ContactShadow sx={1.5} sz={1.5} />
          <mesh position={[0, 0.1, 0]} castShadow>
            <cylinderGeometry args={[0.64, 0.7, 0.2, 32]} />
            <meshStandardMaterial color="#3b2618" roughness={0.56} metalness={0.08} />
          </mesh>
          <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.62, 0.022, 10, 32]} />
            <meshStandardMaterial color="#d4a020" metalness={0.93} roughness={0.2} />
          </mesh>
          <mesh geometry={bellJarGeo} position={[0, 0.18, 0]} renderOrder={2}>
            <meshPhysicalMaterial
              color="#e0f2fe"
              transparent
              opacity={0.25}
              roughness={0.06}
              clearcoat={1.0}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[0, 1.44, 0]}>
            <cylinderGeometry args={[0.24, 0.2, 0.22, 22]} />
            <meshStandardMaterial color="#9c6234" roughness={0.94} />
          </mesh>
          <mesh position={[0, 1.12, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 1.35, 14]} />
            <meshStandardMaterial color="#eab308" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0, 1.82, 0]} castShadow>
            <cylinderGeometry args={[0.46, 0.44, 0.08, 32]} />
            <meshStandardMaterial color="#facc15" metalness={0.95} roughness={0.14} />
          </mesh>
          <mesh position={[0, 1.82, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.45, 0.028, 10, 32]} />
            <meshStandardMaterial color="#eab308" metalness={0.96} roughness={0.16} />
          </mesh>
          {/* Internal brass protractor scale arc behind gold leaves */}
          <mesh position={[0, 0.92, -0.055]} rotation={[0, 0, Math.PI]}>
            <ringGeometry args={[0.3, 0.35, 24, 1, 0, Math.PI]} />
            <meshStandardMaterial color="#d4a020" metalness={0.92} roughness={0.2} side={THREE.DoubleSide} />
          </mesh>
          <group ref={leafLRef} position={[-0.03, 0.92, 0]}>
            <mesh position={[0, -0.28, 0]}>
              <boxGeometry args={[0.022, 0.54, 0.15]} />
              <meshStandardMaterial color="#fde047" metalness={0.95} roughness={0.14} />
            </mesh>
          </group>
          <group ref={leafRRef} position={[0.03, 0.92, 0]}>
            <mesh position={[0, -0.28, 0]}>
              <boxGeometry args={[0.022, 0.54, 0.15]} />
              <meshStandardMaterial color="#fde047" metalness={0.95} roughness={0.14} />
            </mesh>
          </group>
        </group>
      )}

      {kind === 'metal_sphere' && (
        <group>
          <ContactShadow sx={1.45} sz={1.45} />
          {/* Heavy stepped cast-iron base with brass trim */}
          <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.5, 0.56, 0.12, 36]} />
            <meshPhysicalMaterial color="#1e293b" roughness={0.34} metalness={0.55} clearcoat={0.4} />
          </mesh>
          <mesh position={[0, 0.145, 0]} castShadow>
            <cylinderGeometry args={[0.36, 0.44, 0.07, 32]} />
            <meshStandardMaterial color="#273449" roughness={0.38} metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.48, 0.02, 10, 36]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
          </mesh>
          {/* Lower brass socket */}
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.14, 0.18, 0.12, 24]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.2} />
          </mesh>
          {/* Ribbed borosilicate dielectric column */}
          <mesh position={[0, 0.62, 0]}>
            <cylinderGeometry args={[0.075, 0.088, 0.72, 24]} />
            <meshPhysicalMaterial color="#fde68a" transparent opacity={0.82} roughness={0.14} clearcoat={0.95} />
          </mesh>
          {[0.38, 0.54, 0.7].map((ry) => (
            <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.115, 0.022, 10, 24]} />
              <meshPhysicalMaterial color="#fcd34d" transparent opacity={0.86} roughness={0.16} clearcoat={0.95} />
            </mesh>
          ))}
          {/* Upper brass cradle collar */}
          <mesh position={[0, 0.94, 0]}>
            <cylinderGeometry args={[0.18, 0.1, 0.12, 24]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
          </mesh>
          {/* Mirror-chrome conducting sphere */}
          <mesh position={[0, 1.38, 0]} castShadow>
            <sphereGeometry args={[0.48, 44, 44]} />
            <meshPhysicalMaterial
              color={value > 0 ? '#fca5a5' : value < 0 ? '#93c5fd' : '#e5ecf4'}
              metalness={0.92}
              roughness={0.09}
              clearcoat={1.0}
              clearcoatRoughness={0.06}
            />
          </mesh>
        </group>
      )}

      {kind === 'rubber_rod' && (
        <group>
          <ContactShadow sx={1.6} sz={0.9} />
          <mesh position={[0, 0.065, 0]} castShadow>
            <cylinderGeometry args={[0.32, 0.38, 0.13, 28]} />
            <meshPhysicalMaterial color="#1e293b" roughness={0.38} metalness={0.45} clearcoat={0.35} />
          </mesh>
          <mesh position={[0, 0.135, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.31, 0.018, 10, 28]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.56, 0]}>
            <cylinderGeometry args={[0.055, 0.065, 0.82, 16]} />
            <meshStandardMaterial color="#d4a020" metalness={0.92} roughness={0.2} />
          </mesh>
          {/* Brass saddle cradle holding the rod */}
          <mesh position={[0, 0.99, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.13, 0.02, 10, 20, Math.PI]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.2} />
          </mesh>
          <mesh position={[0, 1.05, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <capsuleGeometry args={[0.1, 1.34, 12, 24]} />
            <meshPhysicalMaterial
              color="#d99b26"
              emissive="#2563eb"
              emissiveIntensity={Math.max(0.08, Math.abs(value) * 0.06)}
              roughness={0.26}
              clearcoat={0.7}
            />
          </mesh>
          <mesh position={[0.42, 1.05, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.112, 0.016, 10, 24]} />
            <meshStandardMaterial color="#2563eb" emissive="#2563eb" emissiveIntensity={0.7} roughness={0.2} />
          </mesh>
          <mesh position={[-0.6, 1.05, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.155, 0.19, 0.42, 20]} />
            <meshStandardMaterial color="#7c2d12" roughness={0.9} />
          </mesh>
        </group>
      )}

      {kind === 'ebonite_rod' && (
        <group>
          <ContactShadow sx={1.6} sz={0.9} />
          <mesh position={[0, 0.065, 0]} castShadow>
            <cylinderGeometry args={[0.32, 0.38, 0.13, 28]} />
            <meshPhysicalMaterial color="#1e293b" roughness={0.38} metalness={0.45} clearcoat={0.35} />
          </mesh>
          <mesh position={[0, 0.135, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.31, 0.018, 10, 28]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.56, 0]}>
            <cylinderGeometry args={[0.055, 0.065, 0.82, 16]} />
            <meshStandardMaterial color="#d4a020" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.99, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.135, 0.02, 10, 20, Math.PI]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.2} />
          </mesh>
          <mesh position={[0, 1.05, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <capsuleGeometry args={[0.105, 1.36, 12, 24]} />
            <meshPhysicalMaterial
              color="#1e293b"
              emissive="#2563eb"
              emissiveIntensity={Math.max(0.08, Math.abs(value) * 0.06)}
              roughness={0.16}
              clearcoat={0.95}
            />
          </mesh>
          <mesh position={[0.42, 1.05, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.118, 0.016, 10, 24]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.75} roughness={0.2} />
          </mesh>
          <mesh position={[-0.6, 1.05, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.155, 0.19, 0.42, 20]} />
            <meshStandardMaterial color="#92400e" roughness={0.9} />
          </mesh>
        </group>
      )}

      {kind === 'glass_rod' && (
        <group>
          <ContactShadow sx={1.6} sz={0.9} />
          <mesh position={[0, 0.065, 0]} castShadow>
            <cylinderGeometry args={[0.32, 0.38, 0.13, 28]} />
            <meshPhysicalMaterial color="#1e293b" roughness={0.38} metalness={0.45} clearcoat={0.35} />
          </mesh>
          <mesh position={[0, 0.135, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.31, 0.018, 10, 28]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.56, 0]}>
            <cylinderGeometry args={[0.055, 0.065, 0.82, 16]} />
            <meshStandardMaterial color="#d4a020" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.99, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.13, 0.02, 10, 20, Math.PI]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.2} />
          </mesh>
          <mesh position={[0, 1.05, 0]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.1, 1.34, 12, 24]} />
            <meshPhysicalMaterial
              color="#cbeafe"
              transparent
              opacity={0.8}
              roughness={0.07}
              clearcoat={1.0}
              emissive="#ef4444"
              emissiveIntensity={Math.max(0.08, Math.abs(value) * 0.06)}
            />
          </mesh>
          <mesh position={[0.42, 1.05, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.112, 0.016, 10, 24]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.75} roughness={0.2} />
          </mesh>
          <mesh position={[-0.6, 1.05, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.155, 0.19, 0.42, 20]} />
            <meshStandardMaterial color="#be123c" roughness={0.9} />
          </mesh>
        </group>
      )}

      {kind === 'silk_cloth' && clothGeo && (
        <group>
          <ContactShadow sx={1.3} sz={1.0} />
          <mesh geometry={clothGeo} position={[0, 0.02, 0]} castShadow receiveShadow>
            <meshPhysicalMaterial
              color="#be123c"
              roughness={0.62}
              metalness={0.08}
              sheen={0.85}
              sheenColor="#fda4af"
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {kind === 'fur_cloth' && clothGeo && (
        <group>
          <ContactShadow sx={1.3} sz={1.0} />
          <mesh geometry={clothGeo} position={[0, 0.02, 0]} castShadow receiveShadow>
            <meshPhysicalMaterial
              color="#92400e"
              roughness={0.88}
              metalness={0.04}
              sheen={0.95}
              sheenColor="#fde68a"
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {kind === 'van_de_graaff' && (
        <group>
          <ContactShadow sx={1.4} sz={1.4} />
          <mesh position={[0, 0.14, 0]} castShadow>
            <cylinderGeometry args={[0.52, 0.58, 0.28, 28]} />
            <meshStandardMaterial color="#1e293b" roughness={0.44} metalness={0.42} />
          </mesh>
          <mesh position={[0, 0.8, 0]} renderOrder={2}>
            <cylinderGeometry args={[0.19, 0.19, 1.08, 24]} />
            <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.3} roughness={0.08} clearcoat={1.0} depthWrite={false} />
          </mesh>
          {/* Internal rubber drive belt */}
          <mesh position={[0, 0.8, 0]}>
            <boxGeometry args={[0.12, 0.96, 0.04]} />
            <meshStandardMaterial color="#334155" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.56, 0]} castShadow>
            <sphereGeometry args={[0.48, 36, 36]} />
            <meshPhysicalMaterial color="#f1f5f9" metalness={0.96} roughness={0.08} clearcoat={1.0} />
          </mesh>
          <mesh ref={sparkRef} position={[0.54, 1.56, 0]}>
            <octahedronGeometry args={[0.16, 0]} />
            <meshBasicMaterial color="#38bdf8" wireframe />
          </mesh>
        </group>
      )}

      {/* ───────── MAGNETISM & INDUCTION ───────── */}
      {kind === 'bar_magnet' && (
        <group>
          <ContactShadow sx={1.95} sz={0.95} />
          <BeveledBox args={[0.84, 0.38, 0.56]} bevel={0.03} position={[-0.41, 0.21, 0]} color="#ef4444" roughness={0.28} metalness={0.3} clearcoat={0.55} />
          <BeveledBox args={[0.84, 0.38, 0.56]} bevel={0.03} position={[0.41, 0.21, 0]} color="#2563eb" roughness={0.28} metalness={0.3} clearcoat={0.55} />
          <mesh position={[0, 0.21, 0]}>
            <boxGeometry args={[0.04, 0.39, 0.57]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.18} />
          </mesh>
          <LabelPlate text="N" bg="#ef4444" fg="#fff" size={[0.34, 0.3]} position={[-0.54, 0.41, 0]} rotation={[-Math.PI / 2, 0, 0]} />
          <LabelPlate text="S" bg="#2563eb" fg="#fff" size={[0.34, 0.3]} position={[0.54, 0.41, 0]} rotation={[-Math.PI / 2, 0, 0]} />
          <MagneticFieldRings active scale={0.75 + value * 0.2} />
        </group>
      )}

      {kind === 'horseshoe_magnet' && uMagnetGeo && (
        <group>
          <ContactShadow sx={1.6} sz={1.3} />
          <mesh geometry={uMagnetGeo} position={[0, 0.2, 0]} castShadow receiveShadow>
            <meshPhysicalMaterial color="#dc2626" roughness={0.28} metalness={0.32} clearcoat={0.6} />
          </mesh>
          {/* Painted silver/steel pole tips */}
          <mesh position={[-0.5, 0.2, 0.52]}>
            <boxGeometry args={[0.35, 0.36, 0.16]} />
            <meshStandardMaterial color="#ef4444" metalness={0.5} roughness={0.28} />
          </mesh>
          <mesh position={[0.5, 0.2, 0.52]}>
            <boxGeometry args={[0.35, 0.36, 0.16]} />
            <meshStandardMaterial color="#2563eb" metalness={0.5} roughness={0.28} />
          </mesh>
          <LabelPlate text="N" bg="#ef4444" fg="#fff" size={[0.26, 0.24]} position={[-0.5, 0.4, 0.42]} rotation={[-Math.PI / 2, 0, 0]} />
          <LabelPlate text="S" bg="#2563eb" fg="#fff" size={[0.26, 0.24]} position={[0.5, 0.4, 0.42]} rotation={[-Math.PI / 2, 0, 0]} />
          <MagneticFieldRings active scale={0.8 + value * 0.18} />
        </group>
      )}

      {kind === 'compass' && compassTex && (
        <group>
          <ContactShadow sx={1.2} sz={1.2} />
          <mesh position={[0, 0.1, 0]} castShadow>
            <cylinderGeometry args={[0.54, 0.58, 0.18, 32]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.195, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.47, 32]} />
            <meshStandardMaterial map={compassTex} roughness={0.45} />
          </mesh>
          <group ref={compassRef} position={[0, 0.23, 0]}>
            <mesh position={[0.17, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <coneGeometry args={[0.078, 0.38, 4]} />
              <meshStandardMaterial color="#dc2626" emissive="#dc2626" emissiveIntensity={0.2} roughness={0.25} metalness={0.4} />
            </mesh>
            <mesh position={[-0.17, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.078, 0.38, 4]} />
              <meshStandardMaterial color="#475569" metalness={0.9} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.025, 0]}>
              <sphereGeometry args={[0.052, 12, 12]} />
              <meshStandardMaterial color="#d4a020" metalness={0.95} roughness={0.14} />
            </mesh>
          </group>
          {/* Clear glass crystal cover */}
          <mesh position={[0, 0.27, 0]} renderOrder={2}>
            <cylinderGeometry args={[0.48, 0.48, 0.025, 32]} />
            <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.22} roughness={0.05} clearcoat={1.0} depthWrite={false} />
          </mesh>
        </group>
      )}

      {kind === 'magnetic_dip_needle' && (
        <group>
          <ContactShadow sx={1.1} sz={1.1} />
          <mesh position={[0, 0.08, 0]} castShadow>
            <cylinderGeometry args={[0.44, 0.5, 0.16, 26]} />
            <meshStandardMaterial color="#1e293b" roughness={0.44} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <torusGeometry args={[0.46, 0.035, 10, 32]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
          </mesh>
          <group ref={dipNeedleRef} position={[0, 0.72, 0]}>
            <mesh position={[0.16, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <coneGeometry args={[0.06, 0.34, 4]} />
              <meshStandardMaterial color="#ef4444" roughness={0.25} metalness={0.4} />
            </mesh>
            <mesh position={[-0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.06, 0.34, 4]} />
              <meshStandardMaterial color="#64748b" metalness={0.9} roughness={0.22} />
            </mesh>
            <mesh>
              <sphereGeometry args={[0.05, 12, 12]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.95} roughness={0.16} />
            </mesh>
          </group>
        </group>
      )}

      {kind === 'solenoid' && (
        <group>
          <ContactShadow sx={1.85} sz={1.1} />
          <BeveledBox args={[1.6, 0.16, 0.84]} bevel={0.025} position={[0, 0.08, 0]} color="#1e293b" roughness={0.46} metalness={0.35} />
          <mesh position={[0, 0.64, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.24, 0.24, 1.48, 24]} />
            <meshStandardMaterial color="#64748b" metalness={0.92} roughness={0.28} />
          </mesh>
          {[-0.64, 0.64].map((cx, i) => (
            <mesh key={i} position={[cx, 0.64, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.4, 0.4, 0.06, 28]} />
              <meshStandardMaterial color="#3b2618" roughness={0.56} metalness={0.1} />
            </mesh>
          ))}
          {[-0.55, -0.44, -0.33, -0.22, -0.11, 0, 0.11, 0.22, 0.33, 0.44, 0.55].map((x, i) => (
            <mesh key={i} position={[x, 0.64, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.31, 0.04, 10, 24]} />
              <meshStandardMaterial
                color="#d97706"
                emissive={liveState?.fieldActive ? '#f59e0b' : '#000'}
                emissiveIntensity={liveState?.fieldActive ? 0.5 : 0}
                metalness={0.94}
                roughness={0.2}
              />
            </mesh>
          ))}
          <MagneticFieldRings active={Boolean(liveState?.fieldActive)} scale={0.92} />
          <BananaJack position={[-0.62, 0.22, 0.36]} color="#ef4444" />
          <BananaJack position={[0.62, 0.22, 0.36]} color="#2563eb" />
        </group>
      )}

      {kind === 'electromagnet' && (
        <group>
          <ContactShadow sx={1.5} sz={1.0} />
          <BeveledBox args={[1.18, 0.16, 0.88]} bevel={0.025} position={[0, 0.08, 0]} color="#1e293b" roughness={0.48} metalness={0.3} />
          <mesh position={[0, 0.66, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.2, 1.12, 22]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.94} roughness={0.2} />
          </mesh>
          <mesh position={[0, 1.24, 0]}>
            <cylinderGeometry args={[0.32, 0.32, 0.08, 22]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.94} roughness={0.2} />
          </mesh>
          {[0.24, 0.34, 0.44, 0.54, 0.64, 0.74, 0.84, 0.94].map((y, i) => (
            <mesh key={i} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.26, 0.04, 10, 24]} />
              <meshStandardMaterial
                color="#d97706"
                emissive={liveState?.fieldActive ? '#f97316' : '#000'}
                emissiveIntensity={liveState?.fieldActive ? 0.6 : 0}
                metalness={0.93}
                roughness={0.2}
              />
            </mesh>
          ))}
          <MagneticFieldRings active={Boolean(liveState?.fieldActive)} scale={0.98} />
          <BananaJack position={[-0.46, 0.2, 0.42]} color="#ef4444" />
          <BananaJack position={[0.46, 0.2, 0.42]} color="#2563eb" />
        </group>
      )}

      {kind === 'iron_filings' && petriGeo && (
        <group>
          <ContactShadow sx={1.55} sz={1.55} />
          <mesh geometry={petriGeo} position={[0, 0.01, 0]} renderOrder={2}>
            <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.34} roughness={0.08} clearcoat={1.0} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.66, 32]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.55} />
          </mesh>
          <group ref={filingsRef} position={[0, 0.068, 0]}>
            {Array.from({ length: 28 }).map((_, i) => {
              const ring = i < 10 ? 0.22 : i < 20 ? 0.39 : 0.54;
              const angle = (i / (i < 10 ? 10 : i < 20 ? 10 : 8)) * Math.PI * 2;
              const x = Math.cos(angle) * ring;
              const z = Math.sin(angle) * ring;
              return (
                <mesh key={i} position={[x, 0, z]} rotation={[0, -angle + Math.PI / 2, 0]}>
                  <boxGeometry args={[0.11, 0.022, 0.024]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.88} roughness={0.32} />
                </mesh>
              );
            })}
          </group>
        </group>
      )}

      {kind === 'pickup_coil' && (
        <group>
          <ContactShadow sx={1.55} sz={1.05} />
          <BeveledBox args={[1.38, 0.16, 0.78]} bevel={0.025} position={[0, 0.08, 0]} color="#0f766e" roughness={0.44} metalness={0.3} />
          <mesh position={[0, 0.58, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.38, 0.095, 16, 32]} />
            <meshStandardMaterial
              color="#d97706"
              emissive={liveState?.fieldActive ? '#2dd4bf' : '#000'}
              emissiveIntensity={liveState?.fieldActive ? 0.65 : 0}
              metalness={0.94}
              roughness={0.18}
            />
          </mesh>
          <BananaJack position={[-0.52, 0.18, 0.37]} color="#ef4444" />
          <BananaJack position={[0.52, 0.18, 0.37]} color="#2563eb" />
        </group>
      )}

      {kind === 'earth_inductor' && (
        <group>
          <ContactShadow sx={1.45} sz={1.05} />
          <BeveledBox args={[1.28, 0.18, 0.84]} bevel={0.025} position={[0, 0.09, 0]} color="#1e293b" roughness={0.44} metalness={0.35} />
          {[-0.46, 0.46].map((px, i) => (
            <mesh key={i} position={[px, 0.56, 0]}>
              <cylinderGeometry args={[0.045, 0.055, 0.78, 14]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.22} />
            </mesh>
          ))}
          <group ref={earthInductorRef} position={[0, 0.82, 0]}>
            <mesh>
              <torusGeometry args={[0.38, 0.045, 12, 32]} />
              <meshStandardMaterial color="#d97706" metalness={0.93} roughness={0.18} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.03, 0.03, 0.96, 12]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.94} roughness={0.18} />
            </mesh>
          </group>
          <BananaJack position={[-0.46, 0.2, 0.36]} color="#ef4444" />
          <BananaJack position={[0.46, 0.2, 0.36]} color="#2563eb" />
        </group>
      )}

      {/* ───────── OPTICS & RENEWABLE ENERGY ───────── */}
      {kind === 'prism' && (
        <group>
          <ContactShadow sx={1.35} sz={1.35} />
          <mesh position={[0, 0.07, 0]} castShadow>
            <cylinderGeometry args={[0.58, 0.64, 0.14, 28]} />
            <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.45} />
          </mesh>
          <mesh position={[0, 0.15, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.56, 0.02, 10, 28]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
          </mesh>
          {/* Knurled locking thumbscrew on prism rotary table */}
          <mesh position={[0.62, 0.09, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.048, 0.048, 0.1, 12]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.64, 0]} castShadow>
            <cylinderGeometry args={[0.52, 0.52, 0.98, 3]} />
            <meshPhysicalMaterial
              color="#e0f2fe"
              transparent
              opacity={0.52}
              roughness={0.04}
              metalness={0.08}
              clearcoat={1.0}
              ior={1.52}
            />
          </mesh>
        </group>
      )}

      {kind === 'convex_lens' && (
        <group>
          <ContactShadow sx={1.05} sz={0.9} />
          <BeveledBox args={[0.72, 0.18, 0.44]} bevel={0.025} position={[0, 0.09, 0]} color="#1e293b" roughness={0.44} metalness={0.4} />
          {/* Optical bench brass support stem & locking collar */}
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.045, 0.055, 0.16, 14]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0.14, 0.22, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.032, 0.032, 0.12, 10]} />
            <meshStandardMaterial color="#eab308" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <torusGeometry args={[0.5, 0.042, 12, 32]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.72, 0]} scale={[1, 1, 0.28]}>
            <sphereGeometry args={[0.48, 28, 28]} />
            <meshPhysicalMaterial color="#bae6fd" transparent opacity={0.48} roughness={0.04} clearcoat={1.0} depthWrite={false} />
          </mesh>
        </group>
      )}

      {kind === 'concave_mirror' && (
        <group>
          <ContactShadow sx={1.05} sz={0.9} />
          <BeveledBox args={[0.74, 0.18, 0.46]} bevel={0.025} position={[0, 0.09, 0]} color="#1e293b" roughness={0.44} metalness={0.4} />
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.045, 0.055, 0.16, 14]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <cylinderGeometry args={[0.5, 0.5, 0.08, 32]} />
            <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.72, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.46, 0.42, 0.06, 32]} />
            <meshPhysicalMaterial color="#f8fafc" metalness={0.98} roughness={0.04} clearcoat={1.0} />
          </mesh>
        </group>
      )}

      {kind === 'diffraction_grating' && (
        <group>
          <ContactShadow sx={1.1} sz={0.8} />
          <BeveledBox args={[0.82, 0.18, 0.48]} bevel={0.025} position={[0, 0.09, 0]} color="#1e293b" roughness={0.44} />
          <BeveledBox args={[0.72, 0.96, 0.12]} bevel={0.02} position={[0, 0.66, 0]} color="#334155" metalness={0.55} roughness={0.32} />
          <mesh position={[0, 0.66, 0]}>
            <boxGeometry args={[0.5, 0.7, 0.14]} />
            <meshPhysicalMaterial color="#e0e7ff" iridescence={1.0} roughness={0.08} transparent opacity={0.72} clearcoat={1.0} />
          </mesh>
        </group>
      )}

      {kind === 'color_filter' && (
        <group>
          <ContactShadow sx={1.0} sz={0.75} />
          <BeveledBox args={[0.76, 0.18, 0.44]} bevel={0.025} position={[0, 0.09, 0]} color="#1e293b" roughness={0.44} />
          <BeveledBox args={[0.66, 0.88, 0.1]} bevel={0.02} position={[0, 0.62, 0]} color="#334155" metalness={0.55} roughness={0.32} />
          <mesh position={[0, 0.62, 0]}>
            <boxGeometry args={[0.48, 0.68, 0.12]} />
            <meshPhysicalMaterial
              color={value === 1 ? '#ef4444' : value === 2 ? '#22c55e' : '#6366f1'}
              transparent
              opacity={0.72}
              roughness={0.06}
              clearcoat={1.0}
            />
          </mesh>
        </group>
      )}

      {kind === 'laser_pointer' && (
        <group>
          <ContactShadow sx={1.45} sz={0.75} />
          <BeveledBox args={[0.66, 0.26, 0.48]} bevel={0.025} position={[0, 0.13, 0]} color="#1e293b" roughness={0.44} metalness={0.45} />
          <mesh position={[0, 0.48, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.105, 0.105, 1.06, 22]} />
            <meshStandardMaterial color="#334155" metalness={0.92} roughness={0.22} />
          </mesh>
          {/* Heat-sink cooling fin collars & rear switch cap */}
          {[0.18, 0.28, 0.38].map((fx, i) => (
            <mesh key={i} position={[fx, 0.48, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.115, 0.014, 8, 22]} />
              <meshStandardMaterial color="#64748b" metalness={0.92} roughness={0.2} />
            </mesh>
          ))}
          <mesh position={[-0.56, 0.48, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.075, 0.095, 0.1, 16]} />
            <meshStandardMaterial color={value > 0 ? '#22c55e' : '#ef4444'} roughness={0.3} />
          </mesh>
          <mesh position={[0.54, 0.48, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.085, 0.105, 0.12, 20]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0.61, 0.48, 0]}>
            <sphereGeometry args={[0.036, 12, 12]} />
            <meshBasicMaterial color={value > 0 ? '#ef4444' : '#450a0a'} />
          </mesh>
          {value > 0 && running && (
            <mesh position={[2.25, 0.48, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.022, 0.022, 3.3, 10]} />
              <meshBasicMaterial color="#ef4444" transparent opacity={0.85} />
            </mesh>
          )}
        </group>
      )}

      {kind === 'polarizer' && (
        <group>
          <ContactShadow sx={1.1} sz={0.8} />
          <BeveledBox args={[0.76, 0.18, 0.46]} bevel={0.025} position={[0, 0.09, 0]} color="#1e293b" roughness={0.44} metalness={0.4} />
          <group position={[0, 0.72, 0]} rotation={[0, 0, THREE.MathUtils.degToRad(value)]}>
            <mesh>
              <torusGeometry args={[0.5, 0.045, 12, 32]} />
              <meshStandardMaterial color="#475569" metalness={0.88} roughness={0.26} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.48, 0.48, 0.04, 32]} />
              <meshPhysicalMaterial color="#065f46" transparent opacity={0.62} roughness={0.12} clearcoat={0.9} depthWrite={false} />
            </mesh>
            <mesh position={[0, 0.56, 0]}>
              <boxGeometry args={[0.06, 0.12, 0.06]} />
              <meshStandardMaterial color="#facc15" />
            </mesh>
          </group>
        </group>
      )}

      {kind === 'solar_panel' && solarTex && (
        <group>
          <ContactShadow sx={1.7} sz={1.35} />
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.32, 0.36, 0.1, 24]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.38, 0]}>
            <cylinderGeometry args={[0.075, 0.11, 0.68, 16]} />
            <meshStandardMaterial color="#64748b" metalness={0.88} roughness={0.26} />
          </mesh>
          {/* Rear angled tilt support strut */}
          <mesh position={[0, 0.46, -0.22]} rotation={[0.55, 0, 0]}>
            <cylinderGeometry args={[0.032, 0.038, 0.58, 12]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.24} />
          </mesh>
          <group position={[0, 0.78, 0]} rotation={[0.45, 0, 0]}>
            <BeveledBox args={[1.64, 0.09, 1.14]} bevel={0.02} position={[0, 0, 0]} color="#cbd5e1" metalness={0.9} roughness={0.24} />
            {/* Rear diode junction box */}
            <mesh position={[0, -0.07, -0.22]}>
              <boxGeometry args={[0.34, 0.08, 0.24]} />
              <meshStandardMaterial color="#0f172a" roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[1.5, 1.0]} />
              <meshPhysicalMaterial
                map={solarTex}
                emissive="#0284c7"
                emissiveIntensity={running ? (value / 100) * 0.65 : 0.06}
                metalness={0.6}
                roughness={0.16}
                clearcoat={0.95}
              />
            </mesh>
          </group>
          <BananaJack position={[-0.45, 0.16, 0.45]} color="#ef4444" />
          <BananaJack position={[0.45, 0.16, 0.45]} color="#2563eb" />
        </group>
      )}

      {kind === 'wind_turbine' && (
        <group>
          <ContactShadow sx={1.25} sz={1.25} />
          <mesh position={[0, 0.08, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.48, 0.14, 28]} />
            <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.94, -0.08]} castShadow>
            <cylinderGeometry args={[0.068, 0.14, 1.82, 20]} />
            <meshPhysicalMaterial color="#e2e8f0" roughness={0.24} clearcoat={0.55} />
          </mesh>
          <mesh position={[0, 1.84, -0.08]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.1, 0.12, 0.36, 18]} />
            <meshPhysicalMaterial color="#f8fafc" roughness={0.22} clearcoat={0.6} />
          </mesh>
          {/* Aerodynamic tail stabilizer vane */}
          <mesh position={[0, 1.94, -0.28]}>
            <boxGeometry args={[0.03, 0.22, 0.2]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.3} />
          </mesh>
          <group ref={turbineRef} position={[0, 1.84, 0.12]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.1, 0.2, 18]} />
              <meshPhysicalMaterial color="#e2e8f0" roughness={0.2} clearcoat={0.7} />
            </mesh>
            {[0, 1, 2].map((b) => (
              <group key={b} rotation={[0, 0, (b * Math.PI * 2) / 3]}>
                <mesh position={[0, 0.44, 0]} rotation={[0, 0.2, 0]}>
                  <boxGeometry args={[0.088, 0.84, 0.025]} />
                  <meshPhysicalMaterial color="#f8fafc" roughness={0.2} clearcoat={0.65} />
                </mesh>
              </group>
            ))}
          </group>
          <BananaJack position={[-0.3, 0.16, 0.26]} color="#ef4444" />
          <BananaJack position={[0.3, 0.16, 0.26]} color="#2563eb" />
        </group>
      )}

      {kind === 'pith_balls' && (
        <group>
          <ContactShadow sx={1.15} sz={0.85} />
          <BeveledBox args={[0.96, 0.14, 0.64]} bevel={0.025} position={[0, 0.07, 0]} color="#3b2618" roughness={0.55} />
          <mesh position={[-0.34, 0.8, 0]} castShadow>
            <cylinderGeometry args={[0.04, 0.045, 1.38, 14]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.22} />
          </mesh>
          <mesh position={[0.02, 1.46, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.032, 0.032, 0.82, 12]} />
            <meshStandardMaterial color="#d4a020" metalness={0.92} roughness={0.2} />
          </mesh>
          {/* Brass suspension eyelet ring */}
          <mesh position={[0.14, 1.44, 0]}>
            <torusGeometry args={[0.044, 0.012, 8, 18]} />
            <meshStandardMaterial color="#eab308" metalness={0.94} roughness={0.18} />
          </mesh>
          {[-1, 1].map((side) => {
            const deg = liveState?.leafAngleDeg ?? value;
            const ang = THREE.MathUtils.degToRad(Math.max(4, Math.min(48, deg))) * side;
            return (
              <group key={side} position={[0.14, 1.44, 0]} rotation={[0, 0, ang]}>
                <mesh position={[0, -0.38, 0]}>
                  <cylinderGeometry args={[0.009, 0.009, 0.76, 6]} />
                  <meshStandardMaterial color="#cbd5e1" />
                </mesh>
                <mesh position={[0, -0.8, 0]} castShadow>
                  <sphereGeometry args={[0.11, 20, 20]} />
                  <meshStandardMaterial color="#fef08a" roughness={0.62} />
                </mesh>
              </group>
            );
          })}
        </group>
      )}

      {kind === 'dielectric_slab' && (
        <group>
          <ContactShadow sx={1.1} sz={0.75} />
          <BeveledBox args={[0.88, 0.14, 0.54]} bevel={0.02} position={[0, 0.07, 0]} color="#1e293b" roughness={0.44} />
          <mesh position={[0, 0.62, 0]} castShadow>
            <boxGeometry args={[0.72, 0.92, 0.18]} />
            <meshPhysicalMaterial
              color="#38bdf8"
              transparent
              opacity={0.62}
              roughness={0.08}
              clearcoat={1.0}
              ior={1.55}
            />
          </mesh>
          <LabelPlate text={`عازل k=${value}`} bg="#082f49" fg="#bae6fd" size={[0.7, 0.22]} position={[0, 0.62, 0.11]} />
        </group>
      )}

      {kind === 'eddy_pendulum' && (
        <group>
          <ContactShadow sx={1.4} sz={1.0} />
          <BeveledBox args={[1.3, 0.16, 0.84]} bevel={0.025} position={[0, 0.08, 0]} color="#1e293b" roughness={0.46} />
          {[-0.45, 0.45].map((px, i) => (
            <mesh key={i} position={[px, 0.82, -0.22]} castShadow>
              <cylinderGeometry args={[0.04, 0.045, 1.38, 12]} />
              <meshStandardMaterial color="#64748b" metalness={0.86} roughness={0.25} />
            </mesh>
          ))}
          <mesh position={[0, 1.48, -0.22]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.038, 0.038, 1.04, 12]} />
            <meshStandardMaterial color="#d4a020" metalness={0.92} roughness={0.2} />
          </mesh>
          <group ref={eddyPendulumRef} position={[0, 1.48, -0.22]}>
            <mesh position={[0, -0.45, 0]}>
              <cylinderGeometry args={[0.022, 0.022, 0.88, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[0, -0.92, 0]} castShadow>
              <boxGeometry args={[0.54, 0.42, 0.05]} />
              <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.22} />
            </mesh>
            {value === 0 &&
              [-0.16, 0, 0.16].map((sx, idx) => (
                <mesh key={idx} position={[sx, -0.96, 0]}>
                  <boxGeometry args={[0.04, 0.34, 0.06]} />
                  <meshStandardMaterial color="#0f172a" />
                </mesh>
              ))}
          </group>
        </group>
      )}

      {kind === 'young_slit_screen' && (
        <group>
          <ContactShadow sx={1.45} sz={0.9} />
          <BeveledBox args={[1.38, 0.14, 0.72]} bevel={0.025} position={[0, 0.07, 0]} color="#1e293b" roughness={0.44} />
          <mesh position={[-0.36, 0.74, 0]} castShadow>
            <boxGeometry args={[0.08, 1.15, 0.62]} />
            <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[-0.36, 0.74, 0]}>
            <boxGeometry args={[0.09, 0.56, 0.05]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          <mesh position={[0.46, 0.74, 0]} castShadow>
            <boxGeometry args={[0.08, 1.15, 0.68]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} />
          </mesh>
          {[-0.22, -0.11, 0, 0.11, 0.22].map((fz, i) => (
            <mesh key={i} position={[0.41, 0.74, fz]}>
              <boxGeometry args={[0.02, 0.85, 0.04]} />
              <meshBasicMaterial color={i === 2 ? '#ef4444' : '#f87171'} transparent opacity={i === 2 ? 0.95 : 0.6} />
            </mesh>
          ))}
        </group>
      )}

      {kind === 'photoelectric_cell' && (
        <group>
          <ContactShadow sx={1.4} sz={0.95} />
          <BeveledBox args={[1.28, 0.2, 0.78]} bevel={0.025} position={[0, 0.1, 0]} color="#1e293b" roughness={0.46} />
          <mesh position={[0, 0.64, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={2}>
            <cylinderGeometry args={[0.36, 0.36, 0.98, 28]} />
            <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.28} roughness={0.06} clearcoat={1.0} depthWrite={false} />
          </mesh>
          <mesh position={[-0.26, 0.64, 0]} rotation={[0, Math.PI / 2, 0]}>
            <cylinderGeometry args={[0.24, 0.24, 0.05, 18, 1, false, -0.9, 1.8]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.92} roughness={0.2} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0.28, 0.64, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.04, 0.04, 0.34, 14]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
          </mesh>
          <BananaJack position={[-0.46, 0.18, 0.35]} color="#2563eb" />
          <BananaJack position={[0.46, 0.18, 0.35]} color="#ef4444" />
        </group>
      )}

      {kind === 'npn_transistor' && (
        <group>
          <ContactShadow sx={1.25} sz={0.9} />
          <BeveledBox args={[1.18, 0.18, 0.74]} bevel={0.025} position={[0, 0.09, 0]} color="#1e293b" roughness={0.46} />
          {[-0.24, 0, 0.24].map((lx, idx) => (
            <mesh key={idx} position={[lx, 0.32, 0]}>
              <cylinderGeometry args={[0.028, 0.028, 0.38, 12]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.94} roughness={0.18} />
            </mesh>
          ))}
          <mesh position={[0, 0.64, 0]} castShadow>
            <cylinderGeometry args={[0.28, 0.28, 0.38, 22, 1, false, 0, Math.PI * 1.4]} />
            <meshPhysicalMaterial color="#0f172a" roughness={0.28} clearcoat={0.7} />
          </mesh>
          <LabelPlate text="NPN · E-B-C" bg="#0f172a" fg="#60a5fa" size={[0.88, 0.22]} position={[0, 0.64, 0.22]} />
          <BananaJack position={[-0.46, 0.18, 0.32]} color="#ef4444" />
          <BananaJack position={[0.46, 0.18, 0.32]} color="#2563eb" />
        </group>
      )}

      {kind === 'spectrum_tube' && (
        <group>
          <ContactShadow sx={1.55} sz={0.85} />
          <BeveledBox args={[1.45, 0.18, 0.72]} bevel={0.025} position={[0, 0.09, 0]} color="#1e293b" roughness={0.46} />
          {[-0.54, 0.54].map((cx, i) => (
            <mesh key={i} position={[cx, 0.44, 0]}>
              <cylinderGeometry args={[0.14, 0.16, 0.56, 18]} />
              <meshStandardMaterial color="#64748b" metalness={0.88} roughness={0.22} />
            </mesh>
          ))}
          <mesh position={[0, 0.54, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.13, 0.13, 1.06, 20]} />
            <meshPhysicalMaterial
              color="#ddd6fe"
              emissive="#8b5cf6"
              emissiveIntensity={running ? Math.max(0.35, value / 85) : 0.08}
              transparent
              opacity={0.84}
              roughness={0.12}
            />
          </mesh>
          <BananaJack position={[-0.55, 0.18, 0.3]} color="#ef4444" />
          <BananaJack position={[0.55, 0.18, 0.3]} color="#2563eb" />
        </group>
      )}

      {kind === 'geiger_counter' && (
        <group>
          <ContactShadow sx={1.7} sz={1.35} />
          <RubberFeet w={1.32} d={1.0} />
          <BeveledBox args={[1.38, 0.94, 1.02]} bevel={0.04} position={[0, 0.5, 0]} color="#1e293b" roughness={0.36} metalness={0.42} />
          <BeveledBox args={[1.22, 0.16, 0.08]} bevel={0.015} position={[0, 0.96, 0.44]} color="#eab308" roughness={0.28} />
          <DigitalScreen
            title="GEIGER-MULLER"
            valueText={liveState?.displayValue ?? (running ? `${Math.round(value)} CPM` : '0 CPM')}
            subtitle={liveState?.displaySub ?? 'α · β · γ'}
            accent={liveState?.displayAccent ?? '#facc15'}
            size={[1.08, 0.44]}
            position={[0, 0.62, 0.52]}
          />
          {/* Geiger-Muller tube wand + coiled cable & brass endcap */}
          <mesh position={[0.88, 0.36, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.14, 0.14, 0.64, 18]} />
            <meshStandardMaterial color="#475569" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[1.21, 0.36, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.15, 0.15, 0.06, 18]} />
            <meshStandardMaterial color="#d4a020" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0.64, 0.36, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[0.075, 0.02, 8, 16]} />
            <meshStandardMaterial color="#111827" roughness={0.7} />
          </mesh>
          <BananaJack position={[-0.44, 0.22, 0.52]} color="#ef4444" />
          <BananaJack position={[0.44, 0.22, 0.52]} color="#2563eb" />
        </group>
      )}

      {kind === 'radiation_shield' && (
        <group>
          <ContactShadow sx={1.1} sz={0.85} />
          <BeveledBox args={[0.92, 0.16, 0.64]} bevel={0.025} position={[0, 0.08, 0]} color="#1e293b" roughness={0.46} />
          <mesh position={[0, 0.66, 0]} castShadow>
            <boxGeometry args={[value === 1 ? 0.05 : value === 2 ? 0.1 : 0.22, 1.0, 0.72]} />
            <meshStandardMaterial
              color={value === 1 ? '#f8fafc' : value === 2 ? '#cbd5e1' : '#334155'}
              metalness={value === 1 ? 0.05 : 0.85}
              roughness={value === 1 ? 0.8 : 0.28}
            />
          </mesh>
          <LabelPlate
            text={value === 1 ? 'ورق (يوقف α)' : value === 2 ? 'ألمنيوم (α+β)' : 'رصاص (γ)'}
            bg="#0f172a"
            fg="#e2e8f0"
            size={[0.84, 0.22]}
            position={[0, 1.24, 0]}
          />
        </group>
      )}

      {kind === 'radioactive_source' && (
        <group>
          <ContactShadow sx={1.15} sz={1.15} />
          <mesh position={[0, 0.28, 0]} castShadow>
            <cylinderGeometry args={[0.38, 0.44, 0.54, 24]} />
            <meshStandardMaterial color="#334155" metalness={0.86} roughness={0.28} />
          </mesh>
          {/* Bolted lead shielding collar */}
          <mesh position={[0, 0.54, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.36, 0.032, 10, 24]} />
            <meshStandardMaterial color="#64748b" metalness={0.9} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.58, 0]}>
            <cylinderGeometry args={[0.32, 0.34, 0.08, 24]} />
            <meshStandardMaterial color="#eab308" roughness={0.28} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0.66, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.12, 18]} />
            <meshStandardMaterial color="#facc15" emissive="#eab308" emissiveIntensity={0.65} />
          </mesh>
          <LabelPlate
            text={value === 1 ? 'مصدر α' : value === 2 ? 'مصدر β' : 'مصدر γ'}
            bg="#422006"
            fg="#fde047"
            size={[0.68, 0.22]}
            position={[0, 0.92, 0]}
          />
        </group>
      )}

      {kind === 'hydro_turbine' && (
        <group>
          <ContactShadow sx={1.35} sz={1.2} />
          <BeveledBox args={[1.15, 0.18, 0.92]} bevel={0.025} position={[0, 0.09, 0]} color="#0f172a" roughness={0.44} />
          {/* Side bearing stanchions */}
          {[-0.22, 0.22].map((pz, i) => (
            <mesh key={i} position={[0, 0.48, pz]}>
              <boxGeometry args={[0.14, 0.68, 0.06]} />
              <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.26} />
            </mesh>
          ))}
          {/* Transparent intake sluice nozzle */}
          <mesh position={[-0.48, 1.04, 0]} rotation={[0, 0, -0.5]}>
            <cylinderGeometry args={[0.08, 0.12, 0.42, 16]} />
            <meshPhysicalMaterial color="#7dd3fc" transparent opacity={0.55} roughness={0.1} clearcoat={0.9} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.42, 0.44, 0.14, 24]} />
            <meshPhysicalMaterial color="#0284c7" transparent opacity={0.62} roughness={0.1} clearcoat={0.9} />
          </mesh>
          <group ref={hydroWheelRef} position={[0, 0.78, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.16, 0.16, 0.22, 18]} />
              <meshStandardMaterial color="#d4a020" metalness={0.92} roughness={0.2} />
            </mesh>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <mesh
                key={i}
                position={[Math.cos((i * Math.PI) / 3) * 0.36, Math.sin((i * Math.PI) / 3) * 0.36, 0]}
                rotation={[0, 0, (i * Math.PI) / 3]}
              >
                <boxGeometry args={[0.32, 0.12, 0.24]} />
                <meshStandardMaterial color="#38bdf8" metalness={0.5} roughness={0.28} />
              </mesh>
            ))}
          </group>
          <BananaJack position={[-0.36, 0.18, 0.32]} color="#ef4444" />
          <BananaJack position={[0.36, 0.18, 0.32]} color="#2563eb" />
        </group>
      )}

      {/* Embedded +/- and toggle controls anchored directly inside the 3D instrument */}
      {!showTerminals && onAdjustValue && (isToggleKind || hasStepperRange) && (
        <Html
          position={controlAnchor}
          center
          zIndexRange={[16, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div
            dir="rtl"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className={`pointer-events-auto flex items-center gap-0.5 rounded-lg border px-1 py-0.5 shadow-lg select-none ${
              selected
                ? 'border-amber-400 bg-[#071429]/95'
                : 'border-sky-400/55 bg-[#061020]/92 hover:border-sky-300'
            }`}
          >
            {kind === 'switch_3way' ? (
              <div className="flex items-center gap-0.5">
                {(
                  [
                    [1, 'شحن'],
                    [0, '0'],
                    [-1, 'تفريغ'],
                  ] as const
                ).map(([v, lbl]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => onAdjustValue(v)}
                    className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold whitespace-nowrap transition ${
                      value === v
                        ? v === 0
                          ? 'bg-red-500 text-white'
                          : v < 0
                            ? 'bg-amber-500 text-[#061020]'
                            : 'bg-emerald-500 text-[#061020]'
                        : 'text-sky-200 hover:bg-[#142d54]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            ) : isToggleKind ? (
              <button
                type="button"
                onClick={() => onAdjustValue(value > 0 ? 0 : 1)}
                className={`rounded px-2 py-0.5 text-[10px] font-extrabold whitespace-nowrap transition ${
                  value > 0
                    ? 'bg-emerald-500 text-[#061020]'
                    : 'bg-red-500/85 text-white hover:bg-red-500'
                }`}
              >
                {kind === 'pn_diode'
                  ? value > 0
                    ? 'أمامي'
                    : 'عكسي'
                  : value > 0
                    ? 'شغّال'
                    : 'مطفأ'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.max(
                      spec.minValue,
                      Number((value - spec.stepValue).toFixed(2))
                    );
                    onAdjustValue(next);
                  }}
                  disabled={value <= spec.minValue}
                  className="flex h-5 w-5 items-center justify-center rounded bg-[#10254a] text-xs font-black text-sky-200 hover:bg-[#2563eb] hover:text-white disabled:opacity-35"
                  title={`إنقاص ${spec.shortLabel}`}
                >
                  −
                </button>
                <span className="min-w-[38px] px-1 text-center font-mono-num text-[10px] font-extrabold text-sky-100 whitespace-nowrap">
                  {formatEmbeddedValue(value)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const next = Math.min(
                      spec.maxValue,
                      Number((value + spec.stepValue).toFixed(2))
                    );
                    onAdjustValue(next);
                  }}
                  disabled={value >= spec.maxValue}
                  className="flex h-5 w-5 items-center justify-center rounded bg-[#10254a] text-xs font-black text-sky-200 hover:bg-[#2563eb] hover:text-white disabled:opacity-35"
                  title={`زيادة ${spec.shortLabel}`}
                >
                  +
                </button>
              </>
            )}
          </div>
        </Html>
      )}
    </group>
  );
};
