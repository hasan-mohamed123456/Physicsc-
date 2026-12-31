export type InstrumentKind =
  // Power & Sources (12)
  | 'psu'
  | 'high_voltage_psu'
  | 'battery_1_5v'
  | 'battery_9v'
  | 'car_battery'
  | 'lemon_cell'
  | 'hand_generator'
  | 'ac_generator'
  | 'signal_generator'
  | 'step_up_coil'
  | 'thermoelectric_gen'
  | 'transformer'
  // Measuring Instruments (20)
  | 'ammeter'
  | 'ac_ammeter'
  | 'milliammeter'
  | 'microammeter'
  | 'voltmeter'
  | 'ac_voltmeter'
  | 'millivoltmeter'
  | 'kilovoltmeter'
  | 'galvanometer'
  | 'ohmmeter'
  | 'multimeter'
  | 'wattmeter'
  | 'capacitance_meter'
  | 'teslameter'
  | 'frequency_meter'
  | 'thermometer'
  | 'electrometer'
  | 'spectrometer'
  | 'oscilloscope'
  | 'lux_meter'
  // Circuit Elements & Loads (24)
  | 'resistor_box'
  | 'rheostat'
  | 'potentiometer'
  | 'fixed_resistor'
  | 'capacitor'
  | 'capacitor_bank'
  | 'parallel_plate_cap'
  | 'inductor_coil'
  | 'knife_switch'
  | 'switch_3way'
  | 'push_button'
  | 'relay_switch'
  | 'fuse_holder'
  | 'circuit_breaker'
  | 'bulb'
  | 'neon_lamp'
  | 'spark_gap'
  | 'led_diode'
  | 'pn_diode'
  | 'bridge_rectifier'
  | 'dc_motor'
  | 'fan_load'
  | 'buzzer'
  | 'heater_coil'
  // Electrostatics (9)
  | 'electroscope'
  | 'metal_sphere'
  | 'rubber_rod'
  | 'ebonite_rod'
  | 'glass_rod'
  | 'silk_cloth'
  | 'fur_cloth'
  | 'van_de_graaff'
  | 'pith_balls'
  // Magnetism & Induction (10)
  | 'bar_magnet'
  | 'horseshoe_magnet'
  | 'compass'
  | 'magnetic_dip_needle'
  | 'solenoid'
  | 'electromagnet'
  | 'iron_filings'
  | 'pickup_coil'
  | 'earth_inductor'
  | 'eddy_pendulum'
  // Optics, Modern, Nuclear & Energy (18)
  | 'prism'
  | 'convex_lens'
  | 'concave_mirror'
  | 'diffraction_grating'
  | 'color_filter'
  | 'laser_pointer'
  | 'polarizer'
  | 'young_slit_screen'
  | 'dielectric_slab'
  | 'photoelectric_cell'
  | 'npn_transistor'
  | 'spectrum_tube'
  | 'geiger_counter'
  | 'radioactive_source'
  | 'radiation_shield'
  | 'solar_panel'
  | 'wind_turbine'
  | 'hydro_turbine';

export type InstrumentCategory =
  | 'power'
  | 'meters'
  | 'circuit'
  | 'electrostatics'
  | 'magnetism'
  | 'optics_energy';

export type WireTerminal = 'pos' | 'neg' | 'earth';

export interface WireColorOption {
  id: string;
  label: string;
  hex: string;
  terminal: WireTerminal;
}

export const WIRE_COLORS: WireColorOption[] = [
  { id: 'red', label: 'موجب (+) — أحمر', hex: '#ef4444', terminal: 'pos' },
  { id: 'blue', label: 'سالب (−) — أزرق', hex: '#2563eb', terminal: 'neg' },
  { id: 'green', label: 'تأريض (E) — أخضر', hex: '#10b981', terminal: 'earth' },
];

export interface CustomWire {
  id: string;
  fromId: string;
  toId: string;
  fromTerminal: WireTerminal;
  toTerminal: WireTerminal;
  color: string;
  animated: boolean;
}

export interface InstrumentCatalogItem {
  kind: InstrumentKind;
  name: string;
  shortLabel: string;
  category: InstrumentCategory;
  categoryLabel: string;
  chapterRef: string;
  accent: string;
  unitLabel: string;
  defaultValue: number;
  minValue: number;
  maxValue: number;
  stepValue: number;
  description: string;
  /** Offset of left (+) and right (-) terminal jacks in local instrument coordinates */
  posOffset?: [number, number, number];
  negOffset?: [number, number, number];
}

export interface PlacedInstrument {
  id: string;
  kind: InstrumentKind;
  slotIndex: number;
  rotationY: number;
  value: number;
  /** Optional free-form continuous tabletop coordinates (overrides slotIndex when present) */
  x?: number;
  z?: number;
}

export interface BenchSlot {
  index: number;
  col: number;
  row: number;
  x: number;
  z: number;
  label: string;
}

// 5 × 3 = 15 snapped slots on the cutting mat (plenty of breathing room for instruments + wires)
export const BENCH_SLOTS: BenchSlot[] = (() => {
  const cols = 5;
  const rows = 3;
  const spacingX = 2.02;
  const spacingZ = 1.72;
  const slots: BenchSlot[] = [];
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({
        index: idx,
        col: c,
        row: r,
        x: Number(((c - (cols - 1) / 2) * spacingX).toFixed(2)),
        z: Number(((r - (rows - 1) / 2) * spacingZ).toFixed(2)),
        label: `${String.fromCharCode(65 + r)}${c + 1}`,
      });
      idx++;
    }
  }
  return slots;
})();

