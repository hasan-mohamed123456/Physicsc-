/**
 * Real Physics Calculation Engine — PHYSICS LAB 3
 * Implements exact equations and units from the 3rd Intermediate Iraqi Curriculum
 * («فيزياء 2027 — د. أحمد إبراهيم»), plus RC capacitor transient equations for the
 * visual-reference interactive circuit bench.
 */

export const PHYSICS_CONSTANTS = {
  ELECTRON_CHARGE: 1.6e-19, // C
  COULOMB_K: 9e9, // N·m²/C²
  ELECTRONS_PER_COULOMB: 6.25e18,
  STANDARD_MAINS_VOLTAGE: 220, // V (Iraq household mains)
};

export interface StepLine {
  label: string;
  formula?: string;
  detail: string;
}

export interface PhysicsSolution {
  lawName: string;
  lawFormula: string;
  givens: string[];
  conversions: string[];
  steps: StepLine[];
  resultValue: string;
  resultUnit: string;
  note?: string;
}

function fmt(val: number, maxDecimals = 4): string {
  if (!Number.isFinite(val)) return 'غير معرّف';
  if (val === 0) return '0';
  const abs = Math.abs(val);
  if (abs >= 1e5 || abs < 1e-3) {
    const exp = Math.floor(Math.log10(abs));
    const mantissa = (val / Math.pow(10, exp)).toFixed(2).replace(/\.00$/, '');
    return `${mantissa} × 10^${exp}`;
  }
  return Number(val.toFixed(maxDecimals)).toString();
}

export function unitMultiplierCharge(unit: 'C' | 'mC' | 'uC' | 'nC' | 'pC'): { factor: number; label: string } {
  switch (unit) {
    case 'mC': return { factor: 1e-3, label: '× 10⁻³' };
    case 'uC': return { factor: 1e-6, label: '× 10⁻⁶' };
    case 'nC': return { factor: 1e-9, label: '× 10⁻⁹' };
    case 'pC': return { factor: 1e-12, label: '× 10⁻¹²' };
    default: return { factor: 1, label: 'بدون تحويل' };
  }
}

export function unitMultiplierLength(unit: 'm' | 'cm' | 'mm'): { factor: number; label: string } {
  switch (unit) {
    case 'cm': return { factor: 1e-2, label: '× 10⁻²' };
    case 'mm': return { factor: 1e-3, label: '× 10⁻³' };
    default: return { factor: 1, label: 'بدون تحويل' };
  }
}

// 1. Charge Quantization (Ch 1, p. 7-8)
export function solveElectronCount(q: number, unit: 'C' | 'mC' | 'uC' | 'nC' | 'pC'): PhysicsSolution {
  const m = unitMultiplierCharge(unit);
  const qC = Math.abs(q) * m.factor;
  const n = qC / PHYSICS_CONSTANTS.ELECTRON_CHARGE;
  return {
    lawName: 'قانون عدد الإلكترونات (تكمية الشحنة)',
    lawFormula: 'n = q / e',
    givens: [`q = ${q} ${unit}`, 'e = 1.6 × 10⁻¹⁹ C'],
    conversions: unit === 'C' ? ['الشحنة بوحدة الكولوم جاهزة للحل.'] : [`q = ${q} ${m.label} = ${fmt(qC)} C`],
    steps: [
      { label: 'كتابة القانون', formula: 'n = q_body / q_electron', detail: 'عدد الإلكترونات يساوي مقدار شحنة الجسم مقسوماً على شحنة الإلكترون.' },
      { label: 'التعويض والحساب', formula: `n = ${fmt(qC)} / (1.6 × 10⁻¹⁹)`, detail: `الناتج = ${fmt(n)} إلكترون.` },
    ],
    resultValue: fmt(n),
    resultUnit: 'إلكترون (electron)',
    note: 'أي جسم مشحون شحنته تساوي مضاعفات صحيحة لمقدار شحنة الإلكترون.',
  };
}

