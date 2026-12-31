import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  GripHorizontal,
  Hand,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
  Activity,
  BookOpen,
  LayoutGrid,
  Sparkles,
} from 'lucide-react';
import { EXPERIMENTS_LIST, ExperimentCardData, SimulationMode } from '../data/experiments';
import { GRADE6_ACTIVITIES } from '../data/grade6Curriculum';
import {
  calculateAcImpedance,
  calculateCoulombForce,
  calculateFaradayInduction,
  calculatePhotoelectricRealtime,
  calculateRcState,
  calculateTransformerRealtime,
  calculateTroposphereConditions,
  simulateOhmsLawCircuit,
} from '../engine/physicsEngine';
import { useVoiceNarration } from '../hooks/useVoiceNarration';
import { CurriculumGrade } from '../services/storage';
import { LabSimState, LabWorkbench3D } from './lab3d/LabWorkbench3D';
import { SchematicView } from './lab3d/SchematicView';
import { ModularBenchR3F } from './lab3d/r3f/ModularBenchR3F';
import { PlacedInstrument } from './lab3d/r3f/workbenchCatalog';
import { SmartLabToolsDrawer } from './SmartLabToolsDrawer';

export type DeviceMode = 'desktop' | 'smartboard' | 'mobile';

interface VirtualLabViewProps {
  activeExperimentId: string;
  onSelectExperiment: (id: string) => void;
  deviceMode: DeviceMode;
  grade: CurriculumGrade;
  completedIds: string[];
  onMarkComplete: (id: string) => void;
  onOpenExperimentCard: (exp: ExperimentCardData) => void;
  onAskTutor: (prompt: string, title: string, details: string) => void;
  onContextChange?: (title: string, details: string) => void;
  launchSeq?: number;
  theme?: 'light' | 'dark';
}

const INITIAL_SIM_STATE: LabSimState = {
  rcVoltage: 10,
  rcResistanceKOhm: 10,
  rcCapacitanceUf: 47,
  rcSwitch: 'off',
  rcVc: 1.02,
  rcCurrentMa: 0,
  rcTime: 1.07,

  chargeMethod: 'induction',
  chargeProgress: 0.45,
  grounded: false,
  rodPolarity: 'negative',
  electroscopeBaseCharge: 'neutral',
  q1Uc: 4,
  q2Uc: -6,
  distanceCm: 10,
  showFieldLines: true,

  magnetStrength: 1.0,
  showIronFilings: true,
  barrierType: 'none',

  circuitMode: 'series',
  circuitVoltage: 12,
  r1Ohm: 4,
  r2Ohm: 8,
  switchClosed: true,
  wrongAmmeterParallel: false,

  cellType: 'lemon',
  acidConcentration: 0.85,

  mainsAppliances: { heater: true, iron: false, washer: false, lamp: true, fan: true },
  fuseLimitA: 10,
  fuseBlown: false,

  emCurrentA: 2.5,
  emTurns: 120,
  emReversed: false,
  genType: 'ac',
  genSpeedRpm: 120,
  trSourceType: 'ac',
  trN1: 500,
  trN2: 1000,
  trV1: 220,
  trEfficiency: 95,

  energySource: 'solar',
  sunIntensity: 80,
  windSpeedMs: 7.5,
  waterHeadM: 55,
  altitudeKm: 25,
  waveType: 'sky',
  isRunning: true,

  eddyPlateType: 'solid',
  acFreqHz: 50,
  inductorCoreIn: true,
  opticsSlitMm: 0.4,
  opticsAngleDeg: 30,
  opticsWavelengthNm: 632,
  stoppingVoltage: 0.5,
  diodeBias: 'forward',
  transistorIbUa: 40,
  laserPumpPct: 85,
  radiationShield: 'none',
};

const ACTIVITY_PRESETS: Record<string, Partial<LabSimState>> = {
  // Grade 3 - Chapters 1 to 5
  ch1_charges_attraction_repulsion: { chargeMethod: 'friction', rodPolarity: 'negative', q1Uc: -5, q2Uc: -5, chargeProgress: 0.45 },
  electrostatics_charging: { chargeMethod: 'induction', rodPolarity: 'negative' },
  electroscope_lab: { chargeMethod: 'contact', rodPolarity: 'negative', electroscopeBaseCharge: 'neutral' },
  ch1_electroscope_induction: { chargeMethod: 'induction', rodPolarity: 'positive', electroscopeBaseCharge: 'neutral', grounded: false },
  ch2_magnetic_poles_force: { barrierType: 'none', showIronFilings: false },
  magnetism_field: { barrierType: 'none', showIronFilings: true },
  ch2_field_through_body: { barrierType: 'hand', showIronFilings: false, magnetStrength: 1.2 },
  ch2_field_through_materials: { barrierType: 'cardboard', showIronFilings: true },
  ch3_ammeter_current: { circuitMode: 'single', circuitVoltage: 6, r1Ohm: 4 },
  ch3_voltmeter_potential: { circuitMode: 'single', circuitVoltage: 6, r1Ohm: 6 },
  circuit_ohms_law: { circuitMode: 'single', circuitVoltage: 12, r1Ohm: 6 },
  ch3_resistance_length: { circuitMode: 'single', circuitVoltage: 9, r1Ohm: 10 },
  ch3_resistance_area: { circuitMode: 'parallel', circuitVoltage: 9, r1Ohm: 8, r2Ohm: 8 },
  ch3_series_bulbs: { circuitMode: 'series', circuitVoltage: 12, r1Ohm: 6, r2Ohm: 6 },
  ch3_parallel_bulbs: { circuitMode: 'parallel', circuitVoltage: 12, r1Ohm: 6, r2Ohm: 6 },
  battery_lemon_cell: { cellType: 'lemon', acidConcentration: 0.85 },
  ch4_simple_galvanic_cell: { cellType: 'voltaic', acidConcentration: 0.9 },
  power_safety_lab: { circuitVoltage: 6, mainsAppliances: { heater: false, iron: false, washer: false, lamp: true, fan: false } },
  ch5_home_appliances_power: { mainsAppliances: { heater: true, iron: true, washer: true, lamp: true, fan: true }, fuseLimitA: 10 },

  // Grade 3 - Chapters 6 to 9
  electromagnetism_oersted: { emCurrentA: 3.5, emTurns: 80, emReversed: false },
  ch6_straight_wire_field: { emCurrentA: 4.0, emTurns: 40, emReversed: false },
  ch6_circular_loop_field: { emCurrentA: 4.5, emTurns: 120, emReversed: false },
  ch6_induced_current_wire: { genType: 'ac', genSpeedRpm: 120, isRunning: true },
  electromagnetic_induction: { genType: 'ac', genSpeedRpm: 180, isRunning: true },
  transformer_lab: { trSourceType: 'ac', trV1: 220, trN1: 500, trN2: 1000, isRunning: true },
  energy_sources_lab: { energySource: 'solar', sunIntensity: 85, windSpeedMs: 7.5, waterHeadM: 60, isRunning: true },
  atmosphere_waves_lab: { altitudeKm: 25, waveType: 'sky' },

  // Grade 6 - Chapters 1 to 9
  g6_cap_dielectric: { rcVoltage: 12, rcResistanceKOhm: 2, rcCapacitanceUf: 470, rcSwitch: 'charge' },
  g6_cap_area: { rcVoltage: 12, rcResistanceKOhm: 2, rcCapacitanceUf: 680, rcSwitch: 'charge' },
  g6_cap_distance: { rcVoltage: 12, rcResistanceKOhm: 2, rcCapacitanceUf: 1000, rcSwitch: 'charge' },
  g6_rc_charge: { rcVoltage: 12, rcResistanceKOhm: 4, rcCapacitanceUf: 470, rcSwitch: 'charge', rcVc: 0 },
  g6_rc_discharge: { rcVoltage: 12, rcResistanceKOhm: 4, rcCapacitanceUf: 470, rcSwitch: 'discharge', rcVc: 12 },
  g6_faraday_induction: { genType: 'ac', genSpeedRpm: 160, isRunning: true },
  g6_eddy_currents: { eddyPlateType: 'solid', magnetStrength: 1.4, isRunning: true },
  g6_self_induction: { switchClosed: true, isRunning: true },
  g6_ac_xl_freq: { acFreqHz: 50, inductorCoreIn: false, isRunning: true },
  g6_ac_xl_inductance: { acFreqHz: 50, inductorCoreIn: true, isRunning: true },
  g6_ac_xc_freq: { rcVoltage: 12, rcResistanceKOhm: 2, rcCapacitanceUf: 330, rcSwitch: 'charge' },
  g6_ac_xc_cap: { rcVoltage: 12, rcResistanceKOhm: 2, rcCapacitanceUf: 680, rcSwitch: 'charge' },
  g6_hertz_waves: { opticsAngleDeg: 0, isRunning: true },
  g6_wave_interference: { opticsWavelengthNm: 580, opticsSlitMm: 0.5, isRunning: true },
  g6_young_slits: { opticsWavelengthNm: 632, opticsSlitMm: 0.4, isRunning: true },
  g6_diffraction: { opticsWavelengthNm: 532, opticsSlitMm: 0.3, isRunning: true },
  g6_wave_polarization: { opticsAngleDeg: 0, opticsWavelengthNm: 589, isRunning: true },
  g6_polarization: { opticsAngleDeg: 30, opticsWavelengthNm: 589, isRunning: true },
  g6_polarizer_intensity: { opticsAngleDeg: 45, opticsWavelengthNm: 589, isRunning: true },
  g6_brewster: { opticsAngleDeg: 56, opticsWavelengthNm: 589, isRunning: true },
  g6_photoelectric: { opticsWavelengthNm: 360, stoppingVoltage: 0.5, sunIntensity: 90, isRunning: true },
  g6_heisenberg: { opticsWavelengthNm: 480, opticsSlitMm: 0.4, isRunning: true },
  g6_pn_diode: { diodeBias: 'forward', isRunning: true },
  g6_transistor: { transistorIbUa: 40, isRunning: true },
  g6_atomic_spectra: { laserPumpPct: 80, isRunning: true },
  g6_laser_principle: { laserPumpPct: 85, isRunning: true },
  g6_nuclear_decay: { radiationShield: 'none', isRunning: true },
};