export const INSTRUMENT_CATALOG: InstrumentCatalogItem[] = [
  // ───────── 1. Power & Sources (8) ─────────
  {
    kind: 'psu',
    name: 'مجهّز قدرة مستمر (DC Power)',
    shortLabel: 'مجهّز DC',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 3 و 4',
    accent: '#ef4444',
    unitLabel: 'V',
    defaultValue: 12,
    minValue: 0,
    maxValue: 24,
    stepValue: 1,
    description: 'مصدر تيار مستمر متغير الجهد لتغذية الدوائر الكهربائية.',
    posOffset: [-0.45, 0.25, 0.56],
    negOffset: [0.45, 0.25, 0.56],
  },
  {
    kind: 'high_voltage_psu',
    name: 'مجهّز جهد عالي (EHT 0–5 kV)',
    shortLabel: 'مجهز جهد عالي',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'السادس العلمي ف6 وف8',
    accent: '#f43f5e',
    unitLabel: 'kV',
    defaultValue: 2.5,
    minValue: 0,
    maxValue: 5,
    stepValue: 0.5,
    description: 'مصدر جهد عالي لتشغيل أنابيب التفريغ الغازي وفرجة الشرارة والكشاف.',
    posOffset: [-0.46, 0.24, 0.54],
    negOffset: [0.46, 0.24, 0.54],
  },
  {
    kind: 'battery_1_5v',
    name: 'بطارية جافة 1.5V (AA)',
    shortLabel: 'بطارية 1.5V',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 4',
    accent: '#f59e0b',
    unitLabel: 'V',
    defaultValue: 1.5,
    minValue: 1.5,
    maxValue: 1.5,
    stepValue: 0.5,
    description: 'خلية جافة قياسية بقوة دافعة كهربائية 1.5 فولط.',
    posOffset: [-0.48, 0.3, 0.05],
    negOffset: [0.48, 0.3, 0.05],
  },
  {
    kind: 'battery_9v',
    name: 'بطارية 9V (PP3)',
    shortLabel: 'بطارية 9V',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 3 و 4',
    accent: '#fb923c',
    unitLabel: 'V',
    defaultValue: 9,
    minValue: 3,
    maxValue: 9,
    stepValue: 1,
    description: 'بطارية مستطيلة 9 فولط مثالية لتجارب أوم والمصباح والحث الذاتي.',
    posOffset: [-0.22, 1.02, 0.12],
    negOffset: [0.22, 1.02, 0.12],
  },
  {
    kind: 'car_battery',
    name: 'بطارية سيارة (12V رصاص-حامض)',
    shortLabel: 'بطارية سيارة',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 4',
    accent: '#ef4444',
    unitLabel: 'V',
    defaultValue: 12,
    minValue: 6,
    maxValue: 24,
    stepValue: 1,
    description: 'بطارية عالية التيار بقدرة 12 فولط لتشغيل المحركات والملفات الكبيرة.',
    posOffset: [-0.45, 0.98, 0.25],
    negOffset: [0.45, 0.98, 0.25],
  },
  {
    kind: 'lemon_cell',
    name: 'خلية كلفانية بسيطة / ليمون',
    shortLabel: 'خلية بسيطة',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 4',
    accent: '#10b981',
    unitLabel: '%',
    defaultValue: 85,
    minValue: 30,
    maxValue: 100,
    stepValue: 5,
    description: 'تحوّل الطاقة الكيميائية إلى كهربائية بقطبي النحاس (+) والخارصين (−).',
    posOffset: [-0.24, 1.48, 0],
    negOffset: [0.24, 1.48, 0],
  },
  {
    kind: 'hand_generator',
    name: 'مولد كهربائي يدوي (Dynamo)',
    shortLabel: 'مولد يدوي',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 6',
    accent: '#f59e0b',
    unitLabel: 'V',
    defaultValue: 6,
    minValue: 0,
    maxValue: 18,
    stepValue: 1,
    description: 'مولد يُدار باليد لإنتاج جهد كهربائي يزداد مع سرعة التدوير.',
    posOffset: [-0.45, 0.24, 0.42],
    negOffset: [0.45, 0.24, 0.42],
  },
  {
    kind: 'ac_generator',
    name: 'مولد تيار متناوب (AC Generator)',
    shortLabel: 'مولد AC',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 6 والسادس ف3',
    accent: '#38bdf8',
    unitLabel: 'RPM',
    defaultValue: 120,
    minValue: 0,
    maxValue: 300,
    stepValue: 15,
    description: 'يحوّل الطاقة الميكانيكية إلى كهربائية متناوبة عبر دوران ملف في مجال مغناطيسي.',
    posOffset: [-0.45, 0.25, 0.45],
    negOffset: [0.45, 0.25, 0.45],
  },
  {
    kind: 'signal_generator',
    name: 'مولد إشارات وترددات (Signal Generator)',
    shortLabel: 'مولد تردد',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'السادس العلمي ف3',
    accent: '#06b6d4',
    unitLabel: 'Hz',
    defaultValue: 50,
    minValue: 10,
    maxValue: 500,
    stepValue: 10,
    description: 'مصدر تيار متناوب متغير التردد لتجارب الرنين والرادة الحثية والسعوية.',
    posOffset: [-0.46, 0.24, 0.54],
    negOffset: [0.46, 0.24, 0.54],
  },
  {
    kind: 'step_up_coil',
    name: 'ملف إشعال رومكورف (جهد نبضي عالي)',
    shortLabel: 'ملف رومكورف',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'السادس العلمي ف2',
    accent: '#f59e0b',
    unitLabel: 'kV',
    defaultValue: 3,
    minValue: 1,
    maxValue: 6,
    stepValue: 0.5,
    description: 'ملف حث متبادل يولد شرارة عالية الفولطية بين قطبيه النحاسيين.',
    posOffset: [-0.52, 0.24, 0.42],
    negOffset: [0.52, 0.24, 0.42],
  },
  {
    kind: 'thermoelectric_gen',
    name: 'مولد كهروحراري (تأثير سيبك)',
    shortLabel: 'مولد حراري',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 4 و 5',
    accent: '#fb923c',
    unitLabel: 'mV',
    defaultValue: 450,
    minValue: 0,
    maxValue: 1500,
    stepValue: 50,
    description: 'يولّد جهداً كهربائياً بالملي فولط من فرق درجات الحرارة بين لوحيه.',
    posOffset: [-0.42, 0.22, 0.36],
    negOffset: [0.42, 0.22, 0.36],
  },
  {
    kind: 'transformer',
    name: 'محولة كهربائية (قلب حديدي)',
    shortLabel: 'محولة',
    category: 'power',
    categoryLabel: 'مصادر',
    chapterRef: 'الفصل 7',
    accent: '#a855f7',
    unitLabel: 'N₂/N₁',
    defaultValue: 2,
    minValue: 0.25,
    maxValue: 4,
    stepValue: 0.25,
    description: 'ترفع أو تخفض الفولطية المتناوبة (AC) بمبدأ الحث المتبادل.',
    posOffset: [-0.6, 0.25, 0.35],
    negOffset: [0.6, 0.25, 0.35],
  },

  // ───────── 2. Measuring Instruments (15) ─────────
  {
    kind: 'ammeter',
    name: 'أميتر رقمي (Ammeter)',
    shortLabel: 'أميتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 3',
    accent: '#eab308',
    unitLabel: 'A',
    defaultValue: 0,
    minValue: 0,
    maxValue: 10,
    stepValue: 0.1,
    description: 'يقيس شدة التيار الكهربائي الفعلي المار في الدائرة المغلقة (يُربط على التوالي).',
    posOffset: [-0.44, 0.24, 0.54],
    negOffset: [0.44, 0.24, 0.54],
  },
  {
    kind: 'ac_ammeter',
    name: 'أميتر تيار متناوب (AC RMS Ammeter)',
    shortLabel: 'أميتر AC',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'السادس العلمي ف3',
    accent: '#38bdf8',
    unitLabel: 'A~',
    defaultValue: 0,
    minValue: 0,
    maxValue: 15,
    stepValue: 0.1,
    description: 'يقيس المقدار المؤثر لشدة التيار المتناوب (Ieff) في دوائر AC.',
    posOffset: [-0.44, 0.24, 0.54],
    negOffset: [0.44, 0.24, 0.54],
  },
  {
    kind: 'milliammeter',
    name: 'ملي أميتر رقمي (Milliammeter)',
    shortLabel: 'ملي أميتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 3 والسادس ف6 وف7',
    accent: '#14b8a6',
    unitLabel: 'mA',
    defaultValue: 0,
    minValue: 0,
    maxValue: 2000,
    stepValue: 1,
    description: 'يقيس التيارات الكهربائية الصغيرة بوحدة الملي أمبير (mA) بدقة عالية.',
    posOffset: [-0.42, 0.24, 0.52],
    negOffset: [0.42, 0.24, 0.52],
  },
  {
    kind: 'microammeter',
    name: 'مايكرو أميتر حساس (Microammeter)',
    shortLabel: 'مايكرو أميتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'السادس العلمي ف6 وف7',
    accent: '#10b981',
    unitLabel: 'µA',
    defaultValue: 0,
    minValue: 0,
    maxValue: 1000,
    stepValue: 1,
    description: 'مقياس فائق الحساسية لتيار الخلية الكهروضوئية وتيار القاعدة في الترانزستور (µA).',
    posOffset: [-0.42, 0.24, 0.52],
    negOffset: [0.42, 0.24, 0.52],
  },
  {
    kind: 'voltmeter',
    name: 'فولتميتر رقمي (DC Voltmeter)',
    shortLabel: 'فولتميتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 3',
    accent: '#38bdf8',
    unitLabel: 'V',
    defaultValue: 0,
    minValue: 0,
    maxValue: 30,
    stepValue: 0.5,
    description: 'يقيس فرق الجهد الكهربائي بين نقطتين (يُربط على التوازي).',
    posOffset: [-0.46, 0.24, 0.56],
    negOffset: [0.46, 0.24, 0.56],
  },
  {
    kind: 'millivoltmeter',
    name: 'ملي فولتميتر رقمي (Millivoltmeter)',
    shortLabel: 'ملي فولتميتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 4 والسادس ف2',
    accent: '#60a5fa',
    unitLabel: 'mV',
    defaultValue: 0,
    minValue: 0,
    maxValue: 5000,
    stepValue: 10,
    description: 'يقيس فروق الجهد الصغيرة والجهد المحتث بدقة الملي فولط (mV).',
    posOffset: [-0.42, 0.24, 0.52],
    negOffset: [0.42, 0.24, 0.52],
  },
  {
    kind: 'ac_voltmeter',
    name: 'فولتميتر تيار متناوب (AC RMS Voltmeter)',
    shortLabel: 'فولتميتر AC',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'السادس العلمي ف3',
    accent: '#22d3ee',
    unitLabel: 'V~',
    defaultValue: 0,
    minValue: 0,
    maxValue: 50,
    stepValue: 0.5,
    description: 'يقيس المقدار المؤثر للفولطية المتناوبة (Veff) بين طرفي الحمل أو المولد.',
    posOffset: [-0.44, 0.24, 0.54],
    negOffset: [0.44, 0.24, 0.54],
  },
  {
    kind: 'kilovoltmeter',
    name: 'كيلوفولتميتر للجهد العالي (kV Meter)',
    shortLabel: 'كيلو فولتميتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'السادس العلمي ف6 وف8',
    accent: '#f43f5e',
    unitLabel: 'kV',
    defaultValue: 0,
    minValue: 0,
    maxValue: 50,
    stepValue: 0.5,
    description: 'يقيس الفولطيات العالية بالكيلوفولط في دوائر التفريغ وفان دي غراف.',
    posOffset: [-0.44, 0.24, 0.52],
    negOffset: [0.44, 0.24, 0.52],
  },
  {
    kind: 'galvanometer',
    name: 'كلفانومتر حساس (صفره بالوسط)',
    shortLabel: 'كلفانومتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 4 و 6 والسادس ف2',
    accent: '#34d399',
    unitLabel: 'mA',
    defaultValue: 0,
    minValue: -500,
    maxValue: 500,
    stepValue: 10,
    description: 'يتحسس التيارات الضعيفة والمحتثة من حركة المغناطيس ويحدد اتجاهها.',
    posOffset: [-0.44, 0.22, 0.53],
    negOffset: [0.44, 0.22, 0.53],
  },
  {
    kind: 'ohmmeter',
    name: 'أوميتر رقمي (Ohmmeter)',
    shortLabel: 'أوميتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 3',
    accent: '#fb923c',
    unitLabel: 'Ω',
    defaultValue: 0,
    minValue: 0,
    maxValue: 500,
    stepValue: 1,
    description: 'يقيس المقاومة المكافئة للدارة الكهربائية بالأوم (Ω).',
    posOffset: [-0.44, 0.22, 0.53],
    negOffset: [0.44, 0.22, 0.53],
  },
  {
    kind: 'multimeter',
    name: 'مالتيميتر متعدد القياسات (DMM)',
    shortLabel: 'مالتيميتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 3 و 4',
    accent: '#facc15',
    unitLabel: 'A/V',
    defaultValue: 0,
    minValue: 0,
    maxValue: 100,
    stepValue: 1,
    description: 'جهاز رقمي يعرض الجهد والتيار والمقاومة والقدرة معاً.',
    posOffset: [-0.36, 0.22, 0.5],
    negOffset: [0.36, 0.22, 0.5],
  },
  {
    kind: 'wattmeter',
    name: 'واطميتر لقياس القدرة الكهربائية (Wattmeter)',
    shortLabel: 'واطميتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 5',
    accent: '#f43f5e',
    unitLabel: 'W',
    defaultValue: 0,
    minValue: 0,
    maxValue: 500,
    stepValue: 1,
    description: 'يقيس القدرة الكهربائية المستهلكة مباشرة وفق العلاقة P = I × V.',
    posOffset: [-0.44, 0.24, 0.52],
    negOffset: [0.44, 0.24, 0.52],
  },
  {
    kind: 'capacitance_meter',
    name: 'مقياس السعة الكهربائية (Capacitance Meter)',
    shortLabel: 'مقياس السعة',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'السادس العلمي ف1',
    accent: '#06b6d4',
    unitLabel: 'µF',
    defaultValue: 0,
    minValue: 0,
    maxValue: 500,
    stepValue: 1,
    description: 'يقيس السعة المكافئة للمتسعات المربوطة وتأثير العازل الكهربائي.',
    posOffset: [-0.4, 0.24, 0.5],
    negOffset: [0.4, 0.24, 0.5],
  },
  {
    kind: 'teslameter',
    name: 'تسلا ميتر لقياس المجال المغناطيسي (Gaussmeter)',
    shortLabel: 'تسلا ميتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 2 و 6 والسادس ف2',
    accent: '#818cf8',
    unitLabel: 'mT',
    defaultValue: 0,
    minValue: 0,
    maxValue: 500,
    stepValue: 1,
    description: 'يقيس كثافة الفيض المغناطيسي (B) بالملي تسلا عند تقريبه من أي مغناطيس أو ملف.',
  },
  {
    kind: 'frequency_meter',
    name: 'مقياس التردد الرقمي (Frequency Meter)',
    shortLabel: 'مقياس التردد',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'السادس العلمي ف3',
    accent: '#22d3ee',
    unitLabel: 'Hz',
    defaultValue: 50,
    minValue: 0,
    maxValue: 500,
    stepValue: 1,
    description: 'يقيس تردد التيار المتناوب (Hz) الصادر من المولد أو مولد الإشارات.',
    posOffset: [-0.42, 0.24, 0.5],
    negOffset: [0.42, 0.24, 0.5],
  },
  {
    kind: 'thermometer',
    name: 'محرار رقمي بمزدوج حراري (°C)',
    shortLabel: 'محرار رقمي',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الفصل 5',
    accent: '#fb923c',
    unitLabel: '°C',
    defaultValue: 25,
    minValue: 0,
    maxValue: 200,
    stepValue: 1,
    description: 'يرصد ارتفاع درجة الحرارة الناتجة عن الطاقة الحرارية (جول) في السخّان والمصابيح.',
  },
  {
    kind: 'electrometer',
    name: 'إلكترومتر رقمي للشحنة الساكنة (nC)',
    shortLabel: 'إلكترومتر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'الثالث المتوسط ف1',
    accent: '#c084fc',
    unitLabel: 'nC',
    defaultValue: 0,
    minValue: -200,
    maxValue: 200,
    stepValue: 1,
    description: 'يقيس مقدار ونوع الشحنة الكهربائية الساكنة (+ أو −) بالنانوكولوم.',
  },
  {
    kind: 'spectrometer',
    name: 'مطياف ضوئي رقمي (Spectrometer)',
    shortLabel: 'مطياف ضوئي',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'السادس العلمي ف8',
    accent: '#a855f7',
    unitLabel: 'nm',
    defaultValue: 632,
    minValue: 380,
    maxValue: 750,
    stepValue: 5,
    description: 'يقيس الطول الموجي (nm) للضوء الساقط من الليزر أو أنبوب الطيف.',
  },
  {
    kind: 'oscilloscope',
    name: 'راسم الإشارة (Oscilloscope)',
    shortLabel: 'راسم إشارة',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'السادس العلمي ف3',
    accent: '#22d3ee',
    unitLabel: 'Hz',
    defaultValue: 50,
    minValue: 10,
    maxValue: 200,
    stepValue: 10,
    description: 'يعرض شكل الموجة الكهربائية المتناوبة أو المستمرة مع الزمن.',
    posOffset: [-0.46, 0.24, 0.52],
    negOffset: [0.46, 0.24, 0.52],
  },
  {
    kind: 'lux_meter',
    name: 'مقياس شدة الضوء (Lux Meter)',
    shortLabel: 'مقياس ضوء',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'السادس العلمي ف5 و ف6',
    accent: '#fde047',
    unitLabel: 'lx',
    defaultValue: 200,
    minValue: 0,
    maxValue: 1000,
    stepValue: 20,
    description: 'يقيس شدة الاستضاءة الساقطة من الليزر أو المصابيح القريبة.',
    posOffset: [-0.34, 0.22, 0.45],
    negOffset: [0.34, 0.22, 0.45],
  },

  // ───────── 3. Circuit Elements & Loads (18) ─────────
  {
    kind: 'resistor_box',
    name: 'صندوق مقاومة متغير (Ω)',
    shortLabel: 'مقاومة',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 3',
    accent: '#94a3b8',
    unitLabel: 'Ω',
    defaultValue: 10,
    minValue: 1,
    maxValue: 100,
    stepValue: 1,
    description: 'مقاومة متغيرة بالأوم (Ω) للتحكم الحقيقي بشدة التيار I = V / R.',
    posOffset: [-0.46, 0.2, 0.5],
    negOffset: [0.46, 0.2, 0.5],
  },
  {
    kind: 'rheostat',
    name: 'مقاومة زالقة (Rheostat)',
    shortLabel: 'ريوستات',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 3',
    accent: '#cbd5e1',
    unitLabel: 'Ω',
    defaultValue: 15,
    minValue: 2,
    maxValue: 60,
    stepValue: 1,
    description: 'ملف سلكي بمؤشر منزلق لتغيير المقاومة بسلاسة داخل الدارة.',
    posOffset: [-0.62, 0.24, 0.3],
    negOffset: [0.62, 0.24, 0.3],
  },
  {
    kind: 'potentiometer',
    name: 'مجزئ جهد دوار دقيق (Potentiometer)',
    shortLabel: 'مجزئ جهد',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 3',
    accent: '#38bdf8',
    unitLabel: 'Ω',
    defaultValue: 20,
    minValue: 1,
    maxValue: 100,
    stepValue: 1,
    description: 'مقاومة دوارة بثلاثة أطراف لضبط المقاومة وفرق الجهد بدقة.',
    posOffset: [-0.42, 0.2, 0.36],
    negOffset: [0.42, 0.2, 0.36],
  },
  {
    kind: 'fixed_resistor',
    name: 'مقاومة كربونية ثابتة (10 Ω)',
    shortLabel: 'مقاومة 10Ω',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 3',
    accent: '#f59e0b',
    unitLabel: 'Ω',
    defaultValue: 10,
    minValue: 5,
    maxValue: 50,
    stepValue: 5,
    description: 'مقاومة سيراميكية ملوّنة الحلقات لربط التوالي والتوازي.',
    posOffset: [-0.52, 0.28, 0.0],
    negOffset: [0.52, 0.28, 0.0],
  },
  {
    kind: 'capacitor',
    name: 'متسعة كهروليتية (RC)',
    shortLabel: 'متسعة',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف1',
    accent: '#06b6d4',
    unitLabel: 'µF',
    defaultValue: 47,
    minValue: 10,
    maxValue: 220,
    stepValue: 1,
    description: 'تخزن الطاقة الكهربائية بشكل شحنة على لوحيها.',
    posOffset: [-0.28, 0.25, 0.56],
    negOffset: [0.28, 0.25, 0.56],
  },
  {
    kind: 'capacitor_bank',
    name: 'مجموعة متسعات سعة عالية (Bank)',
    shortLabel: 'بنك متسعات',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف1',
    accent: '#0ea5e9',
    unitLabel: 'µF',
    defaultValue: 220,
    minValue: 100,
    maxValue: 1000,
    stepValue: 20,
    description: 'لوح يضم 3 متسعات مربوطة معاً للحصول على سعة مكافئة كبيرة.',
    posOffset: [-0.52, 0.22, 0.36],
    negOffset: [0.52, 0.22, 0.36],
  },
  {
    kind: 'parallel_plate_cap',
    name: 'متسعة ذات صفيحتين متوازيتين',
    shortLabel: 'متسعة صفيحتين',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف1 ص12–15',
    accent: '#38bdf8',
    unitLabel: 'mm',
    defaultValue: 10,
    minValue: 3,
    maxValue: 24,
    stepValue: 1,
    description: 'لتجارب العازل الكهربائي وتغيير البعد (d) بين الصفيحتين.',
    posOffset: [-0.45, 0.24, 0.35],
    negOffset: [0.45, 0.24, 0.35],
  },
  {
    kind: 'inductor_coil',
    name: 'محث صرف / ملف حث ذاتي (L)',
    shortLabel: 'محث (L)',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف2 وف3',
    accent: '#d97706',
    unitLabel: 'mH',
    defaultValue: 120,
    minValue: 20,
    maxValue: 500,
    stepValue: 20,
    description: 'ملف نحاسي يبدي رادة حثية XL = 2πfL عند مرور التيار المتناوب.',
    posOffset: [-0.55, 0.26, 0.32],
    negOffset: [0.55, 0.26, 0.32],
  },
  {
    kind: 'knife_switch',
    name: 'مفتاح سكيني مفرد (تشغيل / إطفاء)',
    shortLabel: 'مفتاح مفرد',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 3',
    accent: '#fbbf24',
    unitLabel: 'حالة',
    defaultValue: 1,
    minValue: 0,
    maxValue: 1,
    stepValue: 1,
    description: 'انقر عليه لتشغيل الدائرة (1) أو إطفائها وقطع التيار تماماً (0).',
    posOffset: [-0.45, 0.32, 0],
    negOffset: [0.45, 0.32, 0],
  },
  {
    kind: 'switch_3way',
    name: 'مفتاح قلاب ثلاثي (شحن/فصل/تفريغ)',
    shortLabel: 'مفتاح ثلاثي',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف1',
    accent: '#f59e0b',
    unitLabel: 'وضع',
    defaultValue: 0,
    minValue: -1,
    maxValue: 1,
    stepValue: 1,
    description: 'يتحكم بالشحن (1) أو الفصل (0 — يقطع التيار) أو التفريغ (−1).',
    posOffset: [-0.56, 0.36, 0],
    negOffset: [0.56, 0.36, 0],
  },
  {
    kind: 'push_button',
    name: 'زر ضاغط لحظي (Push Button)',
    shortLabel: 'زر ضاغط',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 3',
    accent: '#22c55e',
    unitLabel: 'حالة',
    defaultValue: 0,
    minValue: 0,
    maxValue: 1,
    stepValue: 1,
    description: 'مفتاح يمرّر التيار فقط عند ضغطه وتشغيله.',
    posOffset: [-0.42, 0.24, 0.25],
    negOffset: [0.42, 0.24, 0.25],
  },
  {
    kind: 'relay_switch',
    name: 'مرحّل كهرومغناطيسي (Relay Switch)',
    shortLabel: 'مرحّل',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 6',
    accent: '#38bdf8',
    unitLabel: 'حالة',
    defaultValue: 1,
    minValue: 0,
    maxValue: 1,
    stepValue: 1,
    description: 'مفتاح كهرومغناطيسي يُغلق ويُفتح تلقائياً بالملف والمغناطيس الكهربائي.',
    posOffset: [-0.46, 0.22, 0.36],
    negOffset: [0.46, 0.22, 0.36],
  },
  {
    kind: 'fuse_holder',
    name: 'فاصم أمان زجاجي (Fuse)',
    shortLabel: 'فاصم أمان',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 5',
    accent: '#f87171',
    unitLabel: 'A',
    defaultValue: 5,
    minValue: 1,
    maxValue: 20,
    stepValue: 1,
    description: 'ينصهر ويقطع الدائرة تلقائياً إذا تجاوز التيار الحد المسموح به.',
    posOffset: [-0.5, 0.32, 0],
    negOffset: [0.5, 0.32, 0],
  },
  {
    kind: 'circuit_breaker',
    name: 'قاطع دورة كهربائي (MCB)',
    shortLabel: 'قاطع دورة',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 5',
    accent: '#ef4444',
    unitLabel: 'A',
    defaultValue: 10,
    minValue: 1,
    maxValue: 20,
    stepValue: 1,
    description: 'يحمي الدائرة من الحمل الزائد ويمكن إعادة تشغيله.',
    posOffset: [-0.36, 0.24, 0.38],
    negOffset: [0.36, 0.24, 0.38],
  },
  {
    kind: 'bulb',
    name: 'مصباح كهربائي مع قاعدة (6 Ω)',
    shortLabel: 'مصباح',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 3 و 5',
    accent: '#fbbf24',
    unitLabel: 'Ω',
    defaultValue: 6,
    minValue: 2,
    maxValue: 24,
    stepValue: 1,
    description: 'يتوهج بشدة تتناسب طردياً مع التيار المار في الدارة المغلقة.',
    posOffset: [-0.42, 0.2, 0.25],
    negOffset: [0.42, 0.2, 0.25],
  },
  {
    kind: 'neon_lamp',
    name: 'مصباح تفريغ نيون (Neon Bulb)',
    shortLabel: 'مصباح نيون',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف2 وف8',
    accent: '#fb923c',
    unitLabel: 'Ω',
    defaultValue: 15,
    minValue: 5,
    maxValue: 40,
    stepValue: 1,
    description: 'مصباح نيون يتوهج بالبرتقالي الساطع عند وصول جهد الحث الذاتي أو الدارة.',
    posOffset: [-0.36, 0.2, 0.28],
    negOffset: [0.36, 0.2, 0.28],
  },
  {
    kind: 'spark_gap',
    name: 'فرجة شرارة كهربائية (Spark Gap)',
    shortLabel: 'فرجة شرارة',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف4',
    accent: '#38bdf8',
    unitLabel: 'mm',
    defaultValue: 6,
    minValue: 2,
    maxValue: 20,
    stepValue: 1,
    description: 'تُظهر تفريغ شرارة كهربائية زرقاء متوهجة بين كرتين نحاسيتين عند الجهد العالي.',
    posOffset: [-0.52, 0.22, 0.28],
    negOffset: [0.52, 0.22, 0.28],
  },
  {
    kind: 'led_diode',
    name: 'ثنائي باعث للضوء (LED)',
    shortLabel: 'مصباح LED',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف7',
    accent: '#22c55e',
    unitLabel: 'Ω',
    defaultValue: 12,
    minValue: 5,
    maxValue: 30,
    stepValue: 1,
    description: 'يضيء بكفاءة عالية عند مرور التيار بالاتجاه الأمامي.',
    posOffset: [-0.28, 0.2, 0.28],
    negOffset: [0.28, 0.2, 0.28],
  },
  {
    kind: 'pn_diode',
    name: 'ثنائي بلوري (PN Diode)',
    shortLabel: 'ثنائي PN',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف7',
    accent: '#60a5fa',
    unitLabel: 'انحياز',
    defaultValue: 1,
    minValue: 0,
    maxValue: 1,
    stepValue: 1,
    description: 'يسمح بمرور التيار في الانحياز الأمامي (1) ويمنعه في العكسي (0).',
    posOffset: [-0.52, 0.26, 0],
    negOffset: [0.52, 0.26, 0],
  },
  {
    kind: 'bridge_rectifier',
    name: 'مقنطر تقويم موجة كاملة (Bridge Rectifier)',
    shortLabel: 'مقوم موجة',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف7',
    accent: '#818cf8',
    unitLabel: 'Ω',
    defaultValue: 2,
    minValue: 1,
    maxValue: 10,
    stepValue: 1,
    description: 'أربعة ثنائيات بلورية لتحويل التيار المتناوب إلى تيار مقوّم موجة كاملة.',
    posOffset: [-0.52, 0.22, 0.34],
    negOffset: [0.52, 0.22, 0.34],
  },
  {
    kind: 'dc_motor',
    name: 'محرك كهربائي مستمر (DC Motor)',
    shortLabel: 'محرك DC',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 6',
    accent: '#38bdf8',
    unitLabel: 'Ω',
    defaultValue: 5,
    minValue: 2,
    maxValue: 20,
    stepValue: 1,
    description: 'يدور محوره بسرعة تتناسب مع شدة التيار الكهربائي المار.',
    posOffset: [-0.45, 0.24, 0.4],
    negOffset: [0.45, 0.24, 0.4],
  },
  {
    kind: 'fan_load',
    name: 'مروحة كهربائية (حمل ميكانيكي)',
    shortLabel: 'مروحة',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 5',
    accent: '#0ea5e9',
    unitLabel: 'Ω',
    defaultValue: 6,
    minValue: 3,
    maxValue: 20,
    stepValue: 1,
    description: 'تدور شفراتها عند إغلاق الدائرة الكهربائية.',
    posOffset: [-0.4, 0.2, 0.36],
    negOffset: [0.4, 0.2, 0.36],
  },
  {
    kind: 'buzzer',
    name: 'جرس / طنّان كهربائي (Buzzer)',
    shortLabel: 'جرس',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 6',
    accent: '#f43f5e',
    unitLabel: 'Ω',
    defaultValue: 10,
    minValue: 5,
    maxValue: 25,
    stepValue: 1,
    description: 'يهتز ويصدر نبضاً عند مرور التيار في الدائرة المغلقة.',
    posOffset: [-0.36, 0.22, 0.35],
    negOffset: [0.36, 0.22, 0.35],
  },
  {
    kind: 'heater_coil',
    name: 'ملف تسخين حراري (Nichrome)',
    shortLabel: 'سخّان حراري',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'الفصل 5',
    accent: '#fb923c',
    unitLabel: 'Ω',
    defaultValue: 8,
    minValue: 2,
    maxValue: 24,
    stepValue: 1,
    description: 'يتوهج بالأحمر البرتقالي وفق القدرة الحرارية P = I²·R.',
    posOffset: [-0.52, 0.24, 0.28],
    negOffset: [0.52, 0.24, 0.28],
  },

  // ───────── 4. Electrostatics (6) ─────────
  {
    kind: 'electroscope',
    name: 'كشاف كهربائي (Gold-Leaf)',
    shortLabel: 'كشاف',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#facc15',
    unitLabel: '°',
    defaultValue: 0,
    minValue: 0,
    maxValue: 55,
    stepValue: 1,
    description: 'تنفرج ورقتاه الذهبيتان تلقائياً عند تقريب أي جسم مشحون منه.',
  },
  {
    kind: 'metal_sphere',
    name: 'كرة معدنية معزولة',
    shortLabel: 'كرة معدنية',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#94a3b8',
    unitLabel: 'µC',
    defaultValue: 6,
    minValue: -12,
    maxValue: 12,
    stepValue: 1,
    description: 'تحمل شحنة كهربائية موجبة أو سالبة تؤثر في الكشاف القريب.',
  },
  {
    kind: 'rubber_rod',
    name: 'ساق مطاط مشحونة (−)',
    shortLabel: 'ساق مطاط (−)',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#eab308',
    unitLabel: 'µC',
    defaultValue: -8,
    minValue: -15,
    maxValue: 0,
    stepValue: 1,
    description: 'تشحن سالباً عند دلكها بالصوف وتُفرّج ورقتي الكشاف عند تقريبها.',
  },
  {
    kind: 'ebonite_rod',
    name: 'ساق أبونيت / بلاستك مشحونة (−)',
    shortLabel: 'ساق أبونيت (−)',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#64748b',
    unitLabel: 'µC',
    defaultValue: -10,
    minValue: -16,
    maxValue: 0,
    stepValue: 1,
    description: 'تكتسب شحنة سالبة قوية عند دلكها بالفرو لشحن الكشاف بالتماس أو الحث.',
  },
  {
    kind: 'glass_rod',
    name: 'ساق زجاج مشحونة (+)',
    shortLabel: 'ساق زجاج (+)',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#7dd3fc',
    unitLabel: 'µC',
    defaultValue: 8,
    minValue: 0,
    maxValue: 15,
    stepValue: 1,
    description: 'تشحن موجباً عند دلكها بالحرير وتؤثر كهربائياً في الكشاف القريب.',
  },
  {
    kind: 'silk_cloth',
    name: 'قطعة حرير / صوف للدلك',
    shortLabel: 'حرير / صوف',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#c084fc',
    unitLabel: 'شحن',
    defaultValue: 5,
    minValue: 0,
    maxValue: 10,
    stepValue: 1,
    description: 'تُستخدم في تجارب الشحن بالدلك مع ساق الزجاج أو المطاط.',
  },
  {
    kind: 'fur_cloth',
    name: 'قطعة فرو ناعم للدلك (−)',
    shortLabel: 'قطعة فرو',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#d97706',
    unitLabel: 'شحن',
    defaultValue: 7,
    minValue: 0,
    maxValue: 12,
    stepValue: 1,
    description: 'تُستخدم لدلك ساق المطاط والأبونيت لإكسابهما شحنة سالبة وفيرة.',
  },
  {
    kind: 'van_de_graaff',
    name: 'مولد فان دي غراف (شحنة عالية)',
    shortLabel: 'فان دي غراف',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الفصل 1',
    accent: '#38bdf8',
    unitLabel: 'kV',
    defaultValue: 20,
    minValue: 0,
    maxValue: 50,
    stepValue: 5,
    description: 'يولّد شحنة ساكنة قوية جداً تُسبب انفراجاً كبيراً في الكشافات القريبة.',
  },

  // ───────── 5. Magnetism & Induction (7) ─────────
  {
    kind: 'bar_magnet',
    name: 'ساق مغناطيسية (N / S)',
    shortLabel: 'مغناطيس ساق',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 2',
    accent: '#ef4444',
    unitLabel: '×',
    defaultValue: 1.2,
    minValue: 0.4,
    maxValue: 2.5,
    stepValue: 0.1,
    description: 'يؤثر فعلياً في إبرة البوصلة القريبة وبرادة الحديد وملف الحث!',
  },
  {
    kind: 'horseshoe_magnet',
    name: 'مغناطيس حدوة فرس (U-Magnet)',
    shortLabel: 'مغناطيس حدوة',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 2 و 6',
    accent: '#dc2626',
    unitLabel: '×',
    defaultValue: 1.5,
    minValue: 0.5,
    maxValue: 2.5,
    stepValue: 0.1,
    description: 'يولّد مجالاً مغناطيسياً منتظماً وقوياً بين قطبيه الشمالي والجنوبي.',
  },
  {
    kind: 'compass',
    name: 'بوصلة مغناطيسية حساسة',
    shortLabel: 'بوصلة',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 2 و 6',
    accent: '#38bdf8',
    unitLabel: '°',
    defaultValue: 0,
    minValue: -180,
    maxValue: 180,
    stepValue: 5,
    description: 'تدور إبرتها تلقائياً نحو اتجاه المجال المغناطيسي لأي مغناطيس أو ملف قريب.',
  },
  {
    kind: 'magnetic_dip_needle',
    name: 'إبرة ميل مغناطيسي عمودية (Dip Needle)',
    shortLabel: 'إبرة ميل',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 2 و 6',
    accent: '#f43f5e',
    unitLabel: '°',
    defaultValue: 0,
    minValue: -90,
    maxValue: 90,
    stepValue: 5,
    description: 'تميل إبرتها عمودياً تبعاً لمركبة المجال المغناطيسي القريب.',
  },
  {
    kind: 'solenoid',
    name: 'ملف محلزن (نحاسي)',
    shortLabel: 'ملف محلزن',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 6',
    accent: '#f97316',
    unitLabel: 'Ω',
    defaultValue: 4,
    minValue: 2,
    maxValue: 15,
    stepValue: 1,
    description: 'عند إغلاق دارته يصبح مغناطيساً كهربائياً يحرّك البوصلة القريبة.',
    posOffset: [-0.62, 0.28, 0.28],
    negOffset: [0.62, 0.28, 0.28],
  },
  {
    kind: 'electromagnet',
    name: 'مغناطيس كهربائي بقلب حديد مطاوع',
    shortLabel: 'مغناطيس كهربائي',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 6',
    accent: '#ea580c',
    unitLabel: 'Ω',
    defaultValue: 4,
    minValue: 2,
    maxValue: 12,
    stepValue: 1,
    description: 'يجذب ويوجه البوصلات بقوة عالية عند مرور التيار فقط.',
    posOffset: [-0.46, 0.25, 0.35],
    negOffset: [0.46, 0.25, 0.35],
  },
  {
    kind: 'iron_filings',
    name: 'صحن برادة حديد (تخطيط المجال)',
    shortLabel: 'برادة حديد',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'الفصل 2',
    accent: '#94a3b8',
    unitLabel: '×',
    defaultValue: 1,
    minValue: 1,
    maxValue: 1,
    stepValue: 1,
    description: 'تترتب خطوط البرادة تلقائياً باتجاه خطوط المجال المغناطيسي القريب.',
  },
  {
    kind: 'pickup_coil',
    name: 'ملف حث فاراداي (للكلفانومتر)',
    shortLabel: 'ملف فاراداي',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'السادس العلمي ف2 ص53',
    accent: '#14b8a6',
    unitLabel: 'لفة',
    defaultValue: 200,
    minValue: 50,
    maxValue: 500,
    stepValue: 50,
    description: 'يولّد تياراً محتثاً عند تحريك أو تدوير مغناطيس بالقرب منه!',
    posOffset: [-0.52, 0.24, 0.34],
    negOffset: [0.52, 0.24, 0.34],
  },
  {
    kind: 'earth_inductor',
    name: 'حلقة حث دوارة (Earth Inductor)',
    shortLabel: 'حلقة دوارة',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'السادس العلمي ف2',
    accent: '#f59e0b',
    unitLabel: 'RPM',
    defaultValue: 90,
    minValue: 0,
    maxValue: 240,
    stepValue: 15,
    description: 'ملف دائري يدور لقطع خطوط الفيض المغناطيسي وتوليد قوة دافعة محتثة.',
    posOffset: [-0.46, 0.22, 0.36],
    negOffset: [0.46, 0.22, 0.36],
  },

  // ───────── 6. Optics & Renewable Energy (6) ─────────
  {
    kind: 'prism',
    name: 'موشور زجاجي لتحليل الضوء',
    shortLabel: 'موشور زجاجي',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف8 ص233',
    accent: '#a78bfa',
    unitLabel: '°',
    defaultValue: 60,
    minValue: 30,
    maxValue: 90,
    stepValue: 5,
    description: 'يحلّل الضوء الأبيض إلى ألوان الطيف المستمر.',
  },
  {
    kind: 'convex_lens',
    name: 'عدسة محدبة على حامل',
    shortLabel: 'عدسة محدبة',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف5',
    accent: '#7dd3fc',
    unitLabel: 'cm',
    defaultValue: 15,
    minValue: 5,
    maxValue: 30,
    stepValue: 1,
    description: 'عدسة لامة لتركيز الأشعة الضوئية وتجارب البصريات.',
  },
  {
    kind: 'concave_mirror',
    name: 'مرآة مقعرة عاكسة على حامل',
    shortLabel: 'مرآة مقعرة',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'البصريات الهندسية',
    accent: '#e2e8f0',
    unitLabel: 'cm',
    defaultValue: 15,
    minValue: 5,
    maxValue: 30,
    stepValue: 1,
    description: 'مرآة كروية عاكسة لجمع الأشعة الضوئية في البؤرة الحقيقية.',
  },
  {
    kind: 'diffraction_grating',
    name: 'محزوز حيود ضوئي دقيق',
    shortLabel: 'محزوز حيود',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف5',
    accent: '#c084fc',
    unitLabel: 'l/mm',
    defaultValue: 600,
    minValue: 100,
    maxValue: 1200,
    stepValue: 100,
    description: 'يحلل الضوء بدقة عالية ويُظهر أهداب الحيود لقياس الطول الموجي.',
  },
  {
    kind: 'color_filter',
    name: 'مرشح ضوئي ملون (RGB Filter)',
    shortLabel: 'مرشح ضوئي',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف5 وف6',
    accent: '#ef4444',
    unitLabel: 'لون',
    defaultValue: 1,
    minValue: 1,
    maxValue: 3,
    stepValue: 1,
    description: 'مرشح يمرر الأحمر (1) أو الأخضر (2) أو البنفسجي/الأزرق (3) لاختبار تردد العتبة.',
  },
  {
    kind: 'laser_pointer',
    name: 'قلم ليزر أحادي اللون',
    shortLabel: 'ليزر',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف5 وف8',
    accent: '#ef4444',
    unitLabel: 'حالة',
    defaultValue: 1,
    minValue: 0,
    maxValue: 1,
    stepValue: 1,
    description: 'يطلق شعاعاً أحادي الطول الموجي متشاكهاً ومستقيماً.',
  },
  {
    kind: 'polarizer',
    name: 'شريحة استقطاب (تورمالين)',
    shortLabel: 'مستقطب تورمالين',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف5 ص166',
    accent: '#34d399',
    unitLabel: '°',
    defaultValue: 0,
    minValue: 0,
    maxValue: 90,
    stepValue: 5,
    description: 'تدور لتقليل شدة الضوء النافذ وفق قانون مالوس I = Imax cos²θ.',
  },
  {
    kind: 'solar_panel',
    name: 'لوح خلايا شمسية (P-N)',
    shortLabel: 'لوح شمسي',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'الفصل 8',
    accent: '#0ea5e9',
    unitLabel: '%',
    defaultValue: 80,
    minValue: 0,
    maxValue: 100,
    stepValue: 5,
    description: 'يحوّل الطاقة الضوئية إلى جهد كهربائي مستمر لتشغيل الدائرة.',
    posOffset: [-0.45, 0.2, 0.45],
    negOffset: [0.45, 0.2, 0.45],
  },
  {
    kind: 'wind_turbine',
    name: 'توربين رياح (≥ 5.4 m/s)',
    shortLabel: 'توربين رياح',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'الفصل 8',
    accent: '#14b8a6',
    unitLabel: 'm/s',
    defaultValue: 8,
    minValue: 0,
    maxValue: 15,
    stepValue: 0.5,
    description: 'يحوّل طاقة الرياح الحركية إلى جهد كهربائي عند سرعة ≥ 5.4 m/s.',
    posOffset: [-0.3, 0.2, 0.25],
    negOffset: [0.3, 0.2, 0.25],
  },
  {
    kind: 'pith_balls',
    name: 'كراتا نخاع البيلسان المعلقة',
    shortLabel: 'كرات البيلسان',
    category: 'electrostatics',
    categoryLabel: 'ساكنة',
    chapterRef: 'الثالث المتوسط ف1',
    accent: '#fde047',
    unitLabel: '°',
    defaultValue: 25,
    minValue: 0,
    maxValue: 55,
    stepValue: 5,
    description: 'كرات خفيفة معلقة بخيط حريري لإثبات التجاذب والتنافر الكهربائي.',
  },
  {
    kind: 'dielectric_slab',
    name: 'لوح عازل كهربائي للمتسعة (k)',
    shortLabel: 'عازل المتسعة',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف1',
    accent: '#38bdf8',
    unitLabel: 'k',
    defaultValue: 4,
    minValue: 1,
    maxValue: 10,
    stepValue: 0.5,
    description: 'يُدخل بين صفيحتي المتسعة لزيادة السعة وفق العلاقة Ck = k · C.',
  },
  {
    kind: 'eddy_pendulum',
    name: 'بندول التيارات الدوامة (صفيحة مشقوقة/صماء)',
    shortLabel: 'بندول الدوامة',
    category: 'magnetism',
    categoryLabel: 'مغناطيسية',
    chapterRef: 'السادس العلمي ف2',
    accent: '#f59e0b',
    unitLabel: 'حالة',
    defaultValue: 1,
    minValue: 0,
    maxValue: 1,
    stepValue: 1,
    description: 'صفيحة تتأرجح بين قطبي مغناطيس لتوضيح كبح التيارات الدوامة.',
  },
  {
    kind: 'young_slit_screen',
    name: 'لوح شقّي يونك وشاشة التداخل',
    shortLabel: 'شقّا يونك',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف5',
    accent: '#22d3ee',
    unitLabel: 'mm',
    defaultValue: 0.4,
    minValue: 0.1,
    maxValue: 1.0,
    stepValue: 0.1,
    description: 'يُظهر أهداب التداخل البناء والائتلافي عند سقوط ضوء الليزر المتشاكه.',
  },
  {
    kind: 'photoelectric_cell',
    name: 'خلية كهروضوئية مفرغة',
    shortLabel: 'خلية كهروضوئية',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف6',
    accent: '#38bdf8',
    unitLabel: 'V',
    defaultValue: 0.5,
    minValue: 0,
    maxValue: 5,
    stepValue: 0.2,
    description: 'تبعث إلكترونات ضوئية من الباعث عند سقوط ضوء بتردد يفوق العتبة.',
    posOffset: [-0.46, 0.22, 0.34],
    negOffset: [0.46, 0.22, 0.34],
  },
  {
    kind: 'npn_transistor',
    name: 'ترانزستور مضخم (NPN)',
    shortLabel: 'ترانزستور NPN',
    category: 'circuit',
    categoryLabel: 'دارة وأحمال',
    chapterRef: 'السادس العلمي ف7',
    accent: '#60a5fa',
    unitLabel: 'µA',
    defaultValue: 40,
    minValue: 0,
    maxValue: 100,
    stepValue: 5,
    description: 'تضخيم الإشارة الكهربائية والتحكم بتيار الجامع Ic عبر تيار القاعدة Ib.',
    posOffset: [-0.46, 0.2, 0.3],
    negOffset: [0.46, 0.2, 0.3],
  },
  {
    kind: 'spectrum_tube',
    name: 'أنبوبة تفريغ غاز الهيدروجين (الطيف)',
    shortLabel: 'أنبوب طيف H₂',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف8',
    accent: '#a855f7',
    unitLabel: '%',
    defaultValue: 85,
    minValue: 10,
    maxValue: 100,
    stepValue: 5,
    description: 'تصدر الطيف الخطي المميز لذرة الهيدروجين عند التفريغ الكهربائي.',
    posOffset: [-0.55, 0.2, 0.3],
    negOffset: [0.55, 0.2, 0.3],
  },
  {
    kind: 'geiger_counter',
    name: 'عداد كايكر-مولر للإشعاع النووي',
    shortLabel: 'عداد كايكر',
    category: 'meters',
    categoryLabel: 'قياس',
    chapterRef: 'السادس العلمي ف9',
    accent: '#facc15',
    unitLabel: 'CPM',
    defaultValue: 420,
    minValue: 0,
    maxValue: 1500,
    stepValue: 20,
    description: 'يرصد جسيمات ألفا α وبيتا β وأشعة جاما γ بوحدة نبضة/دقيقة.',
    posOffset: [-0.44, 0.24, 0.5],
    negOffset: [0.44, 0.24, 0.5],
  },
  {
    kind: 'radiation_shield',
    name: 'درع امتصاص إشعاع (ورق / ألمنيوم / رصاص)',
    shortLabel: 'درع إشعاع',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف9',
    accent: '#94a3b8',
    unitLabel: 'نوع',
    defaultValue: 2,
    minValue: 1,
    maxValue: 3,
    stepValue: 1,
    description: 'حاجز ورقي (1) أو ألمنيوم (2) أو رصاص (3) لدراسة نفاذية الإشعاع.',
  },
  {
    kind: 'radioactive_source',
    name: 'عينة مصدر مشع محمية (α · β · γ)',
    shortLabel: 'مصدر مشع',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'السادس العلمي ف9',
    accent: '#eab308',
    unitLabel: 'نوع',
    defaultValue: 2,
    minValue: 1,
    maxValue: 3,
    stepValue: 1,
    description: 'مصدر ألفا (1) أو بيتا (2) أو جاما (3) يرفع قراءة عداد كايكر ويتأثر بالدروع.',
  },
  {
    kind: 'hydro_turbine',
    name: 'عنفة مائية (توربين طاقة مائية)',
    shortLabel: 'توربين مائي',
    category: 'optics_energy',
    categoryLabel: 'بصريات وطاقة',
    chapterRef: 'الثالث المتوسط ف8',
    accent: '#0ea5e9',
    unitLabel: 'm',
    defaultValue: 50,
    minValue: 10,
    maxValue: 100,
    stepValue: 5,
    description: 'يحول طاقة تدفق المياه الكامنة إلى كهرباء نظيفة.',
    posOffset: [-0.36, 0.2, 0.3],
    negOffset: [0.36, 0.2, 0.3],
  },
];