// 2. Coulomb's Law (Ch 1, p. 24-28)
export function solveCoulomb(
  q1: number,
  q1Unit: 'C' | 'mC' | 'uC' | 'nC' | 'pC',
  q2: number,
  q2Unit: 'C' | 'mC' | 'uC' | 'nC' | 'pC',
  r: number,
  rUnit: 'm' | 'cm' | 'mm'
): PhysicsSolution {
  const m1 = unitMultiplierCharge(q1Unit);
  const m2 = unitMultiplierCharge(q2Unit);
  const mr = unitMultiplierLength(rUnit);
  const q1C = q1 * m1.factor;
  const q2C = q2 * m2.factor;
  const rM = Math.max(1e-6, Math.abs(r) * mr.factor);
  const F = (PHYSICS_CONSTANTS.COULOMB_K * Math.abs(q1C) * Math.abs(q2C)) / (rM * rM);
  const isRepel = q1 * q2 > 0;
  const forceType = q1 === 0 || q2 === 0 ? 'معدومة' : isRepel ? 'تنافر (الشحنتان متشابهتان)' : 'تجاذب (الشحنتان مختلفتان)';

  const conversions: string[] = [];
  if (q1Unit !== 'C') conversions.push(`q₁ = ${q1} ${m1.label} = ${fmt(q1C)} C`);
  if (q2Unit !== 'C') conversions.push(`q₂ = ${q2} ${m2.label} = ${fmt(q2C)} C`);
  if (rUnit !== 'm') conversions.push(`r = ${r} ${mr.label} = ${fmt(rM)} m`);
  if (conversions.length === 0) conversions.push('جميع الوحدات بالنظام الدولي (C, m) ولا تحتاج تحويلاً.');

  return {
    lawName: 'قانون كولوم للقوة الكهربائية',
    lawFormula: 'F = k · (q₁ · q₂) / r²',
    givens: [`q₁ = ${q1} ${q1Unit}`, `q₂ = ${q2} ${q2Unit}`, `r = ${r} ${rUnit}`, 'k = 9 × 10⁹ N·m²/C²'],
    conversions,
    steps: [
      { label: 'كتابة القانون', formula: 'F = k × (|q₁| × |q₂|) / r²', detail: 'تُحسب مقدار القوة بين شحنتين نقطيتين ساكنتين.' },
      { label: 'تربيع البعد', formula: `r² = (${fmt(rM)})² = ${fmt(rM * rM)} m²`, detail: 'يجب أن يكون البعد بوحدة المتر قبل التربيع.' },
      { label: 'التعويض النهائي', formula: `F = (9 × 10⁹) × (${fmt(Math.abs(q1C))} × ${fmt(Math.abs(q2C))}) / ${fmt(rM * rM)}`, detail: `نوع القوة: ${forceType}` },
    ],
    resultValue: fmt(F),
    resultUnit: 'N (نيوتن)',
    note: `نوع القوة الكهربائية المتبادلة: ${forceType}`,
  };
}

// 3. Electric Field (Ch 1, p. 29-31)
export function solveElectricField(F: number, q: number, qUnit: 'C' | 'mC' | 'uC' | 'nC' | 'pC'): PhysicsSolution {
  const m = unitMultiplierCharge(qUnit);
  const qC = Math.abs(q) * m.factor;
  const E = qC === 0 ? NaN : F / qC;
  return {
    lawName: 'مقدار المجال الكهربائي',
    lawFormula: 'E = F / q',
    givens: [`F = ${F} N`, `q = ${q} ${qUnit}`],
    conversions: qUnit === 'C' ? ['الوحدات جاهزة للحل (N, C).'] : [`q = ${q} ${m.label} = ${fmt(qC)} C`],
    steps: [
      { label: 'كتابة القانون', formula: 'E = F / q', detail: 'المجال الكهربائي يساوي القوة المؤثرة في وحدة الشحنة الاختبارية.' },
      { label: 'التعويض', formula: `E = ${F} / ${fmt(qC)}`, detail: 'القسمة المباشرة بعد توحيد وحدة الشحنة إلى الكولوم.' },
    ],
    resultValue: fmt(E),
    resultUnit: 'N/C',
  };
}

