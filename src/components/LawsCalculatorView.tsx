import React, { useMemo, useState } from 'react';
import { Bot, Calculator, Check, Copy, PenTool } from 'lucide-react';
import {
  PhysicsSolution,
  solveCoulomb,
  solveCurrent,
  solveElectricField,
  solveElectronCount,
  solveEmf,
  solveOhmsLaw,
  solvePower,
  solveResistors,
  solveTransformer,
} from '../engine/physicsEngine';
import { DeviceMode } from './VirtualLabView';
import { LawsMathTutorPanel } from './LawsMathTutorPanel';

type CalcTab =
  | 'electrons'
  | 'coulomb'
  | 'field'
  | 'current'
  | 'ohm'
  | 'resistors'
  | 'emf'
  | 'power'
  | 'transformer';

interface LawsCalculatorViewProps {
  deviceMode: DeviceMode;
  onProblemSolved: () => void;
  onOpenWhiteboard?: () => void;
}

export const LawsCalculatorView: React.FC<LawsCalculatorViewProps> = ({
  deviceMode,
  onProblemSolved,
  onOpenWhiteboard,
}) => {
  const [tab, setTab] = useState<CalcTab>('coulomb');
  const [copied, setCopied] = useState(false);
  const isSmart = deviceMode === 'smartboard';

  // Form states
  const [elQ, setElQ] = useState(1.6);
  const [elUnit, setElUnit] = useState<'C' | 'mC' | 'uC' | 'nC' | 'pC'>('uC');

  const [cQ1, setCQ1] = useState(4);
  const [cU1, setCU1] = useState<'C' | 'mC' | 'uC' | 'nC' | 'pC'>('uC');
  const [cQ2, setCQ2] = useState(-6);
  const [cU2, setCU2] = useState<'C' | 'mC' | 'uC' | 'nC' | 'pC'>('uC');
  const [cR, setCR] = useState(10);
  const [cRUnit, setCRUnit] = useState<'m' | 'cm' | 'mm'>('cm');

  const [efF, setEfF] = useState(12);
  const [efQ, setEfQ] = useState(3);
  const [efUnit, setEfUnit] = useState<'C' | 'mC' | 'uC' | 'nC' | 'pC'>('uC');

  const [curQ, setCurQ] = useState(1.2);
  const [curQUnit, setCurQUnit] = useState<'C' | 'mC' | 'uC' | 'nC' | 'pC'>('C');
  const [curT, setCurT] = useState(4);
  const [curTUnit, setCurTUnit] = useState<'s' | 'min' | 'h'>('s');

  const [ohmMode, setOhmMode] = useState<'R' | 'V' | 'I'>('I');
  const [ohmV, setOhmV] = useState(12);
  const [ohmI, setOhmI] = useState(2);
  const [ohmR, setOhmR] = useState(6);

  const [resConn, setResConn] = useState<'series' | 'parallel'>('parallel');
  const [r1, setR1] = useState(6);
  const [r2, setR2] = useState(12);
  const [r3, setR3] = useState(0);
  const [rV, setRV] = useState(12);

  const [emfW, setEmfW] = useState(20);
  const [emfQ, setEmfQ] = useState(10);

  const [pV, setPV] = useState(220);
  const [pI, setPI] = useState(5);
  const [pH, setPH] = useState(2);
  const [pPrice, setPPrice] = useState(100);

  const [trN1, setTrN1] = useState(6000);
  const [trN2, setTrN2] = useState(300);
  const [trV1, setTrV1] = useState(240);
  const [trI1, setTrI1] = useState(0.5);
  const [trEff, setTrEff] = useState(95);

  const solution: PhysicsSolution = useMemo(() => {
    switch (tab) {
      case 'electrons':
        return solveElectronCount(elQ, elUnit);
      case 'coulomb':
        return solveCoulomb(cQ1, cU1, cQ2, cU2, cR, cRUnit);
      case 'field':
        return solveElectricField(efF, efQ, efUnit);
      case 'current':
        return solveCurrent(curQ, curQUnit, curT, curTUnit);
      case 'ohm':
        return solveOhmsLaw(ohmMode, ohmV, ohmI, ohmR);
      case 'resistors':
        return solveResistors(resConn, [r1, r2, r3].filter((v) => v > 0), rV);
      case 'emf':
        return solveEmf(emfW, emfQ);
      case 'power':
        return solvePower(pV, pI, pH, pPrice);
      case 'transformer':
        return solveTransformer(trN1, trN2, trV1, trI1, trEff);
    }
  }, [tab, elQ, elUnit, cQ1, cU1, cQ2, cU2, cR, cRUnit, efF, efQ, efUnit, curQ, curQUnit, curT, curTUnit, ohmMode, ohmV, ohmI, ohmR, resConn, r1, r2, r3, rV, emfW, emfQ, pV, pI, pH, pPrice, trN1, trN2, trV1, trI1, trEff]);

  const activeInputs = useMemo((): Record<string, string | number | boolean | number[]> => {
    switch (tab) {
      case 'electrons':
        return { q: elQ, unit: elUnit };
      case 'coulomb':
        return { q1: cQ1, u1: cU1, q2: cQ2, u2: cU2, r: cR, rUnit: cRUnit };
      case 'field':
        return { F: efF, q: efQ, unit: efUnit };
      case 'current':
        return { q: curQ, qUnit: curQUnit, t: curT, tUnit: curTUnit };
      case 'ohm':
        return { mode: ohmMode, v: ohmV, i: ohmI, r: ohmR };
      case 'resistors':
        return { connection: resConn, rValues: [r1, r2, r3].filter((v) => v > 0), vTotal: rV };
      case 'emf':
        return { w: emfW, q: emfQ };
      case 'power':
        return { v: pV, i: pI, hours: pH, price: pPrice };
      case 'transformer':
        return { n1: trN1, n2: trN2, v1: trV1, i1: trI1, eff: trEff };
    }
  }, [tab, elQ, elUnit, cQ1, cU1, cQ2, cU2, cR, cRUnit, efF, efQ, efUnit, curQ, curQUnit, curT, curTUnit, ohmMode, ohmV, ohmI, ohmR, resConn, r1, r2, r3, rV, emfW, emfQ, pV, pI, pH, pPrice, trN1, trN2, trV1, trI1, trEff]);

  const inputCls = 'w-full rounded-xl border border-slate-200 bg-[#f4f7fb] px-3 py-2 text-sm text-[#0f172a] font-mono-num outline-none focus:border-amber-400';

  return (
    <div className="flex flex-col gap-5 animate-lab-enter">
      <div className="lab-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="min-w-0 flex-1">
          <h1 className={`${isSmart ? 'text-2xl' : 'text-xl'} flex items-center gap-2 font-extrabold text-[#0f172a]`}>
            <Calculator className="h-6 w-6 text-amber-700" />
            القوانين والمسائل — حاسبة فيزيائية تعليمية بالخطوات
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            تُظهر القانون، المعطيات، تحويل الوحدات، خطوات التعويض، والناتج النهائي مع مساعد ذكي مبسط وسبورة للحل
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => document.getElementById('laws-smart-assistant')?.scrollIntoView({ behavior: 'smooth' })}
            className="flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-900 transition hover:bg-amber-500/25"
          >
            <Bot className="h-4 w-4 text-amber-700" />
            المساعد الذكي للحل
          </button>
          {onOpenWhiteboard && (
            <button
              type="button"
              onClick={onOpenWhiteboard}
              className="flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-blue-50 px-3 py-2 text-xs font-bold text-amber-900 transition hover:bg-blue-100"
            >
              <PenTool className="h-4 w-4 text-amber-700" />
              السبورة
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(
          [
            ['coulomb', 'قانون كولوم (ف1)'],
            ['electrons', 'عدد الإلكترونات (ف1)'],
            ['field', 'المجال الكهربائي (ف1)'],
            ['current', 'شدة التيار (ف3)'],
            ['ohm', 'قانون أوم (ف3)'],
            ['resistors', 'توالي / توازي (ف3)'],
            ['emf', 'القوة الدافعة emf (ف4)'],
            ['power', 'القدرة والكلفة (ف5)'],
            ['transformer', 'المحولة الكهربائية (ف7)'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition ${
              tab === k ? 'bg-[#facc15] text-[#0f172a]' : 'bg-[#f4f7fb] text-slate-700 hover:text-[#0f172a]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        {/* Inputs */}
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-[#f4f7fb] p-5">
          <h2 className="text-sm font-bold text-amber-700">إدخال المعطيات</h2>

          {tab === 'electrons' && (
            <div className="grid grid-cols-[1fr_100px] gap-2">
              <label className="space-y-1 text-xs text-slate-700">
                <span>شحنة الجسم (q)</span>
                <input type="number" step="0.1" value={elQ} onChange={(e) => setElQ(Number(e.target.value))} className={inputCls} />
              </label>
              <label className="space-y-1 text-xs text-slate-700">
                <span>الوحدة</span>
                <select value={elUnit} onChange={(e) => setElUnit(e.target.value as typeof elUnit)} className={inputCls}>
                  <option value="C">C</option><option value="mC">mC</option><option value="uC">µC</option><option value="nC">nC</option><option value="pC">pC</option>
                </select>
              </label>
            </div>
          )}

          {tab === 'coulomb' && (
            <div className="space-y-3">
              <div className="grid grid-cols-[1fr_92px] gap-2">
                <label className="space-y-1 text-xs text-slate-700"><span>q₁</span><input type="number" value={cQ1} onChange={(e) => setCQ1(Number(e.target.value))} className={inputCls} /></label>
                <label className="space-y-1 text-xs text-slate-700"><span>الوحدة</span><select value={cU1} onChange={(e) => setCU1(e.target.value as typeof cU1)} className={inputCls}><option value="C">C</option><option value="uC">µC</option><option value="nC">nC</option></select></label>
              </div>
              <div className="grid grid-cols-[1fr_92px] gap-2">
                <label className="space-y-1 text-xs text-slate-700"><span>q₂</span><input type="number" value={cQ2} onChange={(e) => setCQ2(Number(e.target.value))} className={inputCls} /></label>
                <label className="space-y-1 text-xs text-slate-700"><span>الوحدة</span><select value={cU2} onChange={(e) => setCU2(e.target.value as typeof cU2)} className={inputCls}><option value="C">C</option><option value="uC">µC</option><option value="nC">nC</option></select></label>
              </div>
              <div className="grid grid-cols-[1fr_92px] gap-2">
                <label className="space-y-1 text-xs text-slate-700"><span>البعد (r)</span><input type="number" min="0.1" step="0.5" value={cR} onChange={(e) => setCR(Number(e.target.value))} className={inputCls} /></label>
                <label className="space-y-1 text-xs text-slate-700"><span>الوحدة</span><select value={cRUnit} onChange={(e) => setCRUnit(e.target.value as typeof cRUnit)} className={inputCls}><option value="m">m</option><option value="cm">cm</option><option value="mm">mm</option></select></label>
              </div>
            </div>
          )}

          {tab === 'field' && (
            <div className="space-y-3">
              <label className="block space-y-1 text-xs text-slate-700"><span>القوة (F) بالنيوتن</span><input type="number" value={efF} onChange={(e) => setEfF(Number(e.target.value))} className={inputCls} /></label>
              <div className="grid grid-cols-[1fr_92px] gap-2">
                <label className="space-y-1 text-xs text-slate-700"><span>الشحنة (q)</span><input type="number" value={efQ} onChange={(e) => setEfQ(Number(e.target.value))} className={inputCls} /></label>
                <label className="space-y-1 text-xs text-slate-700"><span>الوحدة</span><select value={efUnit} onChange={(e) => setEfUnit(e.target.value as typeof efUnit)} className={inputCls}><option value="C">C</option><option value="uC">µC</option><option value="nC">nC</option></select></label>
              </div>
            </div>
          )}

          {tab === 'current' && (
            <div className="space-y-3">
              <div className="grid grid-cols-[1fr_92px] gap-2">
                <label className="space-y-1 text-xs text-slate-700"><span>الشحنة (q)</span><input type="number" step="0.1" value={curQ} onChange={(e) => setCurQ(Number(e.target.value))} className={inputCls} /></label>
                <label className="space-y-1 text-xs text-slate-700"><span>الوحدة</span><select value={curQUnit} onChange={(e) => setCurQUnit(e.target.value as typeof curQUnit)} className={inputCls}><option value="C">C</option><option value="mC">mC</option><option value="uC">µC</option></select></label>
              </div>
              <div className="grid grid-cols-[1fr_92px] gap-2">
                <label className="space-y-1 text-xs text-slate-700"><span>الزمن (t)</span><input type="number" step="1" value={curT} onChange={(e) => setCurT(Number(e.target.value))} className={inputCls} /></label>
                <label className="space-y-1 text-xs text-slate-700"><span>الوحدة</span><select value={curTUnit} onChange={(e) => setCurTUnit(e.target.value as typeof curTUnit)} className={inputCls}><option value="s">s</option><option value="min">min</option><option value="h">h</option></select></label>
              </div>
            </div>
          )}

          {tab === 'ohm' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                {(['I', 'V', 'R'] as const).map((m) => (
                  <button key={m} onClick={() => setOhmMode(m)} className={`flex-1 rounded-xl py-2 text-xs font-bold ${ohmMode === m ? 'bg-[#facc15] text-[#0f172a]' : 'bg-[#f4f7fb] text-slate-700'}`}>
                    احسب {m}
                  </button>
                ))}
              </div>
              {ohmMode !== 'V' && <label className="block space-y-1 text-xs text-slate-700"><span>فرق الجهد V</span><input type="number" value={ohmV} onChange={(e) => setOhmV(Number(e.target.value))} className={inputCls} /></label>}
              {ohmMode !== 'I' && <label className="block space-y-1 text-xs text-slate-700"><span>التيار I (A)</span><input type="number" step="0.1" value={ohmI} onChange={(e) => setOhmI(Number(e.target.value))} className={inputCls} /></label>}
              {ohmMode !== 'R' && <label className="block space-y-1 text-xs text-slate-700"><span>المقاومة R (Ω)</span><input type="number" step="0.5" value={ohmR} onChange={(e) => setOhmR(Number(e.target.value))} className={inputCls} /></label>}
            </div>
          )}

          {tab === 'resistors' && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <button onClick={() => setResConn('series')} className={`flex-1 rounded-xl py-2 text-xs font-bold ${resConn === 'series' ? 'bg-[#facc15] text-[#0f172a]' : 'bg-[#f4f7fb] text-slate-700'}`}>توالي</button>
                <button onClick={() => setResConn('parallel')} className={`flex-1 rounded-xl py-2 text-xs font-bold ${resConn === 'parallel' ? 'bg-[#facc15] text-[#0f172a]' : 'bg-[#f4f7fb] text-slate-700'}`}>توازي</button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1 text-xs text-slate-700"><span>R₁ (Ω)</span><input type="number" value={r1} onChange={(e) => setR1(Number(e.target.value))} className={inputCls} /></label>
                <label className="space-y-1 text-xs text-slate-700"><span>R₂ (Ω)</span><input type="number" value={r2} onChange={(e) => setR2(Number(e.target.value))} className={inputCls} /></label>
                <label className="space-y-1 text-xs text-slate-700"><span>R₃ (اختياري)</span><input type="number" value={r3} onChange={(e) => setR3(Number(e.target.value))} className={inputCls} /></label>
              </div>
              <label className="block space-y-1 text-xs text-slate-700"><span>فرق الجهد الكلي V</span><input type="number" value={rV} onChange={(e) => setRV(Number(e.target.value))} className={inputCls} /></label>
            </div>
          )}

          {tab === 'emf' && (
            <div className="space-y-3">
              <label className="block space-y-1 text-xs text-slate-700"><span>الشغل / الطاقة W (جول)</span><input type="number" value={emfW} onChange={(e) => setEmfW(Number(e.target.value))} className={inputCls} /></label>
              <label className="block space-y-1 text-xs text-slate-700"><span>الشحنة q (كولوم)</span><input type="number" value={emfQ} onChange={(e) => setEmfQ(Number(e.target.value))} className={inputCls} /></label>
            </div>
          )}

          {tab === 'power' && (
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1 text-xs text-slate-700"><span>الفولطية V</span><input type="number" value={pV} onChange={(e) => setPV(Number(e.target.value))} className={inputCls} /></label>
              <label className="space-y-1 text-xs text-slate-700"><span>التيار I (A)</span><input type="number" step="0.5" value={pI} onChange={(e) => setPI(Number(e.target.value))} className={inputCls} /></label>
              <label className="space-y-1 text-xs text-slate-700"><span>الزمن (ساعات)</span><input type="number" step="0.5" value={pH} onChange={(e) => setPH(Number(e.target.value))} className={inputCls} /></label>
              <label className="space-y-1 text-xs text-slate-700"><span>سعر الوحدة (د.ع)</span><input type="number" value={pPrice} onChange={(e) => setPPrice(Number(e.target.value))} className={inputCls} /></label>
            </div>
          )}

          {tab === 'transformer' && (
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1 text-xs text-slate-700"><span>لفات الابتدائي N₁</span><input type="number" value={trN1} onChange={(e) => setTrN1(Number(e.target.value))} className={inputCls} /></label>
              <label className="space-y-1 text-xs text-slate-700"><span>لفات الثانوي N₂</span><input type="number" value={trN2} onChange={(e) => setTrN2(Number(e.target.value))} className={inputCls} /></label>
              <label className="space-y-1 text-xs text-slate-700"><span>V₁ (AC)</span><input type="number" value={trV1} onChange={(e) => setTrV1(Number(e.target.value))} className={inputCls} /></label>
              <label className="space-y-1 text-xs text-slate-700"><span>I₁ (A)</span><input type="number" step="0.1" value={trI1} onChange={(e) => setTrI1(Number(e.target.value))} className={inputCls} /></label>
              <label className="col-span-2 space-y-1 text-xs text-slate-700"><span>كفاءة المحولة η (%)</span><input type="number" min="10" max="100" value={trEff} onChange={(e) => setTrEff(Number(e.target.value))} className={inputCls} /></label>
            </div>
          )}

          <button
            onClick={onProblemSolved}
            className="mt-2 w-full rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-[#0f172a] hover:bg-amber-400 transition"
          >
            سجّل المسألة ضمن إنجازاتي ✓
          </button>
        </section>

        {/* Step-by-Step Educational Solution */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-[#f4f7fb] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <h2 className="text-lg font-extrabold text-[#0f172a]">{solution.lawName}</h2>
            <div className="flex flex-wrap items-center gap-2">
              <span className="ltr-formula rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-sm font-bold text-amber-700">
                {solution.lawFormula}
              </span>
              <button
                type="button"
                onClick={() => {
                  const text = [
                    `${solution.lawName} (${solution.lawFormula})`,
                    `المعطيات: ${solution.givens.join(' | ')}`,
                    ...solution.steps.map(
                      (s, i) => `${i + 1}. ${s.label}${s.formula ? `: ${s.formula}` : ''} — ${s.detail}`
                    ),
                    `الناتج النهائي: ${solution.resultValue} ${solution.resultUnit}`,
                  ].join('\n');
                  navigator.clipboard?.writeText(text).catch(() => {});
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2000);
                }}
                className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition whitespace-nowrap ${
                  copied
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                    : 'border-blue-200 bg-white text-[#1d4ed8] hover:bg-blue-50'
                }`}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'تم النسخ' : 'نسخ الحل'}
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-[#f4f7fb] p-3.5">
              <p className="text-xs font-bold text-amber-700">المعطيات</p>
              <ul className="mt-1.5 space-y-1 text-xs text-slate-800">
                {solution.givens.map((g, i) => <li key={i} className="ltr-formula text-right">{g}</li>)}
              </ul>
            </div>
            <div className="rounded-xl bg-[#f4f7fb] p-3.5">
              <p className="text-xs font-bold text-amber-700">تحويل الوحدات</p>
              <ul className="mt-1.5 space-y-1 text-xs text-slate-800">
                {solution.conversions.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold text-slate-700">خطوات الحل المفصّلة</p>
            {solution.steps.map((s, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-[#f4f7fb] p-3.5">
                <p className="text-xs font-bold text-amber-700">
                  {idx + 1}. {s.label}
                </p>
                {s.formula && (
                  <p className="ltr-formula mt-1.5 rounded-lg bg-[#f4f7fb] px-3 py-1.5 text-sm font-bold text-[#0f172a]">
                    {s.formula}
                  </p>
                )}
                <p className="mt-1.5 text-xs text-slate-700">{s.detail}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-center">
            <p className="text-xs font-bold text-emerald-700">الناتج النهائي</p>
            <p className="font-mono-num mt-1 text-2xl font-extrabold text-[#0f172a]">{solution.resultValue}</p>
            <p className="mt-0.5 text-xs text-emerald-800">{solution.resultUnit}</p>
          </div>

          {solution.note && (
            <p className="rounded-xl bg-blue-50/70 p-3 text-xs text-amber-900">{solution.note}</p>
          )}
        </section>
      </div>

      {/* Smart Virtual Assistant inside Laws & Problems Section */}
      <LawsMathTutorPanel
        tab={tab}
        solution={solution}
        inputs={activeInputs}
        onOpenWhiteboard={onOpenWhiteboard}
      />
    </div>
  );
};