export const INSTRUMENT_MAP: Record<InstrumentKind, InstrumentCatalogItem> = INSTRUMENT_CATALOG.reduce(
  (acc, item) => {
    acc[item.kind] = item;
    return acc;
  },
  {} as Record<InstrumentKind, InstrumentCatalogItem>
);

export const POWER_SOURCE_KINDS: Set<InstrumentKind> = new Set([
  'psu',
  'high_voltage_psu',
  'battery_1_5v',
  'battery_9v',
  'car_battery',
  'lemon_cell',
  'hand_generator',
  'ac_generator',
  'signal_generator',
  'step_up_coil',
  'thermoelectric_gen',
  'solar_panel',
  'wind_turbine',
  'hydro_turbine',
]);

export const LOAD_RESISTANCE_MAP: Partial<Record<InstrumentKind, number>> = {
  bulb: 6,
  neon_lamp: 15,
  spark_gap: 10,
  led_diode: 12,
  dc_motor: 5,
  fan_load: 6,
  buzzer: 10,
  heater_coil: 8,
  solenoid: 4,
  electromagnet: 4,
  inductor_coil: 2,
  earth_inductor: 3,
  bridge_rectifier: 2,
  spectrum_tube: 14,
  npn_transistor: 8,
  photoelectric_cell: 12,
};