// 4. Electric Current (Ch 3, p. 59-60)
export function solveCurrent(
  q: number,
  qUnit: 'C' | 'mC' | 'uC' | 'nC' | 'pC',
  t: number,
  tUnit: 's' | 'min' | 'h'
): PhysicsSolution {
  const m = unitMultiplierCharge(qUnit);
  const qC = q * m.factor;
  const tS = tUnit === 'min' ? t * 60 : tUnit === 'h' ? t * 3600 : t;
  const I = tS === 0 ? NaN : qC / tS;
  const conversions: string[] = [];
  if (qUnit !== 'C') conversions.push(`q = ${q} ${m.label} = ${fmt(qC)} C`);
  if (tUnit !== 's') conversions.push(`t = ${t} ${tUnit === 'min' ? '× 60' : '× 3600'} = ${fmt(tS)} s`);
  if (conversions.length === 0) conversions.push('الوحدات جاهزة (C, s).');

  return {
    lawName: 'قانون شدة التيار الكهربائي',
    lawFormula: 'I = q / t',
    givens: [`q = ${q} ${qUnit}`, `t = ${t} ${tUnit}`],
    conversions,
    steps: [
      { label: 'كتابة القانون', formula: 'I = q / t', detail: 'الأمبير يساوي تدفق كولوم واحد من الشحنات في ثانية واحدة.' },
      { label: 'التعويض', formula: `I = ${fmt(qC)} / ${fmt(tS)}`, detail: `الناتج = ${fmt(I)} أمبير (و يعادل ${fmt(I * 1000)} mA).` },
    ],
    resultValue: fmt(I),
    resultUnit: 'A (أمبير)',
  };
}

// 5. Ohm's Law (Ch 3, p. 70)
export function solveOhmsLaw(mode: 'R' | 'V' | 'I', v: number, i: number, r: number): PhysicsSolution {
  if (mode === 'R') {
    const res = i === 0 ? NaN : v / i;
    return {
      lawName: 'قانون أوم (حساب المقاومة)',
      lawFormula: 'R = V / I',
      givens: [`V = ${v} V`, `I = ${i} A`],
      conversions: ['الوحدات الأساسية (فولت، أمبير) جاهزة للحل.'],
      steps: [
        { label: 'كتابة الصيغة الرياضية لقانون أوم', formula: 'R = V / I', detail: 'المقاومة تساوي حاصل قسمة فرق الجهد على التيار.' },
        { label: 'التعويض', formula: `R = ${v} / ${i}`, detail: `المقاومة المكافئة = ${fmt(res)} أوم.` },
      ],
      resultValue: fmt(res),
      resultUnit: 'Ω (أوم)',
    };
  }
  if (mode === 'I') {
    const res = r === 0 ? NaN : v / r;
    return {
      lawName: 'قانون أوم (حساب التيار)',
      lawFormula: 'I = V / R',
      givens: [`V = ${v} V`, `R = ${r} Ω`],
      conversions: ['الوحدات الأساسية (فولت، أوم) جاهزة للحل.'],
      steps: [
        { label: 'اشتقاق التيار من قانون أوم', formula: 'I = V / R', detail: 'التيار يتناسب طردياً مع الجهد وعكسياً مع المقاومة.' },
        { label: 'التعويض', formula: `I = ${v} / ${r}`, detail: `التيار المنساب = ${fmt(res)} أمبير.` },
      ],
      resultValue: fmt(res),
      resultUnit: 'A (أمبير)',
    };
  }
  const res = i * r;
  return {
    lawName: 'قانون أوم (حساب فرق الجهد)',
    lawFormula: 'V = I × R',
    givens: [`I = ${i} A`, `R = ${r} Ω`],
    conversions: ['الوحدات الأساسية (أمبير، أوم) جاهزة للحل.'],
    steps: [
      { label: 'اشتقاق فرق الجهد من قانون أوم', formula: 'V = I × R', detail: 'فرق الجهد يساوي حاصل ضرب التيار في المقاومة.' },
      { label: 'التعويض', formula: `V = ${i} × ${r}`, detail: `فرق الجهد = ${fmt(res)} فولت.` },
    ],
    resultValue: fmt(res),
    resultUnit: 'V (فولت)',
  };
}

