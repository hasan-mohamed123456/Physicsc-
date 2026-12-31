import React, { useMemo, useState } from 'react';
import { Atom, Loader2, Search, Shuffle, Square, Star, Volume2, X } from 'lucide-react';
import {
  PHYSICISTS_LIST,
  PHYSICIST_CATEGORIES,
  PhysicistCategory,
} from '../data/physicists';
import { CurriculumGrade } from '../services/storage';
import { DeviceMode } from './VirtualLabView';
import { useVoiceNarration } from '../hooks/useVoiceNarration';

interface PhysicistsViewProps {
  deviceMode: DeviceMode;
  grade: CurriculumGrade;
}

export const PhysicistsView: React.FC<PhysicistsViewProps> = ({ deviceMode, grade }) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<PhysicistCategory>('all');
  const [onlyCurrentGrade, setOnlyCurrentGrade] = useState(false);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem('physics_lab_fav_physicists');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [spotlightId, setSpotlightId] = useState<string | null>(null);
  const voice = useVoiceNarration();
  const isSmart = deviceMode === 'smartboard';

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        window.localStorage.setItem('physics_lab_fav_physicists', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const pickRandomSpotlight = () => {
    const pool = filtered.length > 0 ? filtered : PHYSICISTS_LIST;
    if (pool.length === 0) return;
    const candidate = pool[Math.floor(Math.random() * pool.length)];
    setSpotlightId(candidate.id);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PHYSICISTS_LIST.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (onlyCurrentGrade && !p.grades.includes(grade)) return false;
      if (onlyFavorites && !favorites.includes(p.id)) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.englishName.toLowerCase().includes(q) ||
        p.unitOrLaw.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.contributions.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [search, category, onlyCurrentGrade, onlyFavorites, favorites, grade]);

  const spotlight = useMemo(
    () => (spotlightId ? PHYSICISTS_LIST.find((p) => p.id === spotlightId) || null : null),
    [spotlightId]
  );

  return (
    <div className="space-y-4 animate-lab-enter">
      {/* Header & Search */}
      <div className="lab-panel flex flex-col gap-3 rounded-2xl p-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className={`${isSmart ? 'text-2xl' : 'text-xl'} flex items-center gap-2 font-extrabold text-[#0f172a]`}>
            <Atom className="h-6 w-6 text-amber-700" />
            علماء الفيزياء وإسهاماتهم ({filtered.length})
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            تعرّف على العلماء الذين أسّسوا القوانين والوحدات في منهجي الثالث المتوسط والسادس العلمي
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute top-2.5 right-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن عالم أو قانون..."
              className="w-full rounded-xl border border-slate-200 bg-[#f4f7fb] py-2 pr-9 pl-3 text-xs text-[#0f172a] placeholder-slate-400 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <button
            onClick={() => setOnlyCurrentGrade((v) => !v)}
            className={`rounded-xl border px-3 py-2 text-xs font-bold whitespace-nowrap transition ${
              onlyCurrentGrade
                ? 'border-amber-400 bg-[#2563eb] text-white'
                : 'border-slate-200 bg-[#f4f7fb] text-slate-700 hover:text-[#0f172a]'
            }`}
          >
            {grade === 'grade6' ? 'علماء السادس فقط' : 'علماء الثالث فقط'}
          </button>
          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold whitespace-nowrap transition ${
              onlyFavorites
                ? 'border-amber-400 bg-[#facc15] text-[#0f172a]'
                : 'border-slate-200 bg-[#f4f7fb] text-slate-700 hover:text-[#0f172a]'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${onlyFavorites ? 'fill-[#0f172a]' : 'text-amber-500'}`} />
            المفضلة ({favorites.length})
          </button>
          <button
            type="button"
            onClick={pickRandomSpotlight}
            className="flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-[#1d4ed8] hover:bg-blue-100 whitespace-nowrap"
          >
            <Shuffle className="h-3.5 w-3.5" />
            عالم عشوائي
          </button>
        </div>
      </div>

      {spotlight && (
        <div className="lab-panel flex flex-col gap-2 rounded-2xl border border-amber-300/80 bg-gradient-to-l from-amber-50/70 to-white p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold text-amber-700">اختيار عشوائي للمراجعة السريعة</span>
              <h2 className="text-base font-extrabold text-[#0f172a]">
                {spotlight.name} — <span className="text-[#2563eb]">{spotlight.unitOrLaw}</span>
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSpotlightId(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0f172a]"
              aria-label="إغلاق"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs leading-relaxed text-slate-700">{spotlight.summary}</p>
        </div>
      )}

      {/* Category Filter Strip */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {PHYSICIST_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setCategory(cat.id)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition whitespace-nowrap ${
              category === cat.id
                ? 'bg-[#facc15] text-[#0f172a]'
                : 'border border-slate-200 bg-[#f4f7fb] text-slate-700 hover:text-[#0f172a]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {voice.error && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2 text-xs text-red-800">
          {voice.error}
        </div>
      )}

      {/* Physicists Grid */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((p) => {
          const narrationText = `${p.name}. ${p.summary} أبرز ما فعله: ${p.contributions.join(' ')} القانون أو الوحدة المرتبطة به: ${p.unitOrLaw}.`;
          const isSpeaking = voice.speakingId === p.id;
          const isLoading = voice.loadingId === p.id;
          return (
            <article
              key={p.id}
              className="lab-card flex flex-col justify-between rounded-2xl p-4 hover:-translate-y-0.5"
            >
              <div className="space-y-3">
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl font-mono-num text-sm font-extrabold text-[#0f172a]"
                    style={{ backgroundColor: p.accentColor }}
                  >
                    {p.englishName
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join('')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1">
                      <h2 className="text-base font-extrabold text-[#0f172a]">{p.name}</h2>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(p.id)}
                        className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-amber-50 hover:text-amber-500"
                        aria-label={favorites.includes(p.id) ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                      >
                        <Star
                          className={`h-4 w-4 ${
                            favorites.includes(p.id) ? 'fill-amber-400 text-amber-500' : ''
                          }`}
                        />
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {p.englishName} · {p.era}
                    </p>
                    <p className="text-[11px] text-amber-700">{p.nationality}</p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#f4f7fb] px-3 py-2 text-xs font-bold text-amber-700">
                  {p.unitOrLaw}
                </div>

                <p className="text-xs leading-relaxed text-slate-800">{p.summary}</p>

                <ul className="list-disc space-y-1 pr-4 text-xs leading-relaxed text-slate-700">
                  {p.contributions.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-200 pt-3">
                <div className="flex gap-1.5 text-[10px] font-bold">
                  {p.grades.includes('grade3') && (
                    <span className="rounded-md bg-blue-50 px-2 py-0.5 text-amber-700">الثالث المتوسط</span>
                  )}
                  {p.grades.includes('grade6') && (
                    <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-700">السادس العلمي</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {isSpeaking ? (
                    <button
                      onClick={voice.stop}
                      className="flex items-center gap-1 rounded-lg bg-red-500/20 px-2.5 py-1 text-[11px] font-bold text-red-800"
                    >
                      <Square className="h-3 w-3" />
                      إيقاف
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => void voice.speakAi(p.id, narrationText)}
                        disabled={isLoading}
                        className="flex items-center gap-1 rounded-lg bg-blue-100/80 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-yellow-400/30"
                        title="شرح صوتي بالذكاء الاصطناعي"
                      >
                        {isLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Volume2 className="h-3 w-3" />}
                        صوت
                      </button>
                      <button
                        onClick={() => voice.speakBrowser(p.id, narrationText)}
                        className="rounded-lg bg-[#eff4fb] px-2 py-1 text-[10px] font-bold text-slate-700 hover:text-[#0f172a]"
                        title="قراءة سريعة دون إنترنت"
                      >
                        سريع
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
