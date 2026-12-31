import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  FileText,
  Gauge,
  Maximize2,
  Palette,
  Timer,
  X,
} from 'lucide-react';
import { CurriculumGrade } from '../services/storage';

interface SmartLabToolsDrawerProps {
  open: boolean;
  onClose: () => void;
  grade: CurriculumGrade;
  activeTabContext: 'r3f' | '3d' | 'schematic';
  experimentTitle: string;
  objective: string;
  conclusion: string;
  liveSummaryText: string;
  flowSpeedMult: number;
  onChangeFlowSpeedMult: (mult: number) => void;
  presenterMode: boolean;
  onTogglePresenterMode: () => void;
}

type ToolId =
  | 'speed'
  | 'convert'
  | 'resistor'
  | 'blitz'
  | 'presenter'
  | 'summary';

const TOOL_TABS: { id: ToolId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'speed', label: 'السرعة', icon: Gauge },
  { id: 'convert', label: 'التحويل', icon: ArrowLeftRight },
  { id: 'resistor', label: 'المقاومة', icon: Palette },
  { id: 'blitz', label: 'تحدّي 60ث', icon: Timer },
  { id: 'presenter', label: 'العرض', icon: Maximize2 },
  { id: 'summary', label: 'الملخص', icon: FileText },
];

const BAND_COLORS = [
  { id: 'black', label: 'أسود', hex: '#0f172a', digit: 0, mult: 1 },
  { id: 'brown', label: 'بني', hex: '#78350f', digit: 1, mult: 10 },
  { id: 'red', label: 'أحمر', hex: '#dc2626', digit: 2, mult: 100 },
  { id: 'orange', label: 'برتقالي', hex: '#ea580c', digit: 3, mult: 1000 },
  { id: 'yellow', label: 'أصفر', hex: '#facc15', digit: 4, mult: 10000 },
  { id: 'green', label: 'أخضر', hex: '#16a34a', digit: 5, mult: 100000 },
  { id: 'blue', label: 'أزرق', hex: '#2563eb', digit: 6, mult: 1000000 },
  { id: 'violet', label: 'بنفسجي', hex: '#7c3aed', digit: 7, mult: 10000000 },
  { id: 'grey', label: 'رمادي', hex: '#64748b', digit: 8, mult: 100000000 },
  { id: 'white', label: 'أبيض', hex: '#f8fafc', digit: 9, mult: 1000000000 },
];

const TOL_COLORS = [
  { id: 'gold', label: 'ذهبي (±5%)', hex: '#d4a017', tol: '±5%' },
  { id: 'silver', label: 'فضي (±10%)', hex: '#a8a29e', tol: '±10%' },
  { id: 'brown', label: 'بني (±1%)', hex: '#78350f', tol: '±1%' },
  { id: 'red', label: 'أحمر (±2%)', hex: '#dc2626', tol: '±2%' },
];

const CONVERSIONS = [
  { id: 'mA_A', label: 'ملي أمبير ← أمبير (mA → A)', from: 'mA', to: 'A', fn: (v: number) => v / 1000 },
  { id: 'A_mA', label: 'أمبير ← ملي أمبير (A → mA)', from: 'A', to: 'mA', fn: (v: number) => v * 1000 },
  { id: 'mV_V', label: 'ملي فولت ← فولت (mV → V)', from: 'mV', to: 'V', fn: (v: number) => v / 1000 },
  { id: 'kV_V', label: 'كيلوفولت ← فولت (kV → V)', from: 'kV', to: 'V', fn: (v: number) => v * 1000 },
  { id: 'kO_O', label: 'كيلوأوم ← أوم (kΩ → Ω)', from: 'kΩ', to: 'Ω', fn: (v: number) => v * 1000 },
  { id: 'uF_F', label: 'مايكروفاراد ← فاراد (μF → F)', from: 'μF', to: 'F', fn: (v: number) => v * 1e-6 },
  { id: 'cm_m', label: 'سنتيمتر ← متر (cm → m)', from: 'cm', to: 'm', fn: (v: number) => v / 100 },
  { id: 'C_K', label: 'سيليزي ← كلفن (°C → K)', from: '°C', to: 'K', fn: (v: number) => v + 273 },
];

interface BlitzQ {
  q: string;
  options: string[];
  correct: number;
  grades: ('grade3' | 'grade6')[];
}