// 6. Resistors Series & Parallel (Ch 3, p. 74-79)
export function solveResistors(
  connection: 'series' | 'parallel',
  rValues: number[],
  vTotal: number
): PhysicsSolution {
  const valid = rValues.filter((val) => val > 0);
  if (valid.length === 0) {
    return {
      lawName: connection === 'series' ? 'ربط التوالي' : 'ربط التوازي',
      lawFormula: '',
      givens: [],
      conversions: [],
      steps: [],
      resultValue: '0',
      resultUnit: 'Ω',
    };
  }

  if (connection === 'series') {
    const req = valid.reduce((a, b) => a + b, 0);
    const iTotal = vTotal / req;
    const vDrops = valid.map((r, idx) => `V${idx + 1} = I × R${idx + 1} = ${fmt(iTotal)} × ${r} = ${fmt(iTotal * r)} V`);
    return {
      lawName: 'ربط المقاومات على التوالي',
      lawFormula: 'Req = R₁ + R₂ + ... | I_total = I₁ = I₂ | V_total = V₁ + V₂',
      givens: [...valid.map((r, idx) => `R${idx + 1} = ${r} Ω`), `V_total = ${vTotal} V`],
      conversions: ['جميع المقاومات بوحدة الأوم (Ω) والجهد بالفولت (V).'],
      steps: [
        { label: 'المقاومة المكافئة', formula: `Req = ${valid.join(' + ')} = ${fmt(req)} Ω`, detail: 'تزداد المقاومة المكافئة في ربط التوالي.' },
        { label: 'التيار الكلي (متساوٍ في جميع الأجزاء)', formula: `I_total = V / Req = ${vTotal} / ${fmt(req)} = ${fmt(iTotal)} A`, detail: 'مسار واحد لانسياب التيار.' },
        { label: 'فرق الجهد عبر كل مقاومة', detail: vDrops.join(' | ') },
      ],
      resultValue: fmt(req),
      resultUnit: `Ω  (I = ${fmt(iTotal)} A)`,
    };
  }

  const invSum = valid.reduce((a, b) => a + 1 / b, 0);
  const req = 1 / invSum;
  const iTotal = vTotal / req;
  const iBranches = valid.map((r, idx) => `I${idx + 1} = V / R${idx + 1} = ${vTotal} / ${r} = ${fmt(vTotal / r)} A`);
  return {
    lawName: 'ربط المقاومات على التوازي',
    lawFormula: '1/Req = 1/R₁ + 1/R₂ + ... | V_total = V₁ = V₂ | I_total = I₁ + I₂',
    givens: [...valid.map((r, idx) => `R${idx + 1} = ${r} Ω`), `V_total = ${vTotal} V`],
    conversions: ['جميع المقاومات بوحدة الأوم (Ω) والجهد بالفولت (V).'],
    steps: [
      { label: 'مقلوب المقاومة المكافئة', formula: `1/Req = ${valid.map((r) => `1/${r}`).join(' + ')} = ${fmt(invSum)}`, detail: `إذن Req = ${fmt(req)} Ω (أصغر من أصغر مقاومة).` },
      { label: 'التيار في كل فرع (الجهد متساوٍ)', detail: iBranches.join(' | ') },
      { label: 'التيار الكلي', formula: `I_total = V / Req = ${vTotal} / ${fmt(req)} = ${fmt(iTotal)} A`, detail: 'يساوي مجموع تيارات الفروع.' },
    ],
    resultValue: fmt(req),
    resultUnit: `Ω  (I_total = ${fmt(iTotal)} A)`,
  };
}

// 7. Battery EMF (Ch 4, p. 102-103)
export function solveEmf(w: number, q: number): PhysicsSolution {
  const emf = q === 0 ? NaN : w / q;
  return {
    lawName: 'القوة الدافعة الكهربائية للبطارية (emf)',
    lawFormula: 'emf = W / q',
    givens: [`W = ${w} J (الشغل أو الطاقة المكتسبة)`, `q = ${q} C (كمية الشحنة)`],
    conversions: ['الوحدات الأساسية (J, C) تعطي الفولت (V = J/C).'],
    steps: [
      { label: 'كتابة القانون', formula: 'emf = W / q', detail: 'مقدار الطاقة التي تزودها البطارية لوحدة الشحنة.' },
      { label: 'التعويض', formula: `emf = ${w} / ${q}`, detail: 'وحدة الفولت تكافئ جول/كولوم (J/C).' },
    ],
    resultValue: fmt(emf),
    resultUnit: 'V (فولت)',
  };
}

