import React, { useState } from 'react';
import { Eye, EyeOff, ZoomIn, ZoomOut } from 'lucide-react';
import { DeviceMode } from './VirtualLabView';

type DiagramId =
  | 'electric_field'
  | 'magnetic_field'
  | 'electroscope'
  | 'series_parallel'
  | 'transformer'
  | 'ac_dc'
  | 'atmosphere';

const DIAGRAMS: { id: DiagramId; title: string; chapter: string; page: string; caption: string }[] = [
  { id: 'electric_field', title: 'خطوط المجال الكهربائي', chapter: 'الفصل 1', page: 'ص 29–30', caption: 'تنطلق خطوط المجال الكهربائي من الشحنة الموجبة (+) وتنتهي عند السالبة (−) ولا تتقاطع أبداً.' },
  { id: 'magnetic_field', title: 'خطوط المجال المغناطيسي', chapter: 'الفصل 2', page: 'ص 42–45', caption: 'خطوط مقفلة تتجه من القطب الشمالي (N) إلى الجنوبي (S) خارج المغناطيس وتكمل دورتها داخله.' },
  { id: 'electroscope', title: 'تركيب الكشاف الكهربائي', chapter: 'الفصل 1', page: 'ص 15–16', caption: 'يتكون من قرص معدني، ساق معدنية، سدادة عازلة (فلين/مطاط)، ورقتين ذهبيتين، ووعاء زجاجي.' },
  { id: 'series_parallel', title: 'مقارنة ربط التوالي والتوازي', chapter: 'الفصل 3', page: 'ص 74–78', caption: 'التوالي: التيار متساوٍ والمقاومة تزداد. التوازي: فرق الجهد متساوٍ والمقاومة المكافئة تقل.' },
  { id: 'transformer', title: 'تركيب المحولة الكهربائية', chapter: 'الفصل 7', page: 'ص 152–155', caption: 'ملف ابتدائي N₁ وملف ثانوي N₂ ملفوفان على قلب مغلق من صفائح الحديد المطاوع المعزولة.' },
  { id: 'ac_dc', title: 'مقارنة موجة AC وموجة DC', chapter: 'الفصل 6', page: 'ص 140–143', caption: 'التيار المتناوب يتغير مقداراً واتجاهاً (حلقتا زلق)، والتيار المستمر النبضي ثابت الاتجاه (مبادل).' },
  { id: 'atmosphere', title: 'طبقات الغلاف الجوي والأوزون', chapter: 'الفصل 9', page: 'ص 179–185', caption: 'التروبوسفير (0–14 km)، الستراتوسفير والأوزون (25 km)، الميزوسفير، الثرموسفير (الأيونوسفير)، والإكسوسفير.' },
];

