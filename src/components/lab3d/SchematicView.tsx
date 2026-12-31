import React from 'react';
import { SimulationMode } from '../../data/experiments';
import { LabSimState } from './LabWorkbench3D';

interface SchematicViewProps {
  simMode: SimulationMode;
  simState: LabSimState;
  rcHistory: { t: number; v: number }[];
}

export const SchematicView: React.FC<SchematicViewProps> = ({ simMode, simState, rcHistory }) => {
  // RC Capacitor live voltage vs time curve + schematic circuit
  if (simMode === 'circuit_rc_visual') {
    const maxT = Math.max(5, rcHistory.length > 0 ? rcHistory[rcHistory.length - 1].t : 5);
    const maxV = Math.max(10, simState.rcVoltage);
    const pts = rcHistory
      .map((p) => {
        const x = 50 + (p.t / maxT) * 510;
        const y = 210 - (p.v / maxV) * 165;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    return (
      <div className="flex h-full w-full flex-col gap-4 overflow-y-auto bg-[#fffdf4] p-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-700">
            <span className="font-bold text-amber-700">منحنى جهد المتسعة Vc(t) مع الزمن</span>
            <span className="font-mono-num text-slate-600">
              τ = R×C = {((simState.rcResistanceKOhm * 1000 * simState.rcCapacitanceUf) / 1e6).toFixed(2)} s
            </span>
          </div>
          <svg viewBox="0 0 600 240" className="w-full max-h-60">
            <rect x="45" y="30" width="525" height="185" fill="#f0f5fc" stroke="#352811" strokeWidth="1.5" rx="6" />
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const y = 210 - f * 165;
              return (
                <g key={f}>
                  <line x1="50" y1={y} x2="565" y2={y} stroke="rgba(56,189,248,0.12)" strokeDasharray="4 4" />
                  <text x="40" y={y + 4} fill="#52525b" fontSize="11" textAnchor="end">
                    {(f * maxV).toFixed(1)}V
                  </text>
                </g>
              );
            })}
            {pts && <polyline points={pts} fill="none" stroke="#ca8a04" strokeWidth="3.5" strokeLinejoin="round" />}
            <text x="310" y="232" fill="#52525b" fontSize="12" textAnchor="middle">
              الزمن (ثانية) — {maxT.toFixed(1)} s
            </text>
          </svg>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="mb-2 text-xs font-bold text-amber-700">المخطط الرمزي لدارة RC (شحن / تفريغ)</p>
          <svg viewBox="0 0 560 150" className="w-full max-h-36">
            <path d="M80 120 L80 40 L210 40" stroke="#ef4444" strokeWidth="3" fill="none" />
            <path d="M270 40 L440 40 L440 70" stroke="#ef4444" strokeWidth="3" fill="none" />
            <path d="M440 96 L440 120 L80 120" stroke="#2563eb" strokeWidth="3" fill="none" />
            {/* DC Battery */}
            <rect x="60" y="65" width="40" height="28" fill="#ffffff" />
            <line x1="65" y1="73" x2="95" y2="73" stroke="#18181b" strokeWidth="4" />
            <line x1="72" y1="84" x2="88" y2="84" stroke="#18181b" strokeWidth="2.5" />
            <text x="48" y="83" fill="#18181b" fontSize="12" textAnchor="end">{simState.rcVoltage}V</text>
            {/* Resistor */}
            <rect x="210" y="28" width="60" height="24" fill="#18181b" stroke="#ca8a04" strokeWidth="2" rx="3" />
            <text x="240" y="44" fill="#18181b" fontSize="12" textAnchor="middle">{simState.rcResistanceKOhm}kΩ</text>
            {/* Capacitor */}
            <line x1="418" y1="70" x2="462" y2="70" stroke="#ca8a04" strokeWidth="4" />
            <line x1="418" y1="96" x2="462" y2="96" stroke="#ca8a04" strokeWidth="4" />
            <text x="478" y="88" fill="#18181b" fontSize="13">{simState.rcCapacitanceUf}µF</text>
          </svg>
        </div>
      </div>
    );
  }

  // Ohm's law / Series / Parallel Schematic
  if (simMode === 'circuit_ohms_law') {
    const req =
      simState.circuitMode === 'series'
        ? simState.r1Ohm + simState.r2Ohm
        : simState.circuitMode === 'parallel'
          ? 1 / (1 / Math.max(0.1, simState.r1Ohm) + 1 / Math.max(0.1, simState.r2Ohm))
          : simState.circuitMode === 'short'
            ? 0.2
            : simState.r1Ohm;
    const I = simState.switchClosed ? simState.circuitVoltage / Math.max(0.1, req) : 0;

    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#fffdf4] p-6">
        <p className="mb-3 text-sm font-bold text-amber-700">
          مخطط الدائرة الكهربائية — {simState.circuitMode === 'series' ? 'ربط التوالي' : simState.circuitMode === 'parallel' ? 'ربط التوازي' : simState.circuitMode === 'short' ? 'الدائرة القصيرة' : 'مقاومة مفردة'}
        </p>
        <svg viewBox="0 0 600 280" className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-2">
          {/* Main series loop: Battery(+) -> Switch -> Ammeter -> Load -> Battery(-) */}
          <path d="M275 230 L70 230 L70 60 L190 60" fill="none" stroke="#ef4444" strokeWidth="3" />
          <path d="M414 60 L530 60 L530 230 L325 230" fill="none" stroke="#2563eb" strokeWidth="3" />
          {/* Battery bottom */}
          <rect x="275" y="216" width="50" height="28" fill="#ffffff" />
          <line x1="290" y1="210" x2="290" y2="250" stroke="#ef4444" strokeWidth="4" />
          <text x="278" y="212" fill="#b91c1c" fontSize="13" fontWeight="bold">+</text>
          <line x1="308" y1="220" x2="308" y2="240" stroke="#2563eb" strokeWidth="2.5" />
          <text x="316" y="214" fill="#1d4ed8" fontSize="14" fontWeight="bold">−</text>
          <text x="300" y="268" fill="#18181b" fontSize="14" textAnchor="middle">{simState.circuitVoltage} V</text>
          {/* Switch bottom-left */}
          <rect x="130" y="220" width="60" height="20" fill="#ffffff" />
          <circle cx="135" cy="230" r="4" fill="#facc15" />
          <circle cx="185" cy="230" r="4" fill="#facc15" />
          <line
            x1="135"
            y1="230"
            x2={simState.switchClosed ? 185 : 178}
            y2={simState.switchClosed ? 230 : 210}
            stroke="#ca8a04"
            strokeWidth="3"
          />
          <text x="160" y="254" fill="#52525b" fontSize="11" textAnchor="middle">{simState.switchClosed ? 'مفتاح مغلق' : 'مفتاح مفتوح'}</text>
          {/* Ammeter left (in series) */}
          <circle cx="70" cy="145" r="24" fill="#f0f5fc" stroke={simState.wrongAmmeterParallel ? '#ef4444' : '#eab308'} strokeWidth="3" />
          <text x="70" y="150" fill="#18181b" fontSize="16" fontWeight="bold" textAnchor="middle">A</text>
          <text x="104" y="150" fill="#a16207" fontSize="13">{I.toFixed(2)} A</text>
          {/* Resistors / Bulbs top */}
          {simState.circuitMode === 'parallel' ? (
            <>
              <rect x="260" y="44" width="84" height="32" fill="#18181b" stroke="#ef4444" strokeWidth="2.5" rx="4" />
              <text x="302" y="65" fill="#fff" fontSize="13" textAnchor="middle">R₁={simState.r1Ohm}Ω</text>
              <path d="M190 60 L260 60 M344 60 L414 60" stroke="#ef4444" strokeWidth="3" fill="none" />
              <path d="M190 60 L190 112 L260 112" stroke="#ef4444" strokeWidth="3" fill="none" />
              <path d="M344 112 L414 112 L414 60" stroke="#2563eb" strokeWidth="3" fill="none" />
              <rect x="260" y="96" width="84" height="32" fill="#18181b" stroke="#2563eb" strokeWidth="2.5" rx="4" />
              <text x="302" y="117" fill="#fff" fontSize="13" textAnchor="middle">R₂={simState.r2Ohm}Ω</text>
            </>
          ) : (
            <>
              <rect x="190" y="44" width="84" height="32" fill="#18181b" stroke="#f97316" strokeWidth="2.5" rx="4" />
              <text x="232" y="65" fill="#fff" fontSize="13" textAnchor="middle">R₁={simState.r1Ohm}Ω</text>
              {simState.circuitMode !== 'single' ? (
                <>
                  <line x1="274" y1="60" x2="330" y2="60" stroke="#f97316" strokeWidth="3" />
                  <rect x="330" y="44" width="84" height="32" fill="#18181b" stroke="#f97316" strokeWidth="2.5" rx="4" />
                  <text x="372" y="65" fill="#fff" fontSize="13" textAnchor="middle">R₂={simState.r2Ohm}Ω</text>
                </>
              ) : (
                <line x1="274" y1="60" x2="414" y2="60" stroke="#2563eb" strokeWidth="3" />
              )}
              {simState.circuitMode === 'short' && (
                <path d="M175 60 Q232 14 290 60" stroke="#ef4444" strokeWidth="4" fill="none" />
              )}
            </>
          )}
          {/* Voltmeter connected IN PARALLEL across load with 2 leads (+ red, - blue) */}
          <path d="M170 60 L170 165 L276 165" fill="none" stroke="#ef4444" strokeWidth="2.5" strokeDasharray="5 3" />
          <path d="M434 60 L434 165 L324 165" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeDasharray="5 3" />
          <circle cx="170" cy="60" r="4.5" fill="#ef4444" />
          <circle cx="434" cy="60" r="4.5" fill="#2563eb" />
          <circle cx="300" cy="165" r="24" fill="#f0f5fc" stroke="#ca8a04" strokeWidth="3" />
          <text x="300" y="170" fill="#18181b" fontSize="16" fontWeight="bold" textAnchor="middle">V</text>
          <text x="300" y="202" fill="#38bdf8" fontSize="12" textAnchor="middle">{simState.switchClosed ? simState.circuitVoltage.toFixed(1) : '0.0'} V</text>
        </svg>
        <p className="mt-3 text-xs text-slate-700">
          المقاومة المكافئة: <span className="font-mono-num font-bold text-amber-700">{req.toFixed(2)} Ω</span>
          {' · '}
          التيار الكلي: <span className="font-mono-num font-bold text-amber-700">{I.toFixed(2)} A</span>
        </p>
      </div>
    );
  }

  // Generic crisp scientific diagram for other chapters
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#fffdf4] p-6 text-center">
      <div className="max-w-lg rounded-2xl border border-slate-200 bg-white p-6">
        <p className="text-base font-bold text-amber-700">المخطط العلمي التوضيحي للتجربة</p>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">
          {simMode === 'electrostatics_charging' && 'الذرة المتعادلة تفقد إلكترونات (تشحن موجباً) أو تكتسب إلكترونات (تشحن سالباً). في الحث تتكون شحنة مقيدة وأخرى طليقة تُفرّغ بالتأريض.'}
          {simMode === 'electroscope_lab' && 'انفراج ورقتي الكشاف يتناسب مع مقدار التنافر بين الشحنات المتشابهة على الساق والورقتين.'}
          {simMode === 'coulomb_lab' && 'F = k · (|q₁| · |q₂|) / r² — حيث k = 9 × 10⁹ N·m²/C² والمسافة r بالمتر.'}
          {simMode === 'magnetism_field' && 'خطوط المجال المغناطيسي مقفلة تتجه من N إلى S خارج المغناطيس ومن S إلى N داخله، وتزدحم عند الأقطاب، ويمكنها النفاذ خلال جسم الإنسان والكارتون والزجاج والماء.'}
          {simMode === 'battery_lemon_cell' && 'Zn (−) يفقد إلكترونات ← سلك خارجي ← Cu (+) يكتسب إلكترونات داخل المحلول الحامضي.'}
          {simMode === 'power_safety_lab' && 'السلك الحي L (220V) ← الفاصم (توالي) ← الأجهزة المنزلية (توازي) ← السلك المتعادل N، والغلاف المعدني يُؤرّض عبر E.'}
          {simMode === 'electromagnetism_oersted' && 'قاعدة الكف اليمنى: الإبهام يشير لاتجاه التيار في السلك أو القطب الشمالي داخل الملف، ولف الأصابع لاتجاه المجال/التيار.'}
          {simMode === 'electromagnetic_induction' && 'مولد AC (حلقتان منزلقان): موجة جيبية متناوبة. مولد DC (المبادل - نصفي حلقة): موجة نبضية باتجاه واحد.'}
          {simMode === 'transformer_lab' && 'V₂ / V₁ = N₂ / N₁ — نسبة التحويل أكبر من 1 للرافعة وأقل من 1 للخافضة. لا تعمل على DC أبداً.'}
          {simMode === 'energy_sources_lab' && 'الشمسية (P-N فوسفور/بورون) · الرياح (≥ 5.4 m/s) · المائية (طاقة كامنة ← حركية ← كهربائية).'}
          {simMode === 'atmosphere_waves_lab' && 'التروبوسفير (0-14 km) · الستراتوسفير والأوزون (14-50 km) · الميزوسفير (50-90 km) · الثرموسفير/الأيونوسفير (90-500 km) · الإكسوسفير (>500 km).'}
          {simMode === 'g6_eddy_currents' && 'التيارات الدوامة (فوكو) تكبح حركة الصفيحة الصماء بفعل قانون لنز؛ وتشقق الصفيحة كأسنان المشط يقطع مسارها ويزيد المقاومة فيقلل الكبح.'}
          {simMode === 'g6_self_induction' && 'عند فتح المفتاح يتلاشى التيار بسرعة فائقة فيتولد في الملف قوة دافعة محتثة ذاتية كبيرة (εind = −L ΔI/Δt > 80V) تشعل مصباح النيون.'}
          {simMode === 'g6_ac_inductor_lab' && 'رادة الحث XL = 2πfL تتناسب طردياً مع تردد المصدر المتناوب (f) ومعامل الحث الذاتي (L) الذي يزداد بإدخال قلب الحديد المطاوع.'}
          {simMode === 'g6_hertz_waves_lab' && 'تجربة هيرتز: يولّد التفريغ الكهربائي المتذبذب موجات كهرومغناطيسية مستقطبة تُستقبل بالرنين عندما يوازي محور حلقة الاستقبال محور المرسل.'}
          {simMode === 'g6_optics_lab' && 'البصريات الفيزيائية: تداخل الشقين Δy = λL/d، حيود الشق الضيق، الاستقطاب وفق قانون مالوس I = I₀cos²θ، وزاوية بروستر tan(θp) = n.'}
          {simMode === 'g6_modern_physics_lab' && 'معادلة أينشتاين الكهروضوئية Kmax = hf − Φ = eVs، ومبدأ اللادقة لهايزنبرغ Δx·Δp ≥ h/4π.'}
          {simMode === 'g6_electronics_lab' && 'الثنائي PN يمرّر التيار في الانحياز الأمامي (تضيق منطقة الاستنزاف) ويمنعه في العكسي؛ والترانزستور يضخّم تيار القاعدة IB إلى تيار جامع IC = βIB.'}
          {simMode === 'g6_spectra_laser_lab' && 'الأطياف الخطية بصمة ذرية لكل عنصر (سلسلة بالمر للهيدروجين)، والليزر يعتمد على التوزيع المعكوس والانبعاث المحفّز.'}
          {simMode === 'g6_nuclear_lab' && 'القدرة على النفوذ: أشعة ألفا (α) توقفها ورقة، وبيتا (β) توقفها صفيحة ألومنيوم، بينما أشعة كاما (γ) تحتاج درع رصاص سميك.'}
        </p>
        <div className="mt-4 rounded-xl border border-slate-200 bg-[#f4f7fb] p-3 text-xs font-medium text-slate-700">
          بدّل إلى تبويب «محاكاة 3D» في الأعلى للتفاعل المباشر مع الأدوات والمجسمات ثلاثية الأبعاد.
        </div>
      </div>
    </div>
  );
};