// 8. Electrical Power & Energy Cost (Ch 5, p. 108-123)
export function solvePower(v: number, i: number, hours: number, unitPriceDinar: number): PhysicsSolution {
  const pW = v * i;
  const pKw = pW / 1000;
  const eKwh = pKw * hours;
  const eJ = pW * hours * 3600;
  const cost = eKwh * unitPriceDinar;
  const r = i > 0 ? v / i : 0;

  return {
    lawName: 'القدرة الكهربائية وكلفة الطاقة المستهلكة',
    lawFormula: 'P = I · V  |  E = P(kW) · t(h)  |  Cost = E × Unit Price',
    givens: [`V = ${v} V`, `I = ${i} A`, `t = ${hours} h`, `سعر الوحدة = ${unitPriceDinar} دينار/kWh`],
    conversions: [`تحويل القدرة إلى كيلوواط: P = ${fmt(pW)} / 1000 = ${fmt(pKw)} kW`],
    steps: [
      { label: 'حساب القدرة', formula: `P = I × V = ${i} × ${v} = ${fmt(pW)} W`, detail: `المقاومة الضمنية R = ${fmt(r)} Ω.` },
      { label: 'الطاقة بالكيلوواط-ساعة', formula: `E = ${fmt(pKw)} × ${hours} = ${fmt(eKwh)} kW·h`, detail: `وتعادل بالجول: ${fmt(eJ)} J.` },
      { label: 'الكلفة الإجمالية', formula: `Cost = ${fmt(eKwh)} × ${unitPriceDinar} = ${fmt(cost)} دينار`, detail: 'حسب قانون كلفة الطاقة في الفصل الخامس (ص 123).' },
    ],
    resultValue: `${fmt(pW)} W  |  ${fmt(cost)} دينار`,
    resultUnit: `(${fmt(eKwh)} kW·h)`,
  };
}

// 9. Transformer (Ch 7, p. 155-166)
export function solveTransformer(
  n1: number,
  n2: number,
  v1: number,
  i1: number,
  efficiencyPct: number
): PhysicsSolution {
  const ratio = n1 > 0 ? n2 / n1 : 0;
  const v2 = v1 * ratio;
  const p1 = v1 * i1;
  const eta = Math.min(100, Math.max(0, efficiencyPct)) / 100;
  const p2 = p1 * eta;
  const pLost = p1 - p2;
  const i2 = v2 > 0 ? p2 / v2 : 0;
  const kind = n2 > n1 ? 'رافعة للفولطية وخافضة للتيار (N₂/N₁ > 1)' : n2 < n1 ? 'خافضة للفولطية ورافعة للتيار (N₂/N₁ < 1)' : 'محولة عزل متكافئة (N₂ = N₁)';

  return {
    lawName: 'معادلات المحولة الكهربائية وكفاءتها',
    lawFormula: 'V₂/V₁ = N₂/N₁  |  η = (P₂/P₁) × 100%',
    givens: [`N₁ = ${n1} لفة`, `N₂ = ${n2} لفة`, `V₁ = ${v1} V (AC)`, `I₁ = ${i1} A`, `η = ${efficiencyPct}%`],
    conversions: ['لا تعمل المحولة إلا بالتيار المتناوب (AC) لتوليد تغير في الفيض المغناطيسي.'],
    steps: [
      { label: 'نسبة التحويل', formula: `N₂/N₁ = ${n2}/${n1} = ${fmt(ratio)}`, detail: `نوع المحولة: ${kind}` },
      { label: 'الفولطية الخارجة', formula: `V₂ = V₁ × (N₂/N₁) = ${v1} × ${fmt(ratio)} = ${fmt(v2)} V`, detail: 'تناسب طردي بين عدد اللفات والفولطية.' },
      { label: 'القدرة الداخلة والخارجة والخسائر', formula: `P₁ = ${fmt(p1)} W,  P₂ = ${fmt(p2)} W,  P_lost = ${fmt(pLost)} W`, detail: `تيار الملف الثانوي: I₂ = P₂ / V₂ = ${fmt(i2)} A.` },
    ],
    resultValue: `${fmt(v2)} V  |  I₂ = ${fmt(i2)} A`,
    resultUnit: `(${kind.split(' (')[0]})`,
    note: 'إذا كانت المحولة مثالية (η = 100%) فإن P₁ = P₂ و I₁/I₂ = N₂/N₁.',
  };
}

// 10. RC Capacitor Transient (Visual Reference Enriching Lab)
export function calculateRcState(
  vs: number,
  rOhm: number,
  cFarad: number,
  tSec: number,
  mode: 'charge' | 'discharge' | 'off',
  vStart: number
): { vc: number; currentA: number; tau: number; chargeC: number } {
  const tau = Math.max(0.01, rOhm * cFarad);
  if (mode === 'off') {
    return { vc: vStart, currentA: 0, tau, chargeC: cFarad * vStart };
  }
  const factor = Math.exp(-Math.max(0, tSec) / tau);
  if (mode === 'charge') {
    const vc = vs + (vStart - vs) * factor;
    const currentA = (vs - vc) / Math.max(1, rOhm);
    return { vc, currentA, tau, chargeC: cFarad * vc };
  }
  // discharge
  const vc = vStart * factor;
  const currentA = -vc / Math.max(1, rOhm);
  return { vc, currentA, tau, chargeC: cFarad * vc };
}