function getActivityPreset(expId: string): LabSimState {
  const override = ACTIVITY_PRESETS[expId];
  return override ? { ...INITIAL_SIM_STATE, ...override } : INITIAL_SIM_STATE;
}

export const VirtualLabView: React.FC<VirtualLabViewProps> = ({
  activeExperimentId,
  onSelectExperiment,
  deviceMode,
  grade,
  completedIds,
  onMarkComplete,
  onOpenExperimentCard,
  onAskTutor,
  onContextChange,
  launchSeq = 0,
  theme = 'dark',
}) => {
  const isLight = theme === 'light';
  const voice = useVoiceNarration();

  const sourceExperiments = useMemo(
    () => (grade === 'grade6' ? GRADE6_ACTIVITIES : EXPERIMENTS_LIST),
    [grade]
  );

  const activeExp = useMemo(
    () => sourceExperiments.find((e) => e.id === activeExperimentId) || sourceExperiments[0],
    [sourceExperiments, activeExperimentId]
  );

  useEffect(() => {
    if (!sourceExperiments.some((e) => e.id === activeExperimentId)) {
      onSelectExperiment(sourceExperiments[0].id);
    }
  }, [grade, sourceExperiments, activeExperimentId, onSelectExperiment]);

  const [viewTab, setViewTab] = useState<'r3f' | '3d' | 'schematic'>('r3f');
  const [placedItems, setPlacedItems] = useState<PlacedInstrument[]>([]);
  const [simState, setSimState] = useState<LabSimState>(INITIAL_SIM_STATE);
  const [rcHistory, setRcHistory] = useState<{ t: number; v: number }[]>([{ t: 0, v: 0 }]);
  const [dragEnabled, setDragEnabled] = useState(false);
  const [inspectedTag, setInspectedTag] = useState<string | null>(null);
  const [expPickerOpen, setExpPickerOpen] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [telemetryPos, setTelemetryPos] = useState({ x: 0, y: 0 });
  const telemetryDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [showStepsDrawer, setShowStepsDrawer] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [flowSpeedMult, setFlowSpeedMult] = useState(1);
  const [cameraResetSignal, setCameraResetSignal] = useState(0);
  const [cameraView, setCameraView] = useState<'overhead' | 'top' | 'angle'>('overhead');
  const [zoomSignal, setZoomSignal] = useState({ delta: 0, seq: 0 });
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const vStartRef = useRef<number>(0);
  const tModeRef = useRef<number>(0);

  // Sync canvas dimensions and allow Escape key exit in Projector / Fullscreen mode
  useEffect(() => {
    const id = window.setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 60);
    if (!fullscreen) return () => window.clearTimeout(id);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [fullscreen]);

  // When an experiment is launched from ExperimentsView, jump directly to its 3D simulation
  useEffect(() => {
    if (launchSeq > 0) {
      setViewTab('3d');
      setExpPickerOpen(false);
    }
  }, [launchSeq]);

  const isSmart = deviceMode === 'smartboard';
  const isMobile = deviceMode === 'mobile';

  const activeExpIdRef = useRef<string>(activeExperimentId);

  // Strictly reset simulation state whenever switching experiments so data never leaks or mixes
  useEffect(() => {
    activeExpIdRef.current = activeExperimentId;
    vStartRef.current = 0;
    tModeRef.current = 0;
    setRcHistory([{ t: 0, v: 0 }]);
    setDragEnabled(false);
    setInspectedTag(null);
    setExpPickerOpen(false);
    setSimState(getActivityPreset(activeExperimentId));
  }, [activeExperimentId]);

  const [selectedLabChapter, setSelectedLabChapter] = useState<number>(() => activeExp.chapterId);

  const stepExperiment = (delta: number) => {
    const idx = sourceExperiments.findIndex((e) => e.id === activeExp.id);
    if (idx < 0 || sourceExperiments.length === 0) return;
    const nextIdx = (idx + delta + sourceExperiments.length) % sourceExperiments.length;
    onSelectExperiment(sourceExperiments[nextIdx].id);
    if (viewTab === 'r3f') setViewTab('3d');
  };

  const handleTelemetryDragStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    telemetryDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: telemetryPos.x,
      origY: telemetryPos.y,
    };
  };

  const handleTelemetryDragMove = (e: React.PointerEvent) => {
    const d = telemetryDragRef.current;
    if (!d) return;
    const dx = Math.max(-180, Math.min(180, d.origX + (e.clientX - d.startX)));
    const dy = Math.max(-24, Math.min(240, d.origY + (e.clientY - d.startY)));
    setTelemetryPos({ x: dx, y: dy });
  };

  const handleTelemetryDragEnd = () => {
    telemetryDragRef.current = null;
  };

  useEffect(() => {
    setSelectedLabChapter(activeExp.chapterId);
  }, [activeExp.chapterId]);

  const chapterExperiments = useMemo(
    () => sourceExperiments.filter((e) => e.chapterId === selectedLabChapter),
    [sourceExperiments, selectedLabChapter]
  );

  // Sync fuse trip when mains current exceeds limit
  useEffect(() => {
    if (activeExp.simMode !== 'power_safety_lab') return;
    const totalW =
      (simState.mainsAppliances.heater ? 1600 : 0) +
      (simState.mainsAppliances.iron ? 1000 : 0) +
      (simState.mainsAppliances.washer ? 500 : 0) +
      (simState.mainsAppliances.lamp ? 100 : 0) +
      (simState.mainsAppliances.fan ? 200 : 0);
    const totalI = totalW / 220;
    if (totalI > simState.fuseLimitA && !simState.fuseBlown) {
      setSimState((prev) => ({ ...prev, fuseBlown: true }));
    }
  }, [activeExp.simMode, simState.mainsAppliances, simState.fuseLimitA, simState.fuseBlown]);

  // Real-time RC Capacitor transient physics loop
  useEffect(() => {
    if (activeExp.simMode !== 'circuit_rc_visual') return;
    if (!simState.isRunning || simState.rcSwitch === 'off') return;

    const timer = window.setInterval(() => {
      tModeRef.current += 0.08;
      setSimState((prev) => {
        const res = calculateRcState(
          prev.rcVoltage,
          prev.rcResistanceKOhm * 1000,
          prev.rcCapacitanceUf * 1e-6,
          tModeRef.current,
          prev.rcSwitch,
          vStartRef.current
        );
        const nextT = Number((prev.rcTime + 0.08).toFixed(2));
        setRcHistory((h) => [...h.slice(-60), { t: nextT, v: Number(res.vc.toFixed(2)) }]);
        return {
          ...prev,
          rcVc: res.vc,
          rcCurrentMa: res.currentA * 1000,
          rcTime: nextT,
        };
      });
    }, 80);

    return () => window.clearInterval(timer);
  }, [activeExp.simMode, simState.isRunning, simState.rcSwitch]);

  const setRcMode = (mode: 'charge' | 'off' | 'discharge') => {
    vStartRef.current = simState.rcVc;
    tModeRef.current = 0;
    setSimState((prev) => ({
      ...prev,
      rcSwitch: mode,
      rcCurrentMa: mode === 'off' ? 0 : prev.rcCurrentMa,
      isRunning: mode !== 'off',
    }));
  };

  const resetExperiment = () => {
    vStartRef.current = 0;
    tModeRef.current = 0;
    setRcHistory([{ t: 0, v: 0 }]);
    setSimState({
      ...getActivityPreset(activeExpIdRef.current),
      rcVc: 0,
      rcTime: 0,
      rcSwitch: 'off',
    });
    setCameraResetSignal((n) => n + 1);
  };

  // Keyboard shortcuts for Desktop Mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setSimState((prev) => ({ ...prev, isRunning: !prev.isRunning }));
      } else if (e.key.toLowerCase() === 'r') {
        vStartRef.current = 0;
        tModeRef.current = 0;
        setRcHistory([{ t: 0, v: 0 }]);
        setSimState({
          ...getActivityPreset(activeExpIdRef.current),
          rcVc: 0,
          rcTime: 0,
          rcSwitch: 'off',
        });
        setCameraResetSignal((n) => n + 1);
      } else if (e.key.toLowerCase() === 'f') {
        setFullscreen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Compute primary live telemetry for the reference-inspired left panel
  const telemetry = useMemo(() => {
    const m: SimulationMode = activeExp.simMode;
    if (m === 'circuit_rc_visual') {
      const statusText = simState.rcSwitch === 'charge' ? 'شحن جارٍ' : simState.rcSwitch === 'discharge' ? 'تفريغ جارٍ' : 'مفصول · متوقف';
      return {
        status: statusText,
        mainLabel: 'جهد المتسعة',
        mainValue: `${simState.rcVc.toFixed(2)} V`,
        sub1Label: 'الزمن',
        sub1Value: `${simState.rcTime.toFixed(2)} s`,
        sub2Label: 'التيار',
        sub2Value: `${simState.rcCurrentMa.toFixed(1)} mA`,
      };
    }
    if (m === 'coulomb_lab') {
      const coulomb = calculateCoulombForce(simState.q1Uc, simState.q2Uc, simState.distanceCm);
      return {
        status: coulomb.repulsive ? 'قوة تنافر' : 'قوة تجاذب',
        mainLabel: 'القوة الكهربائية (F)',
        mainValue: `${coulomb.forceN.toFixed(2)} N`,
        sub1Label: 'البعد (r)',
        sub1Value: `${simState.distanceCm} cm`,
        sub2Label: 'الشحنتان',
        sub2Value: `${simState.q1Uc}/${simState.q2Uc} µC`,
      };
    }
    if (m === 'circuit_ohms_law') {
      const ohm = simulateOhmsLawCircuit(
        simState.circuitMode,
        simState.circuitVoltage,
        simState.r1Ohm,
        simState.r2Ohm,
        simState.switchClosed,
        simState.wrongAmmeterParallel
      );
      return {
        status: simState.wrongAmmeterParallel ? 'خطأ توصيل!' : simState.switchClosed ? 'دائرة مغلقة' : 'دائرة مفتوحة',
        mainLabel: 'التيار (I)',
        mainValue: `${ohm.totalCurrentA.toFixed(2)} A`,
        sub1Label: 'المكافئة (Req)',
        sub1Value: `${ohm.reqOhm.toFixed(2)} Ω`,
        sub2Label: 'الجهد (V)',
        sub2Value: `${simState.circuitVoltage} V`,
      };
    }
    if (m === 'battery_lemon_cell') {
      const emf = (simState.cellType === 'lemon' ? 0.92 : 1.1) * simState.acidConcentration;
      return {
        status: simState.cellType === 'lemon' ? 'بطارية الليمون' : 'الخلية البسيطة',
        mainLabel: 'القوة الدافعة (emf)',
        mainValue: `${emf.toFixed(2)} V`,
        sub1Label: 'القطب (+)',
        sub1Value: 'النحاس Cu',
        sub2Label: 'القطب (−)',
        sub2Value: 'الخارصين Zn',
      };
    }
    if (m === 'power_safety_lab') {
      const p =
        (simState.mainsAppliances.heater ? 1600 : 0) +
        (simState.mainsAppliances.iron ? 1000 : 0) +
        (simState.mainsAppliances.washer ? 500 : 0) +
        (simState.mainsAppliances.lamp ? 100 : 0) +
        (simState.mainsAppliances.fan ? 200 : 0);
      const cur = simState.fuseBlown ? 0 : p / 220;
      return {
        status: simState.fuseBlown ? 'انصهر الفاصم!' : 'حماية فعّالة',
        mainLabel: 'القدرة الكلية (P)',
        mainValue: `${p} W`,
        sub1Label: 'التيار الكلي',
        sub1Value: `${cur.toFixed(2)} A`,
        sub2Label: 'حد الفاصم',
        sub2Value: `${simState.fuseLimitA} A`,
      };
    }
    if (m === 'transformer_lab') {
      const tr = calculateTransformerRealtime(
        simState.trV1,
        simState.trN1,
        simState.trN2,
        simState.trEfficiency,
        simState.trSourceType === 'ac'
      );
      return {
        status: simState.trSourceType === 'dc' ? 'لا تعمل بـ DC!' : tr.ratio > 1 ? 'محولة رافعة' : tr.ratio < 1 ? 'محولة خافضة' : 'متكافئة',
        mainLabel: 'الفولطية الخارجة (V₂)',
        mainValue: `${tr.v2.toFixed(1)} V`,
        sub1Label: 'نسبة التحويل',
        sub1Value: tr.ratio.toFixed(2),
        sub2Label: 'الكفاءة (η)',
        sub2Value: `${simState.trEfficiency}%`,
      };
    }
    if (m === 'atmosphere_waves_lab') {
      const info = calculateTroposphereConditions(simState.altitudeKm);
      return {
        status: info.layerName.split(' ')[0],
        mainLabel: 'الارتفاع (h)',
        mainValue: `${simState.altitudeKm} km`,
        sub1Label: 'الحرارة',
        sub1Value: `${info.tempC}°C`,
        sub2Label: 'الضغط',
        sub2Value: `${info.pressurePct}%`,
      };
    }
    if (m === 'energy_sources_lab') {
      const power =
        simState.energySource === 'solar'
          ? (simState.sunIntensity / 100) * 180
          : simState.energySource === 'wind'
            ? simState.windSpeedMs >= 5.4
              ? Math.pow(simState.windSpeedMs, 2.2) * 1.4
              : 4
            : simState.waterHeadM * 4.5;
      return {
        status: simState.energySource === 'wind' && simState.windSpeedMs < 5.4 ? 'سرعة أقل من 5.4' : 'توليد مستمر',
        mainLabel: 'القدرة الناتجة',
        mainValue: `${power.toFixed(0)} W`,
        sub1Label: 'النمط',
        sub1Value: simState.energySource === 'solar' ? 'شمسية' : simState.energySource === 'wind' ? 'رياح' : 'مائية',
        sub2Label: 'الحالة',
        sub2Value: 'متجددة',
      };
    }
    if (m === 'magnetism_field') {
      const barrierLabel =
        simState.barrierType === 'hand'
          ? 'يد الإنسان'
          : simState.barrierType === 'cardboard'
            ? 'كارتون'
            : simState.barrierType === 'water'
              ? 'ماء'
              : 'بدون حاجز';
      return {
        status: simState.barrierType === 'hand' ? 'ينفذ عبر اليد!' : simState.barrierType === 'none' ? 'مجال حر' : `ينفذ عبر ${barrierLabel}`,
        mainLabel: 'شدة المغناطيس',
        mainValue: `${simState.magnetStrength.toFixed(1)}×`,
        sub1Label: 'الحاجز',
        sub1Value: barrierLabel,
        sub2Label: 'المرجع',
        sub2Value: activeExp.pageBook ? `ص ${activeExp.pageBook}` : 'الفصل 2',
      };
    }
    if (m === 'electromagnetic_induction') {
      const ind = calculateFaradayInduction({
        turnsN: 140,
        deltaFluxWb: 0,
        deltaTSec: 0.05,
        rpm: simState.isRunning ? simState.genSpeedRpm : 0,
      });
      return {
        status: simState.genType === 'ac' ? 'مولّد AC (متناوب)' : 'مولّد DC (مستمر)',
        mainLabel: 'القوة الدافعة العظمى',
        mainValue: `${ind.generatorPeakEmfV.toFixed(1)} V`,
        sub1Label: 'السرعة',
        sub1Value: `${simState.genSpeedRpm} RPM`,
        sub2Label: 'التردد',
        sub2Value: `${ind.freqHz.toFixed(1)} Hz`,
      };
    }
    if (m === 'g6_eddy_currents') {
      return {
        status: simState.eddyPlateType === 'solid' ? 'كبح فوري (صماء)' : 'تأرجح حر (مشطية)',
        mainLabel: 'نوع الصفيحة',
        mainValue: simState.eddyPlateType === 'solid' ? 'صماء كاملة' : 'مقطّعة مشطية',
        sub1Label: 'قوة المغناطيس',
        sub1Value: `${simState.magnetStrength.toFixed(1)}×`,
        sub2Label: 'الحالة',
        sub2Value: simState.isRunning ? 'يتأرجح' : 'متوقف',
      };
    }
    if (m === 'g6_self_induction') {
      return {
        status: simState.switchClosed ? 'تيار مستقر (9V)' : 'تلاشٍ سريع (>80V)',
        mainLabel: 'حالة المفتاح',
        mainValue: simState.switchClosed ? 'مغلق (ON)' : 'مفتوح (OFF)',
        sub1Label: 'جهد البطارية',
        sub1Value: '9.0 V',
        sub2Label: 'مصباح النيون',
        sub2Value: simState.switchClosed ? 'منطفئ' : 'توهج لحظي',
      };
    }
    if (m === 'g6_ac_inductor_lab') {
      const indL = simState.inductorCoreIn ? 0.35 : 0.04;
      const ac = calculateAcImpedance({
        voltageRms: 12,
        freqHz: Math.max(10, simState.acFreqHz),
        resistanceOhm: 0,
        inductanceH: indL,
        capacitanceF: 0,
      });
      const iMa = simState.isRunning ? ac.currentRmsA * 1000 : 0;
      return {
        status: simState.inductorCoreIn ? 'قلب حديدي داخل الملف' : 'قلب هوائي مجوّف',
        mainLabel: 'رادة الحث (X_L)',
        mainValue: `${ac.xlOhm.toFixed(1)} Ω`,
        sub1Label: 'تيار المحث',
        sub1Value: `${iMa.toFixed(1)} mA`,
        sub2Label: 'الحث الذاتي',
        sub2Value: `${indL.toFixed(2)} H`,
      };
    }
    if (m === 'g6_hertz_waves_lab') {
      const cos2 = Math.pow(Math.cos((simState.opticsAngleDeg * Math.PI) / 180), 2);
      const pct = simState.isRunning ? Math.round(cos2 * 100) : 0;
      return {
        status: pct > 15 ? 'استقبال بالرنين' : 'مستقطب متعامد (ضعيف)',
        mainLabel: 'اقتران الشرارة',
        mainValue: `${pct}%`,
        sub1Label: 'زاوية الحلقة',
        sub1Value: `${simState.opticsAngleDeg}°`,
        sub2Label: 'الحالة',
        sub2Value: simState.isRunning ? 'يبث' : 'متوقف',
      };
    }
    if (m === 'g6_optics_lab') {
      const isPolar =
        activeExp.id === 'g6_polarization' ||
        activeExp.id === 'g6_wave_polarization' ||
        activeExp.id === 'g6_polarizer_intensity';
      const isBrewster = activeExp.id === 'g6_brewster';
      if (isPolar || isBrewster) {
        const cos2 = Math.pow(Math.cos((simState.opticsAngleDeg * Math.PI) / 180), 2);
        return {
          status: isBrewster ? 'الاستقطاب بالانعكاس' : 'قانون مالوس',
          mainLabel: isBrewster ? 'زاوية السقوط (θ)' : 'الشدة النافذة',
          mainValue: isBrewster ? `${simState.opticsAngleDeg}°` : `${Math.round(cos2 * 100)}%`,
          sub1Label: 'الزاوية (θ)',
          sub1Value: `${simState.opticsAngleDeg}°`,
          sub2Label: 'الطول الموجي',
          sub2Value: `${simState.opticsWavelengthNm} nm`,
        };
      }
      return {
        status: activeExp.id === 'g6_diffraction' ? 'حيود الشق الضيق' : 'أهداب التداخل',
        mainLabel: 'الطول الموجي (λ)',
        mainValue: `${simState.opticsWavelengthNm} nm`,
        sub1Label: 'عرض الشق',
        sub1Value: `${simState.opticsSlitMm.toFixed(1)} mm`,
        sub2Label: 'الحالة',
        sub2Value: simState.isRunning ? 'يعمل' : 'متوقف',
      };
    }
    if (m === 'g6_modern_physics_lab') {
      if (activeExp.id === 'g6_heisenberg') {
        const dpRel = 1 / Math.max(0.15, simState.opticsSlitMm);
        return {
          status: 'مبدأ اللادقة لهايزنبرغ',
          mainLabel: 'عدم دقة الموضع Δx',
          mainValue: `${simState.opticsSlitMm.toFixed(2)} mm`,
          sub1Label: 'تشتت الزخم Δp',
          sub1Value: `${dpRel.toFixed(2)}×`,
          sub2Label: 'الطول الموجي',
          sub2Value: `${simState.opticsWavelengthNm} nm`,
        };
      }
      const photo = calculatePhotoelectricRealtime(
        simState.opticsWavelengthNm,
        simState.stoppingVoltage,
        simState.sunIntensity
      );
      const iPh = simState.isRunning ? photo.photocurrentUa : 0;
      return {
        status: photo.emitted ? (simState.stoppingVoltage < photo.kMaxEv ? 'انبعاث إلكترونات' : 'توقف عند Vs') : 'تردد أقل من العتبة',
        mainLabel: 'التيار الكهروضوئي',
        mainValue: `${iPh.toFixed(1)} µA`,
        sub1Label: 'الطاقة الحركية',
        sub1Value: `${photo.kMaxEv.toFixed(2)} eV`,
        sub2Label: 'جهد الإيقاف',
        sub2Value: `${simState.stoppingVoltage.toFixed(1)} V`,
      };
    }
    if (m === 'g6_electronics_lab') {
      if (activeExp.id === 'g6_transistor') {
        const icMa = simState.isRunning ? (simState.transistorIbUa * 80) / 1000 : 0;
        return {
          status: simState.isRunning ? 'تضخيم NPN (β=80)' : 'متوقف',
          mainLabel: 'تيار الجامع (I_C)',
          mainValue: `${icMa.toFixed(2)} mA`,
          sub1Label: 'تيار القاعدة',
          sub1Value: `${simState.transistorIbUa} µA`,
          sub2Label: 'الجهد V_CC',
          sub2Value: '12.0 V',
        };
      }
      const iMa = simState.isRunning ? (simState.diodeBias === 'forward' ? 24.5 : 0) : 0;
      return {
        status: simState.diodeBias === 'forward' ? 'انحياز أمامي (يمر)' : 'انحياز عكسي (حجب)',
        mainLabel: 'تيار الثنائي',
        mainValue: `${iMa.toFixed(1)} mA`,
        sub1Label: 'منطقة الاستنزاف',
        sub1Value: simState.diodeBias === 'forward' ? 'ضيقة' : 'واسعة',
        sub2Label: 'التوصيل',
        sub2Value: simState.diodeBias === 'forward' ? 'مفتوح +' : 'مغلق −',
      };
    }
    if (m === 'g6_spectra_laser_lab') {
      const isLaser = activeExp.id === 'g6_laser_principle';
      return {
        status: isLaser ? (simState.laserPumpPct >= 55 ? 'توزيع معكوس فعّال' : 'تحت العتبة') : 'طيف ذري خطي',
        mainLabel: 'مستوى الضخ',
        mainValue: `${simState.laserPumpPct}%`,
        sub1Label: 'النوع',
        sub1Value: isLaser ? 'ليزر' : 'بالمر H₂',
        sub2Label: 'الحالة',
        sub2Value: simState.isRunning ? 'مضاء' : 'متوقف',
      };
    }
    if (m === 'g6_nuclear_lab') {
      const factor =
        simState.radiationShield === 'paper'
          ? 0.65
          : simState.radiationShield === 'aluminum'
            ? 0.32
            : simState.radiationShield === 'lead'
              ? 0.05
              : 1.0;
      const cpm = simState.isRunning ? Math.round(1280 * factor) : 0;
      return {
        status: 'عداد غايغر-مولر',
        mainLabel: 'معدل الإشعاع',
        mainValue: `${cpm} CPM`,
        sub1Label: 'الحاجز',
        sub1Value:
          simState.radiationShield === 'none'
            ? 'لا يوجد'
            : simState.radiationShield === 'paper'
              ? 'ورقة'
              : simState.radiationShield === 'aluminum'
                ? 'ألومنيوم'
                : 'رصاص',
        sub2Label: 'الحالة',
        sub2Value: simState.isRunning ? 'يرصد' : 'متوقف',
      };
    }
    if (activeExp.id === 'ch1_charges_attraction_repulsion') {
      const sameSign = (simState.q1Uc > 0) === (simState.q2Uc > 0);
      return {
        status: sameSign ? 'شحنات متشابهة تتنافر' : 'شحنات مختلفة تتجاذب',
        mainLabel: 'التأثير المتبادل',
        mainValue: sameSign ? 'تنافر ⇄' : 'تجاذب ⇆',
        sub1Label: 'المعلّقة',
        sub1Value: simState.q1Uc > 0 ? 'زجاج (+)' : 'مطاط (−)',
        sub2Label: 'المقرّبة',
        sub2Value: simState.q2Uc > 0 ? 'زجاج (+)' : 'مطاط (−)',
      };
    }
    return {
      status: activeExp.isAlternativeInteractive ? 'نشاط تفاعلي بديل' : 'جاهز للتشغيل',
      mainLabel: 'قوة التأثير',
      mainValue:
        m === 'electrostatics_charging'
          ? `${Math.round(simState.chargeProgress * 100)}%`
          : m === 'electroscope_lab'
            ? simState.grounded
              ? 'مؤرّض (0°)'
              : `${Math.round(simState.chargeProgress * 45)}°`
            : `${simState.emCurrentA.toFixed(1)} A`,
      sub1Label: 'المرجع',
      sub1Value: activeExp.pageBook ? `ص ${activeExp.pageBook}` : 'إثرائي',
      sub2Label: 'الحالة',
      sub2Value: simState.isRunning ? 'يعمل' : 'متوقف',
    };
  }, [activeExp, simState]);

  const warningMessage = useMemo(() => {
    if (activeExp.simMode === 'circuit_ohms_law' && simState.wrongAmmeterParallel) {
      return 'تنبيه تعليمي: الأميتر مقاومته الداخلية صغيرة جداً؛ ربطه على التوازي يؤدي لمرور تيار عالٍ قد يتلف الجهاز والبطارية (ص 64 و 85). يجب ربطه على التوالي!';
    }
    if (activeExp.simMode === 'transformer_lab' && simState.trSourceType === 'dc') {
      return 'تنبيه تعليمي: المحولة الكهربائية لا تعمل على التيار المستمر (DC) لأنه ثابت المقدار والاتجاه ولا يولّد تغيراً في الفيض المغناطيسي (ص 154).';
    }
    if (activeExp.simMode === 'power_safety_lab' && simState.fuseBlown) {
      return `تنبيه أمان: انصهر الفاصم الكهربائي لأن التيار الكلي تجاوز ${simState.fuseLimitA} A! أطفئ أحد الأجهزة ثم اضغط «استبدال الفاصم».`;
    }
    if (activeExp.simMode === 'circuit_ohms_law' && simState.circuitMode === 'short') {
      return 'ملاحظة علمية: السلك الغليظ كوّن دائرة قصيرة فمر فيه معظم التيار وانطفأ المصباح الأول وزاد توهج الثاني (ص 81).';
    }
    if (activeExp.simMode === 'energy_sources_lab' && simState.energySource === 'wind' && simState.windSpeedMs < 5.4) {
      return 'معلومة من الملزمة (ص 174): تحتاج توربينات الرياح إلى سرعة لا تقل عن 5.4 m/s للعمل بكفاءة.';
    }
    if (activeExp.simMode === 'magnetism_field' && simState.barrierType === 'hand') {
      return 'نشاط (1) ص 40: نضع المغناطيس على ظهر اليد فتنجذب مثبتات الورق الفولاذية أسفل راحة اليد، مما يثبت أن المجال المغناطيسي ينفذ خلال جسم الإنسان!';
    }
    return null;
  }, [activeExp.simMode, simState]);

  const isDone = completedIds.includes(activeExp.id);

  // Sync live active experiment context to AI Tutor drawer
  useEffect(() => {
    if (!onContextChange) return;
    if (viewTab === 'r3f') {
      onContextChange('طاولة المختبر الحرة (3D)', `عدد الأدوات على الطاولة: ${placedItems.length}`);
    } else {
      onContextChange(
        activeExp.title,
        `${telemetry.mainLabel}: ${telemetry.mainValue} | ${telemetry.sub1Label}: ${telemetry.sub1Value} | ${telemetry.sub2Label}: ${telemetry.sub2Value}`
      );
    }
  }, [onContextChange, viewTab, placedItems.length, activeExp.title, telemetry]);

  const narrationText = `${activeExp.title}. الهدف: ${activeExp.objective}. الاستنتاج العلمي: ${activeExp.conclusion}.`;

  const containerClass = fullscreen
    ? `fixed inset-0 z-[70] flex h-dvh w-screen flex-col gap-2 p-1.5 sm:p-2.5 overflow-hidden ${
        isLight ? 'bg-[#edf3fb]' : 'bg-[#061020]'
      }`
    : 'flex flex-col gap-2 animate-lab-enter';

  return (
    <div ref={stageContainerRef} className={containerClass}>
      {/* Sleek Frosted Single-Row Workspace Bar (zero wrapping/clipping on narrow RTL phones) */}
      <div className="lab-glass flex flex-nowrap items-center justify-between gap-1 rounded-xl px-1.5 py-1 sm:gap-2 sm:px-3 sm:py-1.5">
        <div className="flex shrink-0 items-center rounded-xl border border-slate-200 bg-[#eff4fb] p-0.5">
          <button
            onClick={() => {
              setViewTab('r3f');
              setExpPickerOpen(false);
            }}
            className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] sm:px-3 sm:text-xs font-black whitespace-nowrap transition ${
              viewTab === 'r3f' ? 'bg-[#2563eb] text-white shadow-sm' : 'text-slate-600 hover:bg-white hover:text-[#0f172a]'
            }`}
          >
            <LayoutGrid className={`h-3.5 w-3.5 ${viewTab === 'r3f' ? 'text-[#fde68a]' : ''}`} />
            <span className="sm:hidden">الطاولة</span>
            <span className="hidden sm:inline">الطاولة الحرة</span>
          </button>
          <button
            onClick={() => setViewTab('3d')}
            className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] sm:px-3 sm:text-xs font-black whitespace-nowrap transition ${
              viewTab === '3d' ? 'bg-[#2563eb] text-white shadow-sm' : 'text-slate-600 hover:bg-white hover:text-[#0f172a]'
            }`}
          >
            <Box className={`h-3.5 w-3.5 ${viewTab === '3d' ? 'text-[#fde68a]' : ''}`} />
            <span className="sm:hidden">التجارب</span>
            <span className="hidden sm:inline">محاكاة 3D</span>
          </button>
          <button
            onClick={() => setViewTab('schematic')}
            className={`flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] sm:px-3 sm:text-xs font-black whitespace-nowrap transition ${
              viewTab === 'schematic' ? 'bg-[#2563eb] text-white shadow-sm' : 'text-slate-600 hover:bg-white hover:text-[#0f172a]'
            }`}
          >
            <Activity className={`h-3.5 w-3.5 ${viewTab === 'schematic' ? 'text-[#fde68a]' : ''}`} />
            المخطط
          </button>
        </div>

        {/* Desktop inline experiment switcher */}
        {viewTab !== 'r3f' && (
          <div className="hidden min-w-0 flex-1 max-w-[340px] items-center justify-between gap-1 rounded-lg border border-slate-200 bg-[#eff4fb] px-1 py-0.5 sm:flex">
            <button
              type="button"
              onClick={() => stepExperiment(-1)}
              className="shrink-0 rounded-md p-1 text-slate-700 hover:bg-blue-50 hover:text-[#0f172a]"
              title="التجربة السابقة"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setExpPickerOpen((v) => !v);
                setShowStepsDrawer(false);
              }}
              className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-md px-2 py-1 text-[11px] font-extrabold whitespace-nowrap ${
                expPickerOpen ? 'bg-[#facc15] text-[#0f172a]' : 'text-slate-900 hover:bg-blue-50'
              }`}
              title="اختيار الفصل والتجربة"
            >
              <span className="truncate">
                ف{activeExp.chapterId} · {activeExp.title}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                  expPickerOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
            <button
              type="button"
              onClick={() => stepExperiment(1)}
              className="shrink-0 rounded-md p-1 text-slate-700 hover:bg-blue-50 hover:text-[#0f172a]"
              title="التجربة التالية"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Compact Quick Action Cluster */}
        <div className="flex shrink-0 items-center gap-1">
          {viewTab !== 'r3f' && (
            <>
              <button
                onClick={() =>
                  voice.speakingId === `lab-${activeExp.id}`
                    ? voice.stop()
                    : void voice.speakAi(`lab-${activeExp.id}`, narrationText)
                }
                disabled={voice.loadingId === `lab-${activeExp.id}`}
                className={`hidden sm:flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap ${
                  voice.speakingId === `lab-${activeExp.id}`
                    ? 'border-red-300 bg-red-50 text-red-700'
                    : 'border-slate-200 bg-[#eff4fb] text-slate-700 hover:bg-blue-50 hover:text-[#2563eb]'
                }`}
                title="شرح صوتي للتجربة"
              >
                {voice.loadingId === `lab-${activeExp.id}` ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : voice.speakingId === `lab-${activeExp.id}` ? (
                  <Square className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                <span className="hidden lg:inline">شرح صوتي</span>
              </button>
              <button
                onClick={() =>
                  onAskTutor(
                    `ساعدني بفهم تجربة «${activeExp.title}» دون إعطائي الاستنتاج النهائي مباشرة.`,
                    activeExp.title,
                    `${telemetry.mainLabel}: ${telemetry.mainValue} | ${telemetry.sub1Label}: ${telemetry.sub1Value}`
                  )
                }
                className="hidden sm:flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 text-[11px] font-semibold text-[#1d4ed8] hover:bg-blue-100 whitespace-nowrap"
                title="اسأل المساعد"
              >
                <Bot className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">المساعد</span>
              </button>
              <button
                onClick={() => {
                  setShowStepsDrawer((v) => !v);
                  setExpPickerOpen(false);
                }}
                className={`hidden sm:flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap ${
                  showStepsDrawer
                    ? 'border-[#2563eb] bg-[#2563eb] text-white'
                    : 'border-slate-200 bg-[#eff4fb] text-slate-700 hover:bg-blue-50 hover:text-[#2563eb]'
                }`}
                title="خطوات العمل"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">الخطوات</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setToolsOpen(true)}
            className="flex items-center gap-1 rounded-xl border border-amber-400/70 bg-gradient-to-l from-[#fef3c7] to-[#fbbf24]/90 px-2 py-1.5 text-[11px] font-extrabold text-[#0f172a] shadow-sm hover:brightness-105 sm:px-2.5 whitespace-nowrap"
            title="الأدوات الذكية للمختبر"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="sm:hidden">أدوات</span>
            <span className="hidden sm:inline">أدوات ذكية</span>
          </button>

          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            className={`flex items-center gap-1 rounded-xl border p-1.5 text-[11px] font-extrabold whitespace-nowrap transition ${
              fullscreen
                ? 'border-red-300 bg-red-50 px-2.5 text-red-700 hover:bg-red-100'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-[#eff4fb] hover:text-[#2563eb]'
            }`}
            title={fullscreen ? 'إنهاء وضع البروجكتر (Esc)' : 'وضع البروجكتر / ملء الشاشة'}
          >
            {fullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>خروج</span>
              </>
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Experiment Switcher Strip (cleanly below Row 1 when in 3D/schematic mode) */}
      {viewTab !== 'r3f' && (
        <div className="lab-glass flex items-center justify-between gap-1 rounded-xl px-1.5 py-1 sm:hidden">
          <button
            type="button"
            onClick={() => stepExperiment(-1)}
            className="shrink-0 rounded-lg p-1 text-slate-600 hover:bg-blue-50 hover:text-[#2563eb]"
            title="التجربة السابقة"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setExpPickerOpen((v) => !v);
              setShowStepsDrawer(false);
            }}
            className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold whitespace-nowrap ${
              expPickerOpen ? 'bg-[#2563eb] text-white' : 'text-[#0f172a] hover:bg-blue-50'
            }`}
          >
            <span className="truncate">
              ف{activeExp.chapterId} · {activeExp.title}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                expPickerOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
          <button
            type="button"
            onClick={() => stepExperiment(1)}
            className="shrink-0 rounded-lg p-1 text-slate-600 hover:bg-blue-50 hover:text-[#2563eb]"
            title="التجربة التالية"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setShowStepsDrawer((v) => !v);
              setExpPickerOpen(false);
            }}
            className={`shrink-0 rounded-lg p-1.5 ${
              showStepsDrawer ? 'bg-[#2563eb] text-white' : 'bg-[#eff4fb] text-slate-700'
            }`}
            title="خطوات العمل"
          >
            <BookOpen className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Educational Warning Alert */}
      {warningMessage && (
        <div className="animate-hud-drop flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p className="leading-relaxed">{warningMessage}</p>
        </div>
      )}

      {/* Inline Voice Narration Feedback */}
      {viewTab !== 'r3f' && (voice.error || voice.notice) && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            voice.error
              ? 'border-red-400/40 bg-red-500/15 text-red-800'
              : 'border-slate-300/80 bg-blue-50/70 text-amber-900'
          }`}
        >
          <span>{voice.error || voice.notice}</span>
          <button
            type="button"
            onClick={() => voice.clearError()}
            className="rounded-md px-2 py-0.5 text-[11px] font-bold hover:bg-slate-900/8"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Main Workspace: Dynamic full-height stage (clears mobile bottom dock cleanly) */}
      {viewTab === 'r3f' ? (
        <div
          className={`relative flex w-full max-w-full min-w-0 flex-col overflow-hidden rounded-3xl border shadow-[0_20px_50px_-24px_rgba(2,132,199,0.28)] transition-shadow duration-300 ${
            isLight ? 'border-slate-300/80 bg-[#edf3fb]' : 'border-sky-500/35 bg-[#061020]'
          } ${
            fullscreen
              ? 'flex-1 min-h-0'
              : isMobile
                ? 'h-[calc(100dvh-232px)] min-h-[378px]'
                : 'h-[calc(100dvh-200px)] min-h-[410px] md:h-[calc(100dvh-142px)] md:min-h-[560px]'
          }`}
        >
          <ModularBenchR3F
            items={placedItems}
            onChangeItems={setPlacedItems}
            running={simState.isRunning}
            onToggleRunning={() => setSimState((p) => ({ ...p, isRunning: !p.isRunning }))}
            onZoomIn={() => setZoomSignal((z) => ({ delta: -1.4, seq: z.seq + 1 }))}
            onZoomOut={() => setZoomSignal((z) => ({ delta: 1.4, seq: z.seq + 1 }))}
            onResetCamera={() => {
              setCameraView('overhead');
              setCameraResetSignal((n) => n + 1);
            }}
            cameraView={cameraView}
            onChangeCameraView={setCameraView}
            cameraResetSignal={cameraResetSignal}
            zoomSignal={zoomSignal}
            isSmartBoard={isSmart}
            flowSpeedMult={flowSpeedMult}
            theme={theme}
          />
        </div>
      ) : (
        <div
          className={`relative flex w-full max-w-full min-w-0 flex-col overflow-hidden rounded-3xl border transition-[border-color,box-shadow] duration-300 ${
            isLight ? 'bg-[#edf3fb]' : 'bg-[#061020]'
          } ${
            simState.isRunning
              ? 'border-sky-400/55 shadow-[0_20px_50px_-20px_rgba(56,189,248,0.28),0_0_0_1px_rgba(56,189,248,0.22)]'
              : 'border-sky-500/30 shadow-[0_20px_50px_-24px_rgba(2,132,199,0.25)]'
          } ${
            fullscreen
              ? 'flex-1 min-h-0'
              : isMobile
                ? 'h-[calc(100dvh-286px)] min-h-[340px]'
                : 'h-[calc(100dvh-240px)] min-h-[400px] md:h-[calc(100dvh-135px)] md:min-h-[560px]'
          }`}
        >
          {/* Simple Single-Row Stage Toolbar with Top-Down Camera Toggle */}
          <div className="z-20 flex shrink-0 items-center justify-between gap-1.5 border-b border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur-xl sm:px-3">
            <div className="flex min-w-0 items-center gap-1.5">
              {activeExp.simMode === 'circuit_rc_visual' && (
                <button
                  onClick={() => setDragEnabled((v) => !v)}
                  className={`flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold whitespace-nowrap sm:text-xs ${
                    dragEnabled ? 'bg-[#facc15] text-[#0f172a]' : 'text-slate-800 hover:bg-blue-50'
                  }`}
                >
                  <Hand className="h-3.5 w-3.5" />
                  {dragEnabled ? 'سحب' : 'تدوير'}
                </button>
              )}
              <span className="hidden truncate text-[11px] font-semibold text-amber-900/75 lg:inline">
                {activeExp.pageLabel}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {viewTab === '3d' && (
                <button
                  type="button"
                  onClick={() =>
                    setCameraView((v) =>
                      v === 'overhead' ? 'top' : v === 'top' ? 'angle' : 'overhead'
                    )
                  }
                  className="flex items-center gap-1 rounded-lg border border-slate-300/80 bg-blue-50 px-2.5 py-1.5 text-[11px] font-extrabold text-[#0f172a] hover:bg-blue-100 whitespace-nowrap"
                  title="تغيير زاوية رؤية الطاولة"
                >
                  {cameraView === 'top' ? 'عمودي 90°' : cameraView === 'overhead' ? 'من الأعلى' : 'مائل 3D'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setHudHidden((v) => !v)}
                className={`rounded-lg p-1.5 ${
                  hudHidden ? 'bg-amber-400/25 text-amber-700' : 'text-amber-900/80 hover:bg-blue-50 hover:text-[#0f172a]'
                }`}
                title={hudHidden ? 'إظهار القراءات' : 'إخفاء القراءات للتركيز على المجسمات'}
              >
                {hudHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* Slim Non-Blocking Live Readout Strip (keeps the entire 3D table clear!) */}
          {!hudHidden && !expPickerOpen && (
            <div
              style={{
                transform: telemetryPos.x || telemetryPos.y ? `translate3d(${telemetryPos.x}px, ${telemetryPos.y}px, 0)` : undefined,
              }}
              className="z-10 flex shrink-0 flex-col border-b border-slate-200 bg-white/92 px-2.5 py-1.5"
            >
              <div className="flex items-center justify-between gap-2 overflow-x-auto">
                <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                  <button
                    type="button"
                    onPointerDown={handleTelemetryDragStart}
                    onPointerMove={handleTelemetryDragMove}
                    onPointerUp={handleTelemetryDragEnd}
                    onPointerCancel={handleTelemetryDragEnd}
                    onDoubleClick={() => setTelemetryPos({ x: 0, y: 0 })}
                    title="شريط القراءات الحية"
                    className="hidden sm:inline-flex rounded p-0.5 text-amber-700/60 hover:text-amber-700"
                  >
                    <GripHorizontal className="h-3.5 w-3.5" />
                  </button>
                  <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                    <span className="text-[10px] text-slate-800/65">{telemetry.mainLabel}:</span>
                    <span className="font-mono-num text-xs sm:text-sm font-extrabold text-amber-800">
                      {telemetry.mainValue}
                    </span>
                  </div>
                  <span className="h-3.5 w-px bg-amber-400/20" />
                  <div className="flex items-baseline gap-1 whitespace-nowrap">
                    <span className="text-[10px] text-slate-800/65">{telemetry.sub1Label}:</span>
                    <span className="font-mono-num text-[11px] font-bold text-slate-800">
                      {telemetry.sub1Value}
                    </span>
                  </div>
                  <span className="h-3.5 w-px bg-amber-400/20" />
                  <div className="flex items-baseline gap-1 whitespace-nowrap">
                    <span className="text-[10px] text-slate-800/65">{telemetry.sub2Label}:</span>
                    <span className="font-mono-num text-[11px] font-bold text-amber-700">
                      {telemetry.sub2Value}
                    </span>
                  </div>
                </div>
                <span className="shrink-0 rounded-md border border-slate-300/80 bg-amber-400/12 px-2 py-0.5 text-[10px] font-bold text-amber-900 whitespace-nowrap">
                  {telemetry.status}
                </span>
              </div>
              <div className="mt-1 h-0.5 w-full overflow-hidden rounded-full bg-[#eff4fb]">
                <div
                  className={`h-full rounded-full transition-[width,background-color] duration-300 ${
                    simState.isRunning
                      ? 'bg-gradient-to-l from-yellow-200 via-yellow-400 to-amber-500'
                      : 'bg-slate-300'
                  }`}
                  style={{
                    width: `${(() => {
                      if (!simState.isRunning) return 10;
                      const num = Math.abs(parseFloat(String(telemetry.mainValue).replace(/[^\d.-]/g, '')) || 0);
                      if (num === 0) return 12;
                      const scaled = num <= 5 ? num * 24 : num <= 25 ? num * 4 : num <= 100 ? num : Math.min(100, Math.sqrt(num) * 4.5);
                      return Math.max(22, Math.min(100, Math.round(scaled)));
                    })()}%`,
                  }}
                />
              </div>
            </div>
          )}

          <div className="relative min-h-0 w-full flex-1">
            {/* Floating Slide-Down Chapter & Experiment Browser Drawer */}
            {expPickerOpen && (
              <div className="animate-hud-drop pointer-events-auto absolute inset-x-2 top-2 z-30 max-h-[65%] overflow-y-auto rounded-2xl border border-amber-400/45 bg-white/95 p-3 shadow-2xl backdrop-blur-md">
                <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
                  <span className="text-xs font-extrabold text-amber-700">اختر الفصل والتجربة</span>
                  <button
                    type="button"
                    onClick={() => setExpPickerOpen(false)}
                    className="rounded-md bg-slate-900/8 p-1 text-slate-700 hover:text-[#0f172a]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-2 touch-pan-x">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((ch) => {
                    const activeCh = selectedLabChapter === ch;
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => {
                          setSelectedLabChapter(ch);
                          const first = sourceExperiments.find((e) => e.chapterId === ch);
                          if (first) {
                            onSelectExperiment(first.id);
                            setViewTab('3d');
                          }
                        }}
                        className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold whitespace-nowrap ${
                          activeCh
                            ? 'bg-[#facc15] text-[#0f172a]'
                            : 'bg-[#f4f7fb] text-slate-700 hover:text-[#0f172a]'
                        }`}
                      >
                        فصل {ch}
                      </button>
                    );
                  })}
                </div>
                {chapterExperiments.length > 0 && (
                  <div className="grid gap-1.5 sm:grid-cols-2 md:grid-cols-3">
                    {chapterExperiments.map((exp) => {
                      const active = exp.id === activeExp.id;
                      const done = completedIds.includes(exp.id);
                      return (
                        <button
                          key={exp.id}
                          type="button"
                          onClick={() => {
                            onSelectExperiment(exp.id);
                            setViewTab('3d');
                            setExpPickerOpen(false);
                          }}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-right text-xs ${
                            active
                              ? exp.isVisualReferenceExtra
                                ? 'border-amber-400 bg-amber-500/20 text-[#0f172a] font-bold'
                                : 'border-amber-400 bg-blue-100/80 text-[#0f172a] font-bold'
                              : 'border-slate-200 bg-[#f4f7fb] text-slate-800 hover:border-amber-400/45'
                          }`}
                        >
                          <span className="truncate">{exp.title}</span>
                          {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

              <div className="relative h-full w-full">
              {viewTab === '3d' ? (
                <>
                  <LabWorkbench3D
                    simMode={activeExp.simMode}
                    experimentId={activeExp.id}
                    simState={simState}
                    cameraResetSignal={cameraResetSignal}
                    cameraView={cameraView}
                    zoomSignal={zoomSignal}
                    dragEnabled={dragEnabled}
                    isSmartBoard={isSmart}
                    theme={theme}
                    onDirectStateChange={(patch) => setSimState((prev) => ({ ...prev, ...patch }))}
                    onInspectApparatus={(tag) => setInspectedTag(tag)}
                  />
                  {/* Compact Horizontal 3D Camera Controls Dock at Top-Left */}
                  <div
                    className={`pointer-events-auto absolute left-2 top-2 z-20 flex flex-row items-center gap-0.5 rounded-xl border p-0.5 shadow-lg ${
                      isLight
                        ? 'border-slate-300/85 bg-white/95 text-slate-700'
                        : 'border-sky-400/45 bg-[#09162b]/95 text-sky-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setZoomSignal((z) => ({ delta: -1.4, seq: z.seq + 1 }))}
                      className={`flex h-7 w-7 items-center justify-center rounded-lg transition active:scale-95 sm:h-8 sm:w-8 ${
                        isLight ? 'hover:bg-blue-50' : 'hover:bg-[#142d54] hover:text-white'
                      }`}
                      title="تكبير (تقريب الكاميرا)"
                      aria-label="تكبير"
                    >
                      <ZoomIn className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setZoomSignal((z) => ({ delta: 1.4, seq: z.seq + 1 }))}
                      className={`flex h-7 w-7 items-center justify-center rounded-lg transition active:scale-95 sm:h-8 sm:w-8 ${
                        isLight ? 'hover:bg-blue-50' : 'hover:bg-[#142d54] hover:text-white'
                      }`}
                      title="تصغير (إبعاد الكاميرا)"
                      aria-label="تصغير"
                    >
                      <ZoomOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                    <div className={`h-4 w-px ${isLight ? 'bg-slate-200' : 'bg-sky-500/25'}`} />
                    <button
                      type="button"
                      onClick={() => setCameraResetSignal((n) => n + 1)}
                      className={`flex h-7 w-7 items-center justify-center rounded-lg transition active:scale-95 sm:h-8 sm:w-8 ${
                        isLight ? 'hover:bg-blue-50' : 'hover:bg-[#142d54] hover:text-white'
                      }`}
                      title="إعادة توسيط الكاميرا"
                      aria-label="توسيط الكاميرا"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </>
              ) : (
                <SchematicView simMode={activeExp.simMode} simState={simState} rcHistory={rcHistory} />
              )}
            </div>

            {/* Contextual Popup when tapping any 3D object in guided simulation */}
            {viewTab === '3d' && inspectedTag && !expPickerOpen && (() => {
              const m = activeExp.simMode;
              let title = 'خيارات العنصر';
              let chips: { label: string; active: boolean; onClick: () => void }[] = [];

              if (m === 'magnetism_field') {
                title = inspectedTag === 'compass' ? 'البوصلة والمجال:' : 'إضافات للمغناطيس:';
                chips = [
                  { label: 'بدون حاجز', active: simState.barrierType === 'none', onClick: () => setSimState((p) => ({ ...p, barrierType: 'none' })) },
                  { label: '+ حاجز كارتون', active: simState.barrierType === 'cardboard', onClick: () => setSimState((p) => ({ ...p, barrierType: 'cardboard' })) },
                  { label: '+ حاجز ماء', active: simState.barrierType === 'water', onClick: () => setSimState((p) => ({ ...p, barrierType: 'water' })) },
                  { label: '+ يد إنسان', active: simState.barrierType === 'hand', onClick: () => setSimState((p) => ({ ...p, barrierType: 'hand' })) },
                  { label: simState.showIronFilings ? 'إخفاء برادة الحديد' : '+ برادة حديد', active: simState.showIronFilings, onClick: () => setSimState((p) => ({ ...p, showIronFilings: !p.showIronFilings })) },
                ];
              } else if (activeExp.id === 'ch1_charges_attraction_repulsion') {
                title = inspectedTag === 'rod2' ? 'الساق المقرّبة:' : 'تبديل نوع الساقين (ص 11):';
                chips = [
                  { label: 'معلقة: مطاط (−)', active: simState.q1Uc < 0, onClick: () => setSimState((p) => ({ ...p, q1Uc: -5 })) },
                  { label: 'معلقة: زجاج (+)', active: simState.q1Uc > 0, onClick: () => setSimState((p) => ({ ...p, q1Uc: 5 })) },
                  { label: 'مقربة: مطاط (−)', active: simState.q2Uc < 0, onClick: () => setSimState((p) => ({ ...p, q2Uc: -5 })) },
                  { label: 'مقربة: زجاج (+)', active: simState.q2Uc > 0, onClick: () => setSimState((p) => ({ ...p, q2Uc: 5 })) },
                ];
              } else if (m === 'electrostatics_charging' || m === 'electroscope_lab') {
                title = inspectedTag === 'sphere' || inspectedTag === 'electroscope' ? 'إضافات للشحن:' : 'خيارات الساق:';
                chips = [
                  { label: 'ساق زجاج (+)', active: simState.rodPolarity === 'positive', onClick: () => setSimState((p) => ({ ...p, rodPolarity: 'positive' })) },
                  { label: 'ساق مطاط (−)', active: simState.rodPolarity === 'negative', onClick: () => setSimState((p) => ({ ...p, rodPolarity: 'negative' })) },
                  { label: simState.grounded ? 'فصل التأريض' : '+ سلك تأريض', active: simState.grounded, onClick: () => setSimState((p) => ({ ...p, grounded: !p.grounded })) },
                  { label: 'طريقة: حث', active: simState.chargeMethod === 'induction', onClick: () => setSimState((p) => ({ ...p, chargeMethod: 'induction' })) },
                  { label: 'تماس', active: simState.chargeMethod === 'contact', onClick: () => setSimState((p) => ({ ...p, chargeMethod: 'contact' })) },
                ];
              } else if (m === 'circuit_rc_visual') {
                title = 'أوضاع المتسعة والمفتاح:';
                chips = [
                  { label: 'شحن', active: simState.rcSwitch === 'charge', onClick: () => setRcMode('charge') },
                  { label: 'فصل (0A)', active: simState.rcSwitch === 'off', onClick: () => setRcMode('off') },
                  { label: 'تفريغ', active: simState.rcSwitch === 'discharge', onClick: () => setRcMode('discharge') },
                ];
              } else if (m === 'circuit_ohms_law') {
                title = 'إعدادات الدائرة:';
                chips = [
                  { label: 'مفردة', active: simState.circuitMode === 'single', onClick: () => setSimState((p) => ({ ...p, circuitMode: 'single' })) },
                  { label: 'توالي', active: simState.circuitMode === 'series', onClick: () => setSimState((p) => ({ ...p, circuitMode: 'series' })) },
                  { label: 'توازي', active: simState.circuitMode === 'parallel', onClick: () => setSimState((p) => ({ ...p, circuitMode: 'parallel' })) },
                  { label: simState.switchClosed ? 'فتح المفتاح' : 'إغلاق المفتاح', active: simState.switchClosed, onClick: () => setSimState((p) => ({ ...p, switchClosed: !p.switchClosed })) },
                ];
              } else if (m === 'battery_lemon_cell') {
                title = 'نوع الخلية:';
                chips = [
                  { label: 'خلية ليمون', active: simState.cellType === 'lemon', onClick: () => setSimState((p) => ({ ...p, cellType: 'lemon' })) },
                  { label: 'كلفانية (H₂SO₄)', active: simState.cellType === 'voltaic', onClick: () => setSimState((p) => ({ ...p, cellType: 'voltaic' })) },
                ];
              } else if (m === 'power_safety_lab') {
                title = 'توصيل الأجهزة المنزلية:';
                chips = [
                  { label: 'سخان', active: simState.mainsAppliances.heater, onClick: () => setSimState((p) => ({ ...p, mainsAppliances: { ...p.mainsAppliances, heater: !p.mainsAppliances.heater } })) },
                  { label: 'مكواة', active: simState.mainsAppliances.iron, onClick: () => setSimState((p) => ({ ...p, mainsAppliances: { ...p.mainsAppliances, iron: !p.mainsAppliances.iron } })) },
                  { label: 'غسالة', active: simState.mainsAppliances.washer, onClick: () => setSimState((p) => ({ ...p, mainsAppliances: { ...p.mainsAppliances, washer: !p.mainsAppliances.washer } })) },
                  { label: 'مصباح', active: simState.mainsAppliances.lamp, onClick: () => setSimState((p) => ({ ...p, mainsAppliances: { ...p.mainsAppliances, lamp: !p.mainsAppliances.lamp } })) },
                  ...(simState.fuseBlown
                    ? [{ label: 'استبدال الفاصم', active: false, onClick: () => setSimState((p) => ({ ...p, fuseBlown: false })) }]
                    : []),
                ];
              } else if (m === 'g6_eddy_currents') {
                title = 'تبديل الصفيحة:';
                chips = [
                  { label: 'صفيحة صماء', active: simState.eddyPlateType === 'solid', onClick: () => setSimState((p) => ({ ...p, eddyPlateType: 'solid' })) },
                  { label: 'صفيحة مشققة', active: simState.eddyPlateType === 'slotted', onClick: () => setSimState((p) => ({ ...p, eddyPlateType: 'slotted' })) },
                ];
              } else if (m === 'g6_ac_inductor_lab') {
                title = 'قلب المحث:';
                chips = [
                  { label: '+ قلب حديدي', active: simState.inductorCoreIn, onClick: () => setSimState((p) => ({ ...p, inductorCoreIn: true })) },
                  { label: 'قلب هوائي', active: !simState.inductorCoreIn, onClick: () => setSimState((p) => ({ ...p, inductorCoreIn: false })) },
                ];
              } else if (m === 'g6_nuclear_lab') {
                title = 'إضافة درع إشعاع:';
                chips = [
                  { label: 'بدون درع', active: simState.radiationShield === 'none', onClick: () => setSimState((p) => ({ ...p, radiationShield: 'none' })) },
                  { label: '+ ورق', active: simState.radiationShield === 'paper', onClick: () => setSimState((p) => ({ ...p, radiationShield: 'paper' })) },
                  { label: '+ ألمنيوم', active: simState.radiationShield === 'aluminum', onClick: () => setSimState((p) => ({ ...p, radiationShield: 'aluminum' })) },
                  { label: '+ رصاص', active: simState.radiationShield === 'lead', onClick: () => setSimState((p) => ({ ...p, radiationShield: 'lead' })) },
                ];
              } else if (m === 'energy_sources_lab') {
                title = 'مصدر الطاقة:';
                chips = [
                  { label: 'لوح شمسي', active: simState.energySource === 'solar', onClick: () => setSimState((p) => ({ ...p, energySource: 'solar' })) },
                  { label: 'توربين رياح', active: simState.energySource === 'wind', onClick: () => setSimState((p) => ({ ...p, energySource: 'wind' })) },
                  { label: 'عنفة مائية', active: simState.energySource === 'hydro', onClick: () => setSimState((p) => ({ ...p, energySource: 'hydro' })) },
                ];
              } else if (m === 'coulomb_lab') {
                title = 'خيارات الشحنتين:';
                chips = [
                  { label: simState.showFieldLines ? 'إخفاء خطوط المجال' : '+ خطوط المجال', active: simState.showFieldLines, onClick: () => setSimState((p) => ({ ...p, showFieldLines: !p.showFieldLines })) },
                  { label: 'عكس q₂', active: false, onClick: () => setSimState((p) => ({ ...p, q2Uc: -p.q2Uc })) },
                ];
              }

              if (chips.length === 0) return null;
              return (
                <div className="lab-glass animate-hud-pop pointer-events-auto absolute bottom-12 left-1/2 z-20 flex max-w-[96%] -translate-x-1/2 items-center gap-1.5 overflow-x-auto rounded-xl px-2.5 py-1.5 text-[11px] touch-pan-x">
                  <span className="shrink-0 font-extrabold text-amber-700 whitespace-nowrap">{title}</span>
                  {chips.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      onClick={c.onClick}
                      className={`shrink-0 rounded-lg px-2.5 py-1 font-bold transition whitespace-nowrap ${
                        c.active
                          ? 'bg-[#facc15] text-[#0f172a]'
                          : 'border border-slate-200 bg-[#e8f0fe] text-slate-900 hover:border-amber-400/60'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setInspectedTag(null)}
                    className="shrink-0 rounded-md p-1 text-slate-500 hover:text-[#0f172a]"
                    title="إغلاق"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })()}

            {/* Floating Steps Overlay directly inside the 3D screen */}
            {showStepsDrawer && (
              <div className="animate-hud-pop pointer-events-auto absolute inset-x-2 bottom-11 z-30 max-h-[58%] overflow-y-auto rounded-2xl border border-amber-500/30 bg-white/96 p-3.5 shadow-2xl backdrop-blur-md">
                <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-1.5">
                  <span className="text-xs font-extrabold text-amber-700">خطوات العمل والاستنتاج</span>
                  <button
                    type="button"
                    onClick={() => setShowStepsDrawer(false)}
                    className="rounded-md bg-slate-900/8 p-1 text-slate-700 hover:text-[#0f172a]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <h3 className="text-xs font-bold text-amber-700">خطوات العمل</h3>
                    <ol className="mt-1.5 list-decimal space-y-1 pr-4 text-xs text-slate-800">
                      {activeExp.steps.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-amber-700">الاستنتاج العلمي</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-800">{activeExp.conclusion}</p>
                    <p className="mt-1.5 text-[11px] text-slate-500">{activeExp.explanation}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Compact On-Screen Bottom Action HUD Bar or Focus-Mode Restore Chip */}
            {hudHidden ? (
              <button
                type="button"
                onClick={() => setHudHidden(false)}
                className="lab-glass animate-hud-pop pointer-events-auto absolute right-2 bottom-2 z-20 flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold text-amber-900 hover:border-amber-400/50"
              >
                <Eye className="h-3.5 w-3.5 text-amber-700" />
                إظهار الواجهة
              </button>
            ) : (
              <div className="lab-glass animate-hud-pop pointer-events-auto absolute inset-x-2 bottom-1.5 z-20 flex items-center justify-between gap-1.5 overflow-x-auto rounded-xl px-2 py-1 touch-pan-x">
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    onClick={() => setSimState((p) => ({ ...p, isRunning: !p.isRunning }))}
                    className={`flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-extrabold whitespace-nowrap shadow-sm ${
                      simState.isRunning
                        ? 'bg-[#facc15] text-[#0f172a] hover:bg-amber-400'
                        : 'bg-emerald-500 text-white hover:bg-emerald-400'
                    }`}
                  >
                    {simState.isRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {simState.isRunning ? 'إيقاف' : 'تشغيل'}
                  </button>
                  <button
                    onClick={resetExperiment}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 bg-[#e8f0fe] px-2 py-1 text-[11px] font-bold text-slate-800 hover:border-amber-400/45 hover:bg-blue-100 whitespace-nowrap sm:px-2.5"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    إعادة
                  </button>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    onClick={() => onMarkComplete(activeExp.id)}
                    className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold whitespace-nowrap sm:px-2.5 ${
                      isDone
                        ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-700'
                        : 'border-slate-300/80 bg-amber-500/10 text-amber-900 hover:bg-amber-500/20'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {isDone ? 'منجزة ✓' : 'إتمام'}
                  </button>
                  <button
                    onClick={() => onOpenExperimentCard(activeExp)}
                    className="rounded-lg border border-slate-200 bg-[#e8f0fe] px-2 py-1 text-[11px] font-bold text-slate-800 hover:border-amber-400/45 hover:text-amber-900 whitespace-nowrap sm:px-2.5"
                  >
                    البطاقة
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <SmartLabToolsDrawer
        open={toolsOpen}
        onClose={() => setToolsOpen(false)}
        grade={grade}
        activeTabContext={viewTab}
        experimentTitle={activeExp.title}
        objective={activeExp.objective}
        conclusion={activeExp.conclusion}
        liveSummaryText={`${telemetry.mainLabel}: ${telemetry.mainValue} | ${telemetry.sub1Label}: ${telemetry.sub1Value} | ${telemetry.sub2Label}: ${telemetry.sub2Value}`}
        flowSpeedMult={flowSpeedMult}
        onChangeFlowSpeedMult={setFlowSpeedMult}
        presenterMode={fullscreen}
        onTogglePresenterMode={() => {
          setFullscreen((v) => !v);
          setHudHidden(false);
        }}
      />
    </div>
  );
};