const BLITZ_QUESTIONS: BlitzQ[] = [
  { q: 'وحدة قياس المقاومة الكهربائية هي:', options: ['الأمبير', 'الأوم (Ω)', 'الفولت', 'الواط'], correct: 1, grades: ['grade3', 'grade6'] },
  { q: 'يُربَط الأميتر في الدارة الكهربائية على:', options: ['التوازي', 'التوالي', 'السطح الأرضي', 'مفتوح'], correct: 1, grades: ['grade3', 'grade6'] },
  { q: 'قانون أوم يُكتَب بصورة:', options: ['R = V / I', 'R = V × I', 'I = V × R', 'P = R / V'], correct: 0, grades: ['grade3', 'grade6'] },
  { q: 'وحدة قياس القدرة الكهربائية هي:', options: ['الجول', 'الواط (W)', 'الكولوم', 'التسلا'], correct: 1, grades: ['grade3', 'grade6'] },
  { q: 'في الربط على التوالي يكون مقدار … متساوياً في جميع المقاومات:', options: ['فرق الجهد', 'التيار', 'القدرة فقط', 'المقاومة'], correct: 1, grades: ['grade3', 'grade6'] },
  { q: 'جهاز قياس فرق الجهد يُربَط دائماً على:', options: ['التوالي', 'التوازي', 'خارج المصدر', 'بلا أسلاك'], correct: 1, grades: ['grade3', 'grade6'] },
  { q: 'وحدة قياس سعة المتسعة هي:', options: ['الهنري', 'الفاراد (F)', 'الأوم', 'النيوتن'], correct: 1, grades: ['grade6'] },
  { q: 'يتولد تيار محتث في حلقة موصلة عند:', options: ['ثبات الفيض', 'تغيّر الفيض المغناطيسي', 'إبعاد البطارية', 'عزل السلك'], correct: 1, grades: ['grade6'] },
  { q: 'الطاقة الكهربائية تساوي القدرة مضروبة في:', options: ['التيار', 'المقاومة', 'الزمن', 'الفولتية'], correct: 2, grades: ['grade3', 'grade6'] },
  { q: 'أشعة جاما (γ) يُوقِفها درع سميك من:', options: ['الورق', 'الألمنيوم الرقيق', 'الرصاص', 'الزجاج العادي'], correct: 2, grades: ['grade6'] },
  { q: 'الذرة المتعادلة كهربائياً تكون فيها عدد الإلكترونات … عدد البروتونات:', options: ['أكبر من', 'أصغر من', 'مساوياً لـ', 'ضعف'], correct: 2, grades: ['grade3'] },
  { q: 'الفيض المغناطيسي يُقاس بوحدة:', options: ['الويبر (Wb)', 'الأمبير', 'الفاراد', 'الهرتز'], correct: 0, grades: ['grade6'] },
];