// 11. Wire Resistance Model (Ch 3, p. 71-73)
export function calculateWireResistance(
  material: 'silver' | 'copper' | 'iron' | 'nichrome',
  lengthM: number,
  areaMm2: number,
  tempC: number
): { resistanceOhm: number; resistivity: number; tempNote: string } {
  const materials: Record<typeof material, { rho20: number; alpha: number; name: string }> = {
    silver: { rho20: 1.59e-8, alpha: 0.0038, name: 'الفضة' },
    copper: { rho20: 1.68e-8, alpha: 0.0039, name: 'النحاس' },
    iron: { rho20: 9.71e-8, alpha: 0.005, name: 'الحديد' },
    nichrome: { rho20: 1.1e-6, alpha: 0.0004, name: 'النيكروم' },
  };
  const m = materials[material];
  const rho = m.rho20 * (1 + m.alpha * (tempC - 20));
  const areaM2 = Math.max(0.01, areaMm2) * 1e-6;
  const resistanceOhm = (rho * Math.max(0.1, lengthM)) / areaM2;
  return {
    resistanceOhm,
    resistivity: rho,
    tempNote: `مقاومة سلك ${m.name} تزداد طردياً مع الطول ودرجة الحرارة، وعكسياً مع مساحة المقطع العرضي.`,
  };
}

// 12. Atmospheric Lapse Rate (Ch 9, p. 180)
export function calculateTroposphereConditions(altitudeKm: number): {
  layerName: string;
  tempC: number;
  pressurePct: number;
  description: string;
} {
  const h = Math.max(0, Math.min(600, altitudeKm));
  if (h <= 14) {
    return {
      layerName: 'التروبوسفير (Troposphere)',
      tempC: Number((15 - 6.5 * h).toFixed(1)),
      pressurePct: Math.max(15, Number((100 * Math.exp(-h / 7.5)).toFixed(1))),
      description: 'تحدث فيها جميع الظواهر المناخية وتشكل 80% من الغلاف الجوي. تنخفض الحرارة بمعدل 6.5°C لكل كيلومتر (ثابت التناقص).',
    };
  }
  if (h <= 50) {
    const t = -60 + ((h - 14) / 36) * 111; // -60°C at lower to 51°C upper? (book writes -06 to 51c or -60 to +15; keep realistic + mention ozone)
    return {
      layerName: 'الستراتوسفير (Stratosphere)',
      tempC: Number(t.toFixed(1)),
      pressurePct: Math.max(0.1, Number((15 * Math.exp(-(h - 14) / 8)).toFixed(2))),
      description: 'تحتوي على طبقة الأوزون (O₃) وأكبر تركيز لها عند ارتفاع 25 km، وتحمينا من الأشعة فوق البنفسجية الضارة نوع UV-C.',
    };
  }
  if (h <= 90) {
    return {
      layerName: 'الميزوسفير (Mesosphere)',
      tempC: Number((-2 - ((h - 50) / 40) * 118).toFixed(1)),
      pressurePct: 0.05,
      description: 'تقع في منتصف الغلاف الجوي (50–90 km)، مكوناتها الغازية الهيليوم والهيدروجين وتنخفض حرارتها لأدنى مستوى.',
    };
  }
  if (h <= 500) {
    return {
      layerName: 'الثرموسفير / الأيونوسفير (Thermosphere)',
      tempC: Number(( -100 + ((h - 90) / 410) * 1100 ).toFixed(0)),
      pressurePct: 0.001,
      description: 'تحتوي على إلكترونات حرة وأيونات تعكس الموجات الراديوية عالية التردد (الموجات السماوية) لمديات بعيدة.',
    };
  }
  return {
    layerName: 'الإكسوسفير (Exosphere)',
    tempC: 1000,
    pressurePct: 0.0001,
    description: 'أعلى طبقات الغلاف الجوي (>500 km)، تتحرك فيها جزيئات الغاز بسرعة عالية تمكّنها من الإفلات للفضاء الخارجي.',
  };
}