export const DiagramsView: React.FC<{ deviceMode: DeviceMode }> = ({ deviceMode }) => {
  const [selected, setSelected] = useState<DiagramId>('electric_field');
  const [zoom, setZoom] = useState(1);
  const [hideCaption, setHideCaption] = useState(false);
  const active = DIAGRAMS.find((d) => d.id === selected) || DIAGRAMS[0];
  const isSmart = deviceMode === 'smartboard';

  return (
    <div className="flex flex-col gap-5 animate-lab-enter">
      <div className="lab-panel rounded-2xl p-4">
        <h1 className={`${isSmart ? 'text-2xl' : 'text-xl'} flex items-center gap-2 font-extrabold text-[#0f172a]`}>
          <Eye className="h-6 w-6 text-amber-700" />
          الرسومات والمخططات العلمية التفاعلية
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          رسومات متجهة واضحة للطباعة والعرض على الشاشات الذكية والهواتف
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 touch-pan-x">
        {DIAGRAMS.map((d) => (
          <button
            key={d.id}
            onClick={() => setSelected(d.id)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition ${
              selected === d.id
                ? 'bg-[#facc15] text-[#0f172a] shadow-sm'
                : 'lab-card text-slate-700 hover:text-[#0f172a]'
            }`}
          >
            {d.title}
          </button>
        ))}
      </div>

      <section className="lab-panel rounded-2xl p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-[#0f172a]">{active.title}</h2>
            <span className="text-xs font-bold text-amber-700">{active.chapter} · {active.page}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-[#f4f7fb] p-0.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
                className="rounded-lg p-1.5 text-slate-700 hover:bg-white hover:text-[#2563eb]"
                title="تصغير المخطط"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="font-mono-num px-1.5 text-[11px] font-bold text-[#0f172a]"
                title="إعادة الحجم الطبيعي"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
                className="rounded-lg p-1.5 text-slate-700 hover:bg-white hover:text-[#2563eb]"
                title="تكبير المخطط"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setHideCaption((v) => !v)}
              className={`flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition whitespace-nowrap ${
                hideCaption
                  ? 'border-amber-400 bg-amber-50 text-amber-900'
                  : 'border-slate-200 bg-[#f4f7fb] text-slate-700 hover:bg-blue-50 hover:text-[#1d4ed8]'
              }`}
            >
              {hideCaption ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {hideCaption ? 'إظهار الشرح' : 'اختبر نفسك'}
            </button>
          </div>
        </div>

        <div className="overflow-auto rounded-2xl border border-slate-200 bg-[#f4f7fb] p-4 shadow-inner">
          <div
            className="mx-auto flex items-center justify-center transition-transform duration-200 origin-center"
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center top' }}
          >
          {selected === 'electric_field' && (
            <svg viewBox="0 0 600 260" className="w-full max-w-2xl">
              {[ -80, -40, 0, 40, 80 ].map((dy, i) => (
                <path key={i} d={`M170 130 Q300 ${130 + dy * 1.4} 430 130`} stroke="#38bdf8" strokeWidth="2.5" fill="none" />
              ))}
              <circle cx="170" cy="130" r="34" fill="#ef4444" />
              <text x="170" y="140" fill="#fff" fontSize="28" fontWeight="bold" textAnchor="middle">+</text>
              <circle cx="430" cy="130" r="34" fill="#0ea5e9" />
              <text x="430" y="140" fill="#fff" fontSize="28" fontWeight="bold" textAnchor="middle">−</text>
              <text x="300" y="236" fill="#94a3b8" fontSize="14" textAnchor="middle">من الموجب (+) إلى السالب (−)</text>
            </svg>
          )}

          {selected === 'magnetic_field' && (
            <svg viewBox="0 0 600 260" className="w-full max-w-2xl">
              {[ 45, 80, 115 ].map((ry, i) => (
                <ellipse key={i} cx="300" cy="130" rx={110 + i * 32} ry={ry} stroke="#38bdf8" strokeWidth="2" fill="none" strokeDasharray={i === 2 ? '6 4' : undefined} />
              ))}
              <rect x="200" y="106" width="100" height="48" fill="#ef4444" rx="4" />
              <rect x="300" y="106" width="100" height="48" fill="#2563eb" rx="4" />
              <text x="250" y="137" fill="#fff" fontSize="22" fontWeight="bold" textAnchor="middle">N</text>
              <text x="350" y="137" fill="#fff" fontSize="22" fontWeight="bold" textAnchor="middle">S</text>
            </svg>
          )}

          {selected === 'electroscope' && (
            <svg viewBox="0 0 500 280" className="w-full max-w-lg">
              <rect x="150" y="80" width="200" height="165" rx="18" fill="rgba(186,230,253,0.12)" stroke="#7dd3fc" strokeWidth="3" />
              <rect x="220" y="68" width="60" height="24" fill="#92400e" rx="4" />
              <rect x="245" y="45" width="10" height="115" fill="#eab308" />
              <ellipse cx="250" cy="40" rx="58" ry="12" fill="#facc15" />
              <line x1="250" y1="158" x2="215" y2="215" stroke="#fde047" strokeWidth="6" strokeLinecap="round" />
              <line x1="250" y1="158" x2="285" y2="215" stroke="#fde047" strokeWidth="6" strokeLinecap="round" />
              <text x="370" y="45" fill="#bae6fd" fontSize="14">قرص معدني</text>
              <text x="370" y="85" fill="#fde68a" fontSize="14">سدادة عازلة</text>
              <text x="370" y="195" fill="#fde047" fontSize="14">ورقتان ذهبيتان</text>
            </svg>
          )}

          {selected === 'series_parallel' && (
            <svg viewBox="0 0 640 240" className="w-full max-w-2xl">
              <text x="160" y="28" fill="#38bdf8" fontSize="16" fontWeight="bold" textAnchor="middle">ربط التوالي</text>
              <rect x="40" y="55" width="240" height="130" fill="none" stroke="#38bdf8" strokeWidth="3" rx="6" />
              <rect x="85" y="42" width="54" height="26" fill="#0d1f36" stroke="#f97316" strokeWidth="2.5" rx="4" />
              <text x="112" y="60" fill="#fff" fontSize="12" textAnchor="middle">R₁</text>
              <rect x="180" y="42" width="54" height="26" fill="#0d1f36" stroke="#f97316" strokeWidth="2.5" rx="4" />
              <text x="207" y="60" fill="#fff" fontSize="12" textAnchor="middle">R₂</text>
              <text x="160" y="216" fill="#94a3b8" fontSize="13" textAnchor="middle">Req = R₁ + R₂  (I ثابت)</text>

              <text x="480" y="28" fill="#eab308" fontSize="16" fontWeight="bold" textAnchor="middle">ربط التوازي</text>
              <rect x="360" y="55" width="240" height="130" fill="none" stroke="#eab308" strokeWidth="3" rx="6" />
              <line x1="360" y1="115" x2="600" y2="115" stroke="#eab308" strokeWidth="3" />
              <rect x="446" y="42" width="68" height="26" fill="#0d1f36" stroke="#38bdf8" strokeWidth="2.5" rx="4" />
              <text x="480" y="60" fill="#fff" fontSize="12" textAnchor="middle">R₁</text>
              <rect x="446" y="102" width="68" height="26" fill="#0d1f36" stroke="#38bdf8" strokeWidth="2.5" rx="4" />
              <text x="480" y="120" fill="#fff" fontSize="12" textAnchor="middle">R₂</text>
              <text x="480" y="216" fill="#94a3b8" fontSize="13" textAnchor="middle">1/Req = 1/R₁ + 1/R₂  (V ثابت)</text>
            </svg>
          )}

          {selected === 'transformer' && (
            <svg viewBox="0 0 600 240" className="w-full max-w-2xl">
              <rect x="190" y="45" width="220" height="150" fill="none" stroke="#64748b" strokeWidth="32" rx="8" />
              {[78, 102, 126, 150].map((y) => (
                <React.Fragment key={y}>
                  <line x1="158" y1={y} x2="222" y2={y + 10} stroke="#f97316" strokeWidth="7" strokeLinecap="round" />
                  <line x1="378" y1={y} x2="442" y2={y + 10} stroke="#38bdf8" strokeWidth="7" strokeLinecap="round" />
                </React.Fragment>
              ))}
              <text x="98" y="125" fill="#f97316" fontSize="16" fontWeight="bold" textAnchor="middle">N₁ (AC)</text>
              <text x="502" y="125" fill="#38bdf8" fontSize="16" fontWeight="bold" textAnchor="middle">N₂ (خرج)</text>
              <text x="300" y="226" fill="#cbd5e1" fontSize="13" textAnchor="middle">قلب حديد مطاوع (صفائح معزولة لتقليل التيارات الدوامة)</text>
            </svg>
          )}

          {selected === 'ac_dc' && (
            <svg viewBox="0 0 620 220" className="w-full max-w-2xl">
              <line x1="30" y1="110" x2="290" y2="110" stroke="#334155" strokeWidth="2" />
              <path d="M35 110 Q75 20 115 110 T195 110 T275 110" fill="none" stroke="#38bdf8" strokeWidth="4" />
              <text x="160" y="195" fill="#38bdf8" fontSize="15" fontWeight="bold" textAnchor="middle">تيار متناوب AC (حلقتان)</text>

              <line x1="330" y1="130" x2="590" y2="130" stroke="#334155" strokeWidth="2" />
              <path d="M335 130 Q375 30 415 130 Q455 30 495 130 Q535 30 575 130" fill="none" stroke="#34d399" strokeWidth="4" />
              <text x="460" y="195" fill="#34d399" fontSize="15" fontWeight="bold" textAnchor="middle">تيار مستمر DC (مبادل)</text>
            </svg>
          )}

          {selected === 'atmosphere' && (
            <svg viewBox="0 0 600 260" className="w-full max-w-2xl">
              {[
                { y: 18, h: 40, c: '#312e81', name: 'الإكسوسفير (>500 km)' },
                { y: 60, h: 40, c: '#3730a3', name: 'الثرموسفير / الأيونوسفير (90–500 km)' },
                { y: 102, h: 40, c: '#1d4ed8', name: 'الميزوسفير (50–90 km)' },
                { y: 144, h: 48, c: '#0284c7', name: 'الستراتوسفير + طبقة الأوزون O₃ (14–50 km)' },
                { y: 194, h: 48, c: '#0d9488', name: 'التروبوسفير — الظواهر المناخية (0–14 km)' },
              ].map((l, i) => (
                <g key={i}>
                  <rect x="40" y={l.y} width="520" height={l.h} fill={l.c} rx="8" />
                  <text x="300" y={l.y + l.h / 2 + 5} fill="#fff" fontSize="14" fontWeight="bold" textAnchor="middle">
                    {l.name}
                  </text>
                </g>
              ))}
            </svg>
          )}
          </div>
        </div>

        {hideCaption ? (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-dashed border-amber-300 bg-amber-50/60 p-3.5 text-xs font-semibold text-amber-900">
            <span>حاول تذكّر وظيفة هذا المخطط ومكوناته قبل كشف الشرح!</span>
            <button
              type="button"
              onClick={() => setHideCaption(false)}
              className="shrink-0 rounded-lg bg-[#2563eb] px-2.5 py-1 text-[11px] font-bold text-white"
            >
              اكشف الإجابة
            </button>
          </div>
        ) : (
          <p className="mt-4 rounded-xl bg-[#f4f7fb] p-3.5 text-sm leading-relaxed text-slate-700">
            {active.caption}
          </p>
        )}
      </section>
    </div>
  );
};