export const SmartLabToolsDrawer: React.FC<SmartLabToolsDrawerProps> = ({
  open,
  onClose,
  grade,
  activeTabContext,
  experimentTitle,
  objective,
  conclusion,
  liveSummaryText,
  flowSpeedMult,
  onChangeFlowSpeedMult,
  presenterMode,
  onTogglePresenterMode,
}) => {
  const [activeTool, setActiveTool] = useState<ToolId>('speed');

  // 2. Unit Converter state
  const [convIdx, setConvIdx] = useState(0);
  const [convInput, setConvInput] = useState('250');

  // 3. Resistor Color Code state
  const [band1, setBand1] = useState(1); // brown = 1
  const [band2, setBand2] = useState(0); // black = 0
  const [bandMult, setBandMult] = useState(2); // red = ×100 => 1kΩ
  const [bandTol, setBandTol] = useState(0); // gold ±5%

  // 4. 60s Blitz Challenge state
  const [blitzActive, setBlitzActive] = useState(false);
  const [blitzTime, setBlitzTime] = useState(60);
  const [blitzScore, setBlitzScore] = useState(0);
  const [blitzStreak, setBlitzStreak] = useState(0);
  const [blitzIdx, setBlitzIdx] = useState(0);
  const [blitzFeedback, setBlitzFeedback] = useState<'ok' | 'err' | null>(null);

  // 6. Copy summary feedback
  const [copied, setCopied] = useState(false);

  const filteredQuestions = useMemo(
    () => BLITZ_QUESTIONS.filter((q) => q.grades.includes(grade)),
    [grade]
  );

  useEffect(() => {
    if (!blitzActive) return;
    if (blitzTime <= 0) {
      setBlitzActive(false);
      return;
    }
    const id = window.setInterval(() => {
      setBlitzTime((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [blitzActive, blitzTime]);

  if (!open) return null;

  // Derived Converter
  const activeConv = CONVERSIONS[convIdx] ?? CONVERSIONS[0];
  const convVal = Number(convInput);
  const convOut = Number.isFinite(convVal) ? activeConv.fn(convVal) : null;
  const convOutFormatted =
    convOut === null
      ? 'أدخل رقماً صحيحاً'
      : Math.abs(convOut) > 0 && (Math.abs(convOut) < 0.001 || Math.abs(convOut) >= 1e6)
        ? convOut.toExponential(3)
        : Number(convOut.toFixed(4)).toString();

  // Derived Resistor value
  const rawOhms = (BAND_COLORS[band1].digit * 10 + BAND_COLORS[band2].digit) * BAND_COLORS[bandMult].mult;
  const resistorFormatted =
    rawOhms >= 1_000_000
      ? `${(rawOhms / 1_000_000).toFixed(2).replace(/\.00$/, '')} MΩ`
      : rawOhms >= 1000
        ? `${(rawOhms / 1000).toFixed(2).replace(/\.00$/, '')} kΩ`
        : `${rawOhms} Ω`;

  const handleCopySummary = async () => {
    const text = `تجربة: ${experimentTitle}\nالهدف: ${objective}\nالقراءات: ${liveSummaryText}\nالاستنتاج: ${conclusion}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const currentBlitzQ = filteredQuestions[blitzIdx % filteredQuestions.length];

  const handleBlitzAnswer = (idx: number) => {
    if (!blitzActive || blitzFeedback) return;
    const isOk = idx === currentBlitzQ.correct;
    setBlitzFeedback(isOk ? 'ok' : 'err');
    if (isOk) {
      setBlitzScore((s) => s + 10 + blitzStreak * 2);
      setBlitzStreak((st) => st + 1);
    } else {
      setBlitzStreak(0);
    }
    window.setTimeout(() => {
      setBlitzFeedback(null);
      setBlitzIdx((i) => i + 1);
    }, 520);
  };

  const startBlitz = () => {
    setBlitzScore(0);
    setBlitzStreak(0);
    setBlitzTime(60);
    setBlitzIdx(Math.floor(Math.random() * filteredQuestions.length));
    setBlitzFeedback(null);
    setBlitzActive(true);
  };

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/40 p-2.5 sm:p-5 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="أدوات المختبر الذكية"
    >
      <div className="animate-hud-pop flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_24px_80px_-20px_rgba(15,23,42,0.34)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 bg-[#eff4fb] px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-sm font-extrabold text-[#0f172a] sm:text-base">
              الأدوات الذكية للمختبر
            </h2>
            <p className="text-[11px] text-slate-500">
              ميزات تفاعلية سريعة تساعدك بالفهم وتبهر أستاذك أثناء العرض
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            title="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 10 Tool Selector Strip */}
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200/80 bg-white px-3 py-2">
          {TOOL_TABS.map((t, idx) => {
            const Icon = t.icon;
            const active = activeTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTool(t.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition whitespace-nowrap ${
                  active
                    ? 'bg-[#2563eb] text-white shadow-sm'
                    : 'bg-[#eff4fb] text-slate-700 hover:bg-[#fef08a] hover:text-[#0f172a]'
                }`}
              >
                <span className="font-mono-num text-[9px] opacity-65">{idx + 1}</span>
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Active Tool Panel */}
        <div className="overflow-y-auto p-4 sm:p-5">
          {activeTool === 'speed' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-[#0f172a]">1. مقياس سرعة حركة الإلكترونات</h3>
                <p className="mt-1 text-xs text-slate-600">
                  تحكّم مباشرةً بسرعة تدفّق الشحنات داخل أسلاك الطاولة ثلاثية الأبعاد لتشرحها بوضوح على السبورة.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                  { val: 0, label: 'تجميد (0×)', sub: 'إيقاف الحركة للشرح' },
                  { val: 0.45, label: 'بطيء (0.5×)', sub: 'متابعة اتجاه الشحنات' },
                  { val: 1, label: 'عادي (1×)', sub: 'السرعة القياسية' },
                  { val: 2.2, label: 'سريع (2×)', sub: 'توضيح تيار عالٍ' },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => onChangeFlowSpeedMult(opt.val)}
                    className={`rounded-2xl border p-3 text-right transition ${
                      Math.abs(flowSpeedMult - opt.val) < 0.05
                        ? 'border-amber-500 bg-[#facc15] text-[#0f172a] shadow-sm'
                        : 'border-slate-200 bg-[#f4f7fb] text-slate-800 hover:bg-[#e8f0fe]'
                    }`}
                  >
                    <p className="font-mono-num text-sm font-black">{opt.label}</p>
                    <p className="mt-0.5 text-[10px] opacity-80">{opt.sub}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTool === 'convert' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-[#0f172a]">2. محوّل الوحدات الفيزيائية الفوري</h3>
                <p className="mt-0.5 text-xs text-slate-600">تحويلات المنهج العراقي بدون أخطاء في الأصفار والأسس.</p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <select
                  value={convIdx}
                  onChange={(e) => setConvIdx(Number(e.target.value))}
                  className="rounded-xl border border-slate-200 bg-[#f4f7fb] px-3 py-2.5 text-xs font-bold text-[#0f172a]"
                >
                  {CONVERSIONS.map((c, i) => (
                    <option key={c.id} value={i}>{c.label}</option>
                  ))}
                </select>
                <input
                  type="number"
                  value={convInput}
                  onChange={(e) => setConvInput(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-mono-num text-sm font-bold text-[#0f172a]"
                  placeholder={`القيمة بـ ${activeConv.from}`}
                />
              </div>
              <div className="flex items-center justify-between rounded-2xl border border-amber-500/30 bg-[#f0f5fc] px-5 py-4">
                <span className="text-xs font-bold text-slate-600">الناتج النهائي ({activeConv.to}):</span>
                <span className="font-mono-num text-2xl font-black text-[#0f172a]">
                  {convOutFormatted} {convOut !== null ? activeConv.to : ''}
                </span>
              </div>
            </div>
          )}

          {activeTool === 'resistor' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-[#0f172a]">3. مرشد ألوان المقاومات (4-Band Decoder)</h3>
                <p className="mt-0.5 text-xs text-slate-600">اختر ألوان الحلقات الأربع لقراءة قيمة المقاومة الحقيقية فوراً.</p>
              </div>
              {/* Realistic Painted Resistor Body */}
              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-[#f4f7fb] p-5">
                <div className="flex items-center">
                  <div className="h-2 w-10 rounded-r bg-slate-400" />
                  <div className="relative flex h-12 w-52 items-center justify-evenly rounded-full border border-slate-300/80 bg-[#e6cc9b] shadow-inner">
                    <span className="h-full w-3.5 shadow-sm" style={{ backgroundColor: BAND_COLORS[band1].hex }} />
                    <span className="h-full w-3.5 shadow-sm" style={{ backgroundColor: BAND_COLORS[band2].hex }} />
                    <span className="h-full w-3.5 shadow-sm" style={{ backgroundColor: BAND_COLORS[bandMult].hex }} />
                    <span className="h-full w-3 shadow-sm" style={{ backgroundColor: TOL_COLORS[bandTol].hex }} />
                  </div>
                  <div className="h-2 w-10 rounded-l bg-slate-400" />
                </div>
                <p className="mt-3 font-mono-num text-2xl font-black text-[#0f172a]">
                  {resistorFormatted} <span className="text-sm font-bold text-amber-700">{TOL_COLORS[bandTol].tol}</span>
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <label className="text-[11px] font-bold text-slate-600">
                  الحلقة 1
                  <select value={band1} onChange={(e) => setBand1(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold">
                    {BAND_COLORS.map((b, i) => <option key={b.id} value={i}>{b.label} ({b.digit})</option>)}
                  </select>
                </label>
                <label className="text-[11px] font-bold text-slate-600">
                  الحلقة 2
                  <select value={band2} onChange={(e) => setBand2(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold">
                    {BAND_COLORS.map((b, i) => <option key={b.id} value={i}>{b.label} ({b.digit})</option>)}
                  </select>
                </label>
                <label className="text-[11px] font-bold text-slate-600">
                  المضاعف
                  <select value={bandMult} onChange={(e) => setBandMult(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold">
                    {BAND_COLORS.slice(0, 7).map((b, i) => <option key={b.id} value={i}>{b.label} (×{b.mult})</option>)}
                  </select>
                </label>
                <label className="text-[11px] font-bold text-slate-600">
                  الدقّة
                  <select value={bandTol} onChange={(e) => setBandTol(Number(e.target.value))} className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold">
                    {TOL_COLORS.map((b, i) => <option key={b.id} value={i}>{b.label}</option>)}
                  </select>
                </label>
              </div>
            </div>
          )}

          {activeTool === 'blitz' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-[#0f172a]">4. تحدّي الـ 60 ثانية السريع</h3>
                  <p className="text-xs text-slate-600">اختبر سرعتك أمام زملائك وأستاذك في قوانين المنهج.</p>
                </div>
                <div className="flex items-center gap-2 font-mono-num text-xs font-black">
                  <span className="rounded-lg bg-[#eff4fb] px-2.5 py-1 text-slate-800">{blitzTime}s</span>
                  <span className="rounded-lg bg-[#facc15] px-2.5 py-1 text-[#0f172a]">{blitzScore} pts</span>
                </div>
              </div>

              {!blitzActive ? (
                <div className="rounded-2xl border border-slate-200/80 bg-[#f4f7fb] p-6 text-center space-y-3">
                  <p className="text-sm font-extrabold text-[#0f172a]">
                    {blitzTime === 0 ? `انتهى الوقت! نتيجتك: ${blitzScore} نقطة` : 'جاهز لبدء التحدّي؟'}
                  </p>
                  <button
                    type="button"
                    onClick={startBlitz}
                    className="rounded-xl bg-[#0f172a] px-5 py-2 text-xs font-bold text-[#facc15] hover:bg-slate-800"
                  >
                    {blitzTime === 0 ? 'إعادة التحدّي' : 'ابدأ العد التنازلي (60 ثانية)'}
                  </button>
                </div>
              ) : (
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-[#f4f7fb] p-4">
                  <p className="text-sm font-extrabold text-[#0f172a]">{currentBlitzQ.q}</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {currentBlitzQ.options.map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleBlitzAnswer(idx)}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                          blitzFeedback && idx === currentBlitzQ.correct
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-slate-200 bg-white text-[#0f172a] hover:bg-[#e8f0fe]'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTool === 'presenter' && (
            <div className="space-y-4 text-center py-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2563eb] text-white shadow-sm">
                <Maximize2 className="h-7 w-7" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-[#0f172a]">5. وضع العرض الصفي (الشاشة الذكية / البروجكتر)</h3>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                  يكبّر مساحة المختبر ويخفي الأزرار الثانوية ليرى الصف كله التجربة بوضوح كامل من بعيد.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onTogglePresenterMode();
                  onClose();
                }}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#facc15] px-5 py-2.5 text-xs font-extrabold text-[#0f172a] shadow-sm hover:bg-blue-100"
              >
                <Maximize2 className="h-4 w-4" />
                {presenterMode ? 'إيقاف وضع البروجكتر' : 'تفعيل وضع البروجكتر المكبّر'}
              </button>
            </div>
          )}

          {activeTool === 'summary' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-[#0f172a]">6. بطاقة الملخص الذكي للتجربة</h3>
                <button
                  type="button"
                  onClick={() => void handleCopySummary()}
                  className="flex items-center gap-1.5 rounded-xl bg-[#0f172a] px-3 py-1.5 text-[11px] font-bold text-[#facc15] hover:bg-slate-800"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'تم النسخ!' : 'نسخ الملخص'}
                </button>
              </div>
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-[#f4f7fb] p-4 text-xs">
                <p className="font-extrabold text-[#0f172a]">
                  {activeTabContext === 'r3f' ? 'طاولة المختبر الحرة (3D)' : experimentTitle}
                </p>
                <p className="text-slate-700 leading-relaxed">
                  <strong className="text-amber-800">الهدف:</strong> {objective}
                </p>
                <p className="text-slate-700 leading-relaxed">
                  <strong className="text-amber-800">القراءة الحالية:</strong> {liveSummaryText}
                </p>
                <p className="text-slate-700 leading-relaxed">
                  <strong className="text-amber-800">الاستنتاج:</strong> {conclusion}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