// 13. Real-Time Ohm's Law Circuit Solver (Series / Parallel / Single / Short)
export interface OhmsCircuitResult {
  reqOhm: number;
  totalCurrentA: number;
  branch1CurrentA: number;
  branch2CurrentA: number;
  vDrop1V: number;
  vDrop2V: number;
  totalPowerW: number;
}

export function simulateOhmsLawCircuit(
  mode: 'single' | 'series' | 'parallel' | 'short',
  voltageV: number,
  r1Ohm: number,
  r2Ohm: number,
  switchClosed: boolean,
  wrongAmmeterParallel = false
): OhmsCircuitResult {
  const safeV = Math.max(0, voltageV);
  const r1 = Math.max(0.2, r1Ohm);
  const r2 = Math.max(0.2, r2Ohm);

  let reqOhm = r1;
  if (wrongAmmeterParallel) {
    reqOhm = 0.15; // Ammeter internal shunt resistance across battery
  } else if (mode === 'series') {
    reqOhm = r1 + r2;
  } else if (mode === 'parallel') {
    reqOhm = 1 / (1 / r1 + 1 / r2);
  } else if (mode === 'short') {
    reqOhm = 0.2;
  }

  if (!switchClosed || safeV <= 0) {
    return {
      reqOhm,
      totalCurrentA: 0,
      branch1CurrentA: 0,
      branch2CurrentA: 0,
      vDrop1V: 0,
      vDrop2V: 0,
      totalPowerW: 0,
    };
  }

  const totalCurrentA = safeV / Math.max(0.05, reqOhm);
  let branch1CurrentA = totalCurrentA;
  let branch2CurrentA = 0;
  let vDrop1V = safeV;
  let vDrop2V = 0;

  if (mode === 'series' && !wrongAmmeterParallel) {
    branch1CurrentA = totalCurrentA;
    branch2CurrentA = totalCurrentA;
    vDrop1V = totalCurrentA * r1;
    vDrop2V = totalCurrentA * r2;
  } else if (mode === 'parallel' && !wrongAmmeterParallel) {
    branch1CurrentA = safeV / r1;
    branch2CurrentA = safeV / r2;
    vDrop1V = safeV;
    vDrop2V = safeV;
  } else if (mode === 'short' && !wrongAmmeterParallel) {
    branch1CurrentA = 0;
    branch2CurrentA = totalCurrentA;
    vDrop1V = 0;
    vDrop2V = safeV;
  }

  return {
    reqOhm,
    totalCurrentA,
    branch1CurrentA,
    branch2CurrentA,
    vDrop1V,
    vDrop2V,
    totalPowerW: safeV * totalCurrentA,
  };
}

// 14. Real-Time Coulomb's Law Solver: F = k * |q1 * q2| / r^2
export function calculateCoulombForce(
  q1MicroC: number,
  q2MicroC: number,
  distanceCm: number
): {
  forceN: number;
  repulsive: boolean;
  eFieldAtQ2NC: number;
  distanceM: number;
} {
  const distanceM = Math.max(0.01, Math.abs(distanceCm) / 100);
  const q1C = q1MicroC * 1e-6;
  const q2C = q2MicroC * 1e-6;
  const forceN =
    (PHYSICS_CONSTANTS.COULOMB_K * Math.abs(q1C) * Math.abs(q2C)) /
    (distanceM * distanceM);
  const eFieldAtQ2NC =
    (PHYSICS_CONSTANTS.COULOMB_K * Math.abs(q1C)) / (distanceM * distanceM);
  return {
    forceN,
    repulsive: q1MicroC * q2MicroC >= 0,
    eFieldAtQ2NC,
    distanceM,
  };
}