export const SWITCH_KINDS: Set<InstrumentKind> = new Set([
  'knife_switch',
  'switch_3way',
  'push_button',
  'relay_switch',
  'pn_diode',
]);

export function getItemXZ(item: PlacedInstrument): [number, number] {
  if (typeof item.x === 'number' && typeof item.z === 'number') {
    return [item.x, item.z];
  }
  const slot = BENCH_SLOTS[item.slotIndex];
  return slot ? [slot.x, slot.z] : [0, 0];
}

export function getTerminalWorldPos(
  item: PlacedInstrument,
  terminal: WireTerminal
): [number, number, number] {
  const [ix, iz] = getItemXZ(item);
  const spec = INSTRUMENT_MAP[item.kind];
  const local: [number, number, number] =
    terminal === 'pos'
      ? spec.posOffset ?? [-0.42, 0.26, 0.36]
      : terminal === 'neg'
        ? spec.negOffset ?? [0.42, 0.26, 0.36]
        : [0, 0.22, 0.36];
  const cos = Math.cos(item.rotationY);
  const sin = Math.sin(item.rotationY);
  const rx = local[0] * cos + local[2] * sin;
  const rz = -local[0] * sin + local[2] * cos;
  return [ix + rx, local[1], iz + rz];
}

export function getCompatibleAdditions(kind: InstrumentKind): InstrumentKind[] {
  let candidates: InstrumentKind[];
  switch (kind) {
    case 'psu':
    case 'battery_1_5v':
    case 'battery_9v':
    case 'car_battery':
    case 'hand_generator':
      candidates = [
        'bulb',
        'knife_switch',
        'ammeter',
        'milliammeter',
        'voltmeter',
        'millivoltmeter',
        'wattmeter',
        'resistor_box',
        'rheostat',
        'potentiometer',
        'dc_motor',
        'heater_coil',
        'fuse_holder',
        'relay_switch',
      ];
      break;
    case 'high_voltage_psu':
    case 'step_up_coil':
      candidates = [
        'spark_gap',
        'neon_lamp',
        'spectrum_tube',
        'kilovoltmeter',
        'electroscope',
        'electrometer',
        'metal_sphere',
        'knife_switch',
        'milliammeter',
        'oscilloscope',
        'spectrometer',
        'fuse_holder',
      ];
      break;
    case 'thermoelectric_gen':
      candidates = [
        'millivoltmeter',
        'milliammeter',
        'microammeter',
        'galvanometer',
        'thermometer',
        'heater_coil',
        'led_diode',
        'knife_switch',
        'wattmeter',
        'multimeter',
      ];
      break;
    case 'lemon_cell':
      candidates = [
        'millivoltmeter',
        'milliammeter',
        'microammeter',
        'galvanometer',
        'led_diode',
        'knife_switch',
        'voltmeter',
        'multimeter',
        'buzzer',
        'fixed_resistor',
      ];
      break;
    case 'ac_generator':
    case 'signal_generator':
      candidates = [
        'oscilloscope',
        'frequency_meter',
        'ac_ammeter',
        'ac_voltmeter',
        'transformer',
        'bridge_rectifier',
        'inductor_coil',
        'capacitor',
        'capacitor_bank',
        'milliammeter',
        'wattmeter',
        'bulb',
        'neon_lamp',
        'knife_switch',
      ];
      break;
    case 'transformer':
      candidates = [
        'ac_generator',
        'signal_generator',
        'ac_voltmeter',
        'ac_ammeter',
        'voltmeter',
        'millivoltmeter',
        'ammeter',
        'oscilloscope',
        'frequency_meter',
        'bridge_rectifier',
        'bulb',
        'neon_lamp',
      ];
      break;
    case 'ammeter':
    case 'ac_ammeter':
    case 'milliammeter':
    case 'microammeter':
    case 'voltmeter':
    case 'ac_voltmeter':
    case 'millivoltmeter':
    case 'kilovoltmeter':
    case 'ohmmeter':
    case 'multimeter':
    case 'wattmeter':
      candidates = [
        'psu',
        'signal_generator',
        'battery_9v',
        'bulb',
        'neon_lamp',
        'resistor_box',
        'rheostat',
        'potentiometer',
        'knife_switch',
        'heater_coil',
        'dc_motor',
        'capacitor',
        'inductor_coil',
        'fuse_holder',
      ];
      break;
    case 'capacitance_meter':
      candidates = [
        'capacitor',
        'capacitor_bank',
        'parallel_plate_cap',
        'dielectric_slab',
        'psu',
        'switch_3way',
        'voltmeter',
        'millivoltmeter',
        'resistor_box',
        'oscilloscope',
      ];
      break;
    case 'teslameter':
      candidates = [
        'bar_magnet',
        'horseshoe_magnet',
        'solenoid',
        'electromagnet',
        'compass',
        'magnetic_dip_needle',
        'iron_filings',
        'pickup_coil',
        'earth_inductor',
        'psu',
        'ammeter',
      ];
      break;
    case 'frequency_meter':
      candidates = [
        'signal_generator',
        'ac_generator',
        'oscilloscope',
        'ac_voltmeter',
        'ac_ammeter',
        'inductor_coil',
        'capacitor',
        'capacitor_bank',
        'bridge_rectifier',
        'bulb',
      ];
      break;
    case 'thermometer':
      candidates = [
        'heater_coil',
        'bulb',
        'thermoelectric_gen',
        'psu',
        'wattmeter',
        'ammeter',
        'voltmeter',
        'resistor_box',
        'rheostat',
        'knife_switch',
      ];
      break;
    case 'electrometer':
      candidates = [
        'electroscope',
        'van_de_graaff',
        'metal_sphere',
        'glass_rod',
        'rubber_rod',
        'ebonite_rod',
        'silk_cloth',
        'fur_cloth',
        'pith_balls',
        'kilovoltmeter',
      ];
      break;
    case 'spectrometer':
      candidates = [
        'spectrum_tube',
        'laser_pointer',
        'prism',
        'diffraction_grating',
        'color_filter',
        'convex_lens',
        'lux_meter',
        'photoelectric_cell',
        'high_voltage_psu',
        'young_slit_screen',
      ];
      break;
    case 'galvanometer':
      candidates = [
        'pickup_coil',
        'earth_inductor',
        'bar_magnet',
        'horseshoe_magnet',
        'lemon_cell',
        'thermoelectric_gen',
        'solenoid',
        'milliammeter',
        'microammeter',
        'knife_switch',
        'push_button',
      ];
      break;
    case 'oscilloscope':
      candidates = [
        'signal_generator',
        'ac_generator',
        'frequency_meter',
        'bridge_rectifier',
        'pn_diode',
        'inductor_coil',
        'capacitor',
        'capacitor_bank',
        'ac_voltmeter',
        'ac_ammeter',
        'transformer',
        'npn_transistor',
      ];
      break;
    case 'lux_meter':
      candidates = [
        'laser_pointer',
        'bulb',
        'neon_lamp',
        'polarizer',
        'color_filter',
        'convex_lens',
        'concave_mirror',
        'solar_panel',
        'photoelectric_cell',
        'spectrometer',
      ];
      break;
    case 'bulb':
    case 'neon_lamp':
    case 'spark_gap':
    case 'led_diode':
    case 'dc_motor':
    case 'fan_load':
    case 'buzzer':
      candidates = [
        'psu',
        'high_voltage_psu',
        'battery_9v',
        'knife_switch',
        'relay_switch',
        'push_button',
        'ammeter',
        'milliammeter',
        'voltmeter',
        'wattmeter',
        'resistor_box',
        'fuse_holder',
      ];
      break;
    case 'heater_coil':
      candidates = [
        'psu',
        'car_battery',
        'thermometer',
        'thermoelectric_gen',
        'wattmeter',
        'ammeter',
        'voltmeter',
        'knife_switch',
        'resistor_box',
        'fuse_holder',
      ];
      break;
    case 'resistor_box':
    case 'rheostat':
    case 'potentiometer':
    case 'fixed_resistor':
      candidates = [
        'psu',
        'ammeter',
        'milliammeter',
        'voltmeter',
        'millivoltmeter',
        'ohmmeter',
        'wattmeter',
        'bulb',
        'knife_switch',
        'capacitor',
        'thermometer',
      ];
      break;
    case 'knife_switch':
    case 'switch_3way':
    case 'push_button':
    case 'relay_switch':
    case 'fuse_holder':
    case 'circuit_breaker':
      candidates = [
        'psu',
        'bulb',
        'ammeter',
        'milliammeter',
        'voltmeter',
        'wattmeter',
        'resistor_box',
        'capacitor',
        'dc_motor',
        'heater_coil',
        'electromagnet',
        'buzzer',
      ];
      break;
    case 'capacitor':
    case 'capacitor_bank':
    case 'parallel_plate_cap':
      candidates = [
        'capacitance_meter',
        'dielectric_slab',
        'psu',
        'signal_generator',
        'switch_3way',
        'voltmeter',
        'millivoltmeter',
        'oscilloscope',
        'resistor_box',
        'bulb',
        'ammeter',
      ];
      break;
    case 'dielectric_slab':
      candidates = ['parallel_plate_cap', 'capacitor_bank', 'capacitance_meter', 'voltmeter', 'millivoltmeter', 'psu', 'electrometer'];
      break;
    case 'inductor_coil':
      candidates = [
        'signal_generator',
        'ac_generator',
        'frequency_meter',
        'ac_ammeter',
        'ac_voltmeter',
        'oscilloscope',
        'teslameter',
        'neon_lamp',
        'bulb',
        'compass',
        'capacitor',
      ];
      break;
    case 'pn_diode':
    case 'bridge_rectifier':
    case 'npn_transistor':
      candidates = [
        'signal_generator',
        'ac_generator',
        'psu',
        'milliammeter',
        'microammeter',
        'oscilloscope',
        'voltmeter',
        'led_diode',
        'bulb',
        'capacitor',
        'fixed_resistor',
        'potentiometer',
      ];
      break;
    case 'electroscope':
    case 'van_de_graaff':
    case 'metal_sphere':
    case 'pith_balls':
      candidates = [
        'electrometer',
        'kilovoltmeter',
        'glass_rod',
        'rubber_rod',
        'ebonite_rod',
        'silk_cloth',
        'fur_cloth',
        'electroscope',
        'metal_sphere',
        'pith_balls',
        'spark_gap',
      ];
      break;
    case 'glass_rod':
    case 'rubber_rod':
    case 'ebonite_rod':
    case 'silk_cloth':
    case 'fur_cloth':
      candidates = [
        'electroscope',
        'electrometer',
        'silk_cloth',
        'fur_cloth',
        'metal_sphere',
        'pith_balls',
        'van_de_graaff',
        'glass_rod',
        'ebonite_rod',
      ];
      break;
    case 'bar_magnet':
    case 'horseshoe_magnet':
      candidates = [
        'teslameter',
        'compass',
        'magnetic_dip_needle',
        'iron_filings',
        'pickup_coil',
        'earth_inductor',
        'galvanometer',
        'milliammeter',
        'eddy_pendulum',
        'solenoid',
      ];
      break;
    case 'compass':
    case 'magnetic_dip_needle':
    case 'iron_filings':
      candidates = [
        'bar_magnet',
        'horseshoe_magnet',
        'teslameter',
        'solenoid',
        'electromagnet',
        'psu',
        'knife_switch',
        'earth_inductor',
      ];
      break;
    case 'solenoid':
    case 'electromagnet':
    case 'pickup_coil':
    case 'earth_inductor':
    case 'eddy_pendulum':
      candidates = [
        'teslameter',
        'bar_magnet',
        'horseshoe_magnet',
        'galvanometer',
        'milliammeter',
        'microammeter',
        'psu',
        'knife_switch',
        'compass',
        'magnetic_dip_needle',
        'iron_filings',
        'oscilloscope',
      ];
      break;
    case 'laser_pointer':
    case 'prism':
    case 'convex_lens':
    case 'concave_mirror':
    case 'diffraction_grating':
    case 'color_filter':
    case 'polarizer':
    case 'young_slit_screen':
      candidates = [
        'prism',
        'convex_lens',
        'concave_mirror',
        'diffraction_grating',
        'color_filter',
        'polarizer',
        'young_slit_screen',
        'spectrometer',
        'lux_meter',
        'photoelectric_cell',
        'solar_panel',
        'laser_pointer',
      ];
      break;
    case 'photoelectric_cell':
    case 'spectrum_tube':
      candidates = [
        'laser_pointer',
        'high_voltage_psu',
        'microammeter',
        'milliammeter',
        'millivoltmeter',
        'spectrometer',
        'color_filter',
        'lux_meter',
        'prism',
        'diffraction_grating',
        'psu',
      ];
      break;
    case 'geiger_counter':
    case 'radioactive_source':
    case 'radiation_shield':
      candidates = [
        'radioactive_source',
        'radiation_shield',
        'geiger_counter',
        'spectrum_tube',
        'high_voltage_psu',
        'psu',
        'oscilloscope',
        'milliammeter',
      ];
      break;
    case 'solar_panel':
    case 'wind_turbine':
    case 'hydro_turbine':
      candidates = [
        'bulb',
        'led_diode',
        'dc_motor',
        'fan_load',
        'voltmeter',
        'millivoltmeter',
        'milliammeter',
        'wattmeter',
        'laser_pointer',
        'lux_meter',
        'capacitor_bank',
      ];
      break;
    default:
      candidates = [
        'psu',
        'bulb',
        'ammeter',
        'milliammeter',
        'voltmeter',
        'millivoltmeter',
        'wattmeter',
        'knife_switch',
        'resistor_box',
        'oscilloscope',
      ];
      break;
  }
  return candidates.filter((k) => k !== kind && Boolean(INSTRUMENT_MAP[k])).slice(0, 14);
}