// 15. Faraday Electromagnetic Induction & AC Generator Rules (ε = -N ΔΦ/Δt, ε_max = N·B·A·ω)
export function calculateFaradayInduction(params: {
  turnsN: number;
  deltaFluxWb: number;
  deltaTSec: number;
  coilAreaM2?: number;
  magneticFieldT?: number;
  rpm?: number;
  coilResistanceOhm?: number;
}): {
  inducedEmfV: number;
  inducedCurrentA: number;
  generatorPeakEmfV: number;
  generatorRmsEmfV: number;
  omegaRadS: number;
  freqHz: number;
} {
  const N = Math.max(1, params.turnsN);
  const dt = Math.max(0.016, params.deltaTSec);
  const inducedEmfV = -N * (params.deltaFluxWb / dt);
  const rCoil = Math.max(0.5, params.coilResistanceOhm ?? 4);
  const inducedCurrentA = inducedEmfV / rCoil;

  const rpm = Math.max(0, params.rpm ?? 0);
  const omegaRadS = (2 * Math.PI * rpm) / 60;
  const freqHz = rpm / 60;
  const A = params.coilAreaM2 ?? 0.015;
  const B = params.magneticFieldT ?? 0.45;
  const generatorPeakEmfV = N * B * A * omegaRadS;
  const generatorRmsEmfV = generatorPeakEmfV / Math.SQRT2;

  return {
    inducedEmfV,
    inducedCurrentA,
    generatorPeakEmfV,
    generatorRmsEmfV,
    omegaRadS,
    freqHz,
  };
}

// 16. Grade 6 AC Reactance & RLC Impedance (X_L = 2πfL, X_C = 1/(2πfC), Z = √(R² + (X_L - X_C)²))
export function calculateAcImpedance(params: {
  voltageRms: number;
  freqHz: number;
  resistanceOhm: number;
  inductanceH: number;
  capacitanceF: number;
}): {
  xlOhm: number;
  xcOhm: number;
  netReactanceOhm: number;
  impedanceZOhm: number;
  currentRmsA: number;
  powerFactor: number;
  realPowerW: number;
} {
  const f = Math.max(1, params.freqHz);
  const R = Math.max(0, params.resistanceOhm);
  const L = Math.max(0, params.inductanceH);
  const C = Math.max(0, params.capacitanceF);

  const xlOhm = L > 0 ? 2 * Math.PI * f * L : 0;
  const xcOhm = C > 0 ? 1 / (2 * Math.PI * f * C) : 0;
  const netReactanceOhm = xlOhm - xcOhm;
  const impedanceZOhm = Math.max(0.5, Math.hypot(R, netReactanceOhm));
  const currentRmsA = Math.max(0, params.voltageRms) / impedanceZOhm;
  const powerFactor = R / impedanceZOhm;
  const realPowerW = currentRmsA * currentRmsA * R;

  return {
    xlOhm,
    xcOhm,
    netReactanceOhm,
    impedanceZOhm,
    currentRmsA,
    powerFactor,
    realPowerW,
  };
}

// 17. Transformer Real-Time Solver (V2/V1 = N2/N1, P2 = η * P1)
export function calculateTransformerRealtime(
  v1: number,
  n1: number,
  n2: number,
  efficiencyPct: number,
  isAc: boolean,
  loadOhm = 100
): {
  ratio: number;
  v2: number;
  i2: number;
  i1: number;
  p2W: number;
  p1W: number;
} {
  const ratio = Math.max(1, n2) / Math.max(1, n1);
  if (!isAc || v1 <= 0) {
    return { ratio, v2: 0, i2: 0, i1: 0, p2W: 0, p1W: 0 };
  }
  const v2 = v1 * ratio;
  const i2 = v2 / Math.max(1, loadOhm);
  const p2W = v2 * i2;
  const eta = Math.min(1, Math.max(0.1, efficiencyPct / 100));
  const p1W = p2W / eta;
  const i1 = p1W / Math.max(0.1, v1);
  return { ratio, v2, i2, i1, p2W, p1W };
}

// 18. Photoelectric Effect Real-Time Solver (hν = φ + K_max, hc ≈ 1240 eV·nm)
export function calculatePhotoelectricRealtime(
  wavelengthNm: number,
  stoppingVoltageV: number,
  intensityPct: number,
  workFunctionEv = 2.2
): {
  photonEnergyEv: number;
  kMaxEv: number;
  emitted: boolean;
  photocurrentUa: number;
} {
  const photonEnergyEv = 1240 / Math.max(150, wavelengthNm);
  const kMaxEv = Math.max(0, photonEnergyEv - workFunctionEv);
  const emitted = photonEnergyEv > workFunctionEv;
  const photocurrentUa =
    emitted && stoppingVoltageV < kMaxEv
      ? (kMaxEv - stoppingVoltageV) * (Math.max(0, intensityPct) / 100) * 42
      : 0;
  return { photonEnergyEv, kMaxEv, emitted, photocurrentUa };
}

