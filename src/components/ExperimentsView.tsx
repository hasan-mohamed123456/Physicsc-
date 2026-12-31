import React, { useMemo, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  Loader2,
  Search,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { EXPERIMENTS_LIST, ExperimentCardData } from '../data/experiments';
import { GRADE6_ACTIVITIES, GRADE6_CHAPTERS } from '../data/grade6Curriculum';
import { CurriculumGrade } from '../services/storage';
import { useVoiceNarration } from '../hooks/useVoiceNarration';
import { DeviceMode } from './VirtualLabView';

interface ExperimentsViewProps {
  deviceMode: DeviceMode;
  grade: CurriculumGrade;
  completedIds: string[];
  selectedCard: ExperimentCardData | null;
  onSelectCard: (exp: ExperimentCardData | null) => void;
  onMarkComplete: (id: string) => void;
  onLaunchIn3D: (id: string) => void;
  onAskTutor: (prompt: string, title: string, details: string) => void;
}

const GRADE3_CHAPTER_LABELS: Record<number, string> = {
  1: 'الفصل 1: الكهربائية الساكنة',
  2: 'الفصل 2: المغناطيسية',
  3: 'الفصل 3: التيار الكهربائي',
  4: 'الفصل 4: البطارية و emf',
  5: 'الفصل 5: الطاقة والقدرة',
  6: 'الفصل 6: الكهربائية والمغناطيسية',
  7: 'الفصل 7: المحولة الكهربائية',
  8: 'الفصل 8: مصادر الطاقة',
  9: 'الفصل 9: فيزياء الجو والاتصالات',
};

export const ExperimentsView: React.FC<ExperimentsViewProps> = ({
  deviceMode,
  grade,
  completedIds,
  selectedCard,
  onSelectCard,
  onMarkComplete,
  onLaunchIn3D,
  onAskTutor,
}) => {
  const [filterMode, setFilterMode] = useState<'grouped' | number>('grouped');
  const [tryYourselfMode, setTryYourselfMode] = useState(true);
  const [revealedIds, setRevealedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'done' | 'todo'>('all');
  const voice = useVoiceNarration();

  const isSmart = deviceMode === 'smartboard';

  const sourceList = useMemo(
    () => (grade === 'grade6' ? GRADE6_ACTIVITIES : EXPERIMENTS_LIST),
    [grade]
  );

  const chapterIds = useMemo(
    () => [1, 2, 3, 4, 5, 6, 7, 8, 9],
    []
  );

  const chapterLabel = (ch: number) =>
    grade === 'grade6'
      ? GRADE6_CHAPTERS.find((c) => c.id === ch)?.title || `الفصل ${ch}`
      : GRADE3_CHAPTER_LABELS[ch] || `الفصل ${ch}`;

  const textbookExperiments = useMemo(
    () => sourceList.filter((e) => !e.isVisualReferenceExtra && e.chapterId >= 1),
    [sourceList]
  );

  const completedCount = useMemo(
    () => textbookExperiments.filter((e) => completedIds.includes(e.id)).length,
    [textbookExperiments, completedIds]
  );
  const completionPct =
    textbookExperiments.length > 0
      ? Math.round((completedCount / textbookExperiments.length) * 100)
      : 0;

  const groupedChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chapterIds
      .map((ch) => ({
        chapterId: ch,
        title: chapterLabel(ch),
        items: textbookExperiments.filter((e) => {
          if (e.chapterId !== ch) return false;
          const isDone = completedIds.includes(e.id);
          if (statusFilter === 'done' && !isDone) return false;
          if (statusFilter === 'todo' && isDone) return false;
          if (!q) return true;
          return (
            e.title.toLowerCase().includes(q) ||
            e.objective.toLowerCase().includes(q) ||
            e.tools.some((t) => t.toLowerCase().includes(q))
          );
        }),
      }))
      .filter((g) => g.items.length > 0 && (filterMode === 'grouped' || filterMode === g.chapterId));
  }, [chapterIds, textbookExperiments, filterMode, grade, searchQuery, statusFilter, completedIds]);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const resultsHidden = selectedCard ? tryYourselfMode && !revealedIds.includes(selectedCard.id) : false;

  const buildNarrationScript = (exp: ExperimentCardData) =>
    `${exp.title}. الهدف: ${exp.objective}. خطوات العمل: ${exp.steps.slice(0, 3).join(' ثم ')}. الاستنتاج: ${exp.conclusion}.`;

  const renderCard = (exp: ExperimentCardData) => {
    const done = completedIds.includes(exp.id);
    const isSpeaking = voice.speakingId === exp.id;
    const isLoading = voice.loadingId === exp.id;
    return (
      <article
        key={exp.id}
        className={`lab-card flex flex-col justify-between gap-4 rounded-2xl p-4 hover:-translate-y-0.5 ${
          exp.isVisualReferenceExtra
            ? '!border-amber-500/35 hover:!border-amber-400/60'
            : ''
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span
              className={`font-bold ${
                exp.isVisualReferenceExtra
                  ? 'text-amber-700'
                  : exp.isAlternativeInteractive
                    ? 'text-teal-300'
                    : 'text-amber-700'
              }`}
            >
              {exp.isVisualReferenceExtra
                ? 'مرجع بصري (خارج الملزمة)'
                : exp.isAlternativeInteractive
                  ? `نشاط تفاعلي · فصل ${exp.chapterId}`
                  : `نشاط منهجي · فصل ${exp.chapterId}`}
            </span>
            <span className="text-slate-500">
              {exp.pageBook ? `ص ${exp.pageBook}` : grade === 'grade6' ? 'السادس العلمي' : 'إثرائي'}
            </span>
          </div>
          <h3 className="mt-1.5 text-base font-extrabold text-[#0f172a]">{exp.title}</h3>
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-700">{exp.objective}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-amber-500/25 pt-2.5">
          <button
            type="button"
            onClick={() => onLaunchIn3D(exp.id)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-yellow-400 px-3 py-2.5 text-xs font-bold text-[#0f172a] hover:bg-amber-400 active:scale-[0.98] whitespace-nowrap"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            تشغيل 3D
          </button>
          <button
            type="button"
            onClick={() => onSelectCard(exp)}
            className="rounded-xl border-2 border-slate-200 bg-[#eff4fb] px-3.5 py-2.5 text-xs font-extrabold text-[#0f172a] hover:bg-[#facc15] active:scale-[0.98] whitespace-nowrap shadow-sm"
          >
            البطاقة
          </button>
          <button
            type="button"
            onClick={() =>
              isSpeaking ? voice.stop() : void voice.speakAi(exp.id, buildNarrationScript(exp))
            }
            disabled={isLoading}
            className={`rounded-xl border p-2.5 transition ${
              isSpeaking
                ? 'border-red-400/50 bg-red-500/20 text-red-800'
                : 'border-amber-500/25 bg-[#eff4fb] text-amber-700 hover:text-[#0f172a]'
            }`}
            title="شرح التجربة صوتياً"
          >
            {isLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : isSpeaking ? (
              <Square className="h-3.5 w-3.5" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
          {done && <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />}
        </div>
        {(isSpeaking || isLoading) && (
          <p className="text-[11px] font-semibold text-amber-700">
            {isLoading ? 'جارٍ تجهيز الشرح الصوتي...' : 'جارٍ تشغيل الشرح الصوتي... اضغط المربع للإيقاف'}
          </p>
        )}
      </article>
    );
  };

  return (
    <div className="flex flex-col gap-5 animate-lab-enter">
      <div className="lab-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <h1 className={`${isSmart ? 'text-2xl' : 'text-xl'} font-extrabold text-[#0f172a]`}>
            {grade === 'grade6'
              ? `أنشطة فيزياء السادس العلمي (${textbookExperiments.length} نشاطاً)`
              : `أنشطة فيزياء الثالث المتوسط (${textbookExperiments.length} نشاطاً)`}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {grade === 'grade6'
              ? 'جميع الأنشطة العملية للفصول التسعة — الطبعة 11 (2025): المتسعات، الحث، AC، الموجات، البصريات، الحديثة والنسبية، الحالة الصلبة، الأطياف والليزر، النووية'
              : 'جميع أنشطة الكتاب الرسمي (الطبعة الرابعة عشر 1447هـ / 2025م) مفصولة حسب الفصول (1–9)'}
          </p>
        </div>

        <button
          onClick={() => setTryYourselfMode((v) => !v)}
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
            tryYourselfMode
              ? 'border-amber-400/50 bg-amber-500/15 text-amber-700'
              : 'border-slate-200 bg-[#f4f7fb] text-slate-700'
          }`}
        >
          {tryYourselfMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {tryYourselfMode ? 'وضع جرّب بنفسك: إخفاء النتائج' : 'إظهار النتائج مباشرة'}
        </button>
      </div>

      {(voice.error || voice.notice) && (
        <div
          className={`rounded-xl border px-4 py-2 text-xs ${
            voice.error
              ? 'border-red-500/35 bg-red-500/10 text-red-800'
              : 'border-amber-500/25 bg-blue-50/70 text-amber-900'
          }`}
        >
          {voice.error || voice.notice}
        </div>
      )}

      {/* Live Completion Progress + Search & Status Filter */}
      <div className="lab-panel flex flex-col gap-3 rounded-2xl p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-[200px] flex-1 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-[#0f172a]">
              تقدّمك العملي: {completedCount} / {textbookExperiments.length}
            </span>
            <span className="font-mono-num text-[#2563eb]">{completionPct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
            <div
              className="h-full rounded-full bg-gradient-to-l from-[#2563eb] to-[#1d4ed8] transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[170px] flex-1 sm:w-52">
            <Search className="pointer-events-none absolute top-2 right-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم النشاط أو الأداة..."
              className="w-full rounded-xl border border-slate-200 bg-[#f4f7fb] py-1.5 pr-8 pl-6 text-xs text-[#0f172a] placeholder-slate-400 focus:border-[#2563eb] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute top-1.5 left-1.5 rounded p-0.5 text-slate-400 hover:text-[#0f172a]"
                aria-label="مسح البحث"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center rounded-xl border border-slate-200 bg-[#f4f7fb] p-0.5">
            {(
              [
                ['all', 'الكل'],
                ['done', 'المكتملة'],
                ['todo', 'المتبقية'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setStatusFilter(id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition whitespace-nowrap ${
                  statusFilter === id
                    ? 'bg-[#2563eb] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#0f172a]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Strict Separated Chapter Filter Strip */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setFilterMode('grouped')}
          className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
            filterMode === 'grouped' ? 'bg-[#facc15] text-[#0f172a]' : 'bg-[#f4f7fb] text-slate-700'
          }`}
        >
          كل الفصول ({chapterIds.length})
        </button>
        {chapterIds.map((ch) => (
          <button
            key={ch}
            onClick={() => setFilterMode(ch)}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap ${
              filterMode === ch ? 'bg-[#facc15] text-[#0f172a]' : 'bg-[#f4f7fb] text-slate-700'
            }`}
          >
            الفصل {ch}
          </button>
        ))}
      </div>

      {groupedChapters.length === 0 && (
        <div className="lab-panel rounded-2xl p-8 text-center text-xs font-semibold text-slate-500">
          لا توجد أنشطة مطابقة للبحث أو التصفية الحالية.
        </div>
      )}

      {groupedChapters.map((group) => (
        <section key={group.chapterId} className="space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-sm font-extrabold text-amber-700">{group.title}</h2>
            <span className="text-xs text-slate-500">
              {group.items.length} {group.items.length === 1 ? 'نشاط' : 'أنشطة'}
            </span>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{group.items.map(renderCard)}</div>
        </section>
      ))}

      {/* Experiment Detail Modal */}
      {selectedCard && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0f172a]/55 backdrop-blur-sm p-3 sm:p-4">
          <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-amber-500/30 bg-[#f4f7fb] p-4 sm:p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <p
                  className={`text-xs font-bold ${
                    selectedCard.isVisualReferenceExtra ? 'text-amber-700' : 'text-amber-700'
                  }`}
                >
                  {selectedCard.pageLabel}
                </p>
                <h2 className="mt-1 text-xl font-extrabold text-[#0f172a]">{selectedCard.title}</h2>
              </div>
              <button
                onClick={() => {
                  voice.stop();
                  onSelectCard(null);
                }}
                className="rounded-lg bg-[#eff4fb] p-2 text-slate-700 hover:text-[#0f172a]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Audio Narration + Ask AI Tutor bar */}
            <div className="mt-3 flex flex-wrap gap-2">
              {voice.speakingId === `modal-${selectedCard.id}` ? (
                <button
                  type="button"
                  onClick={voice.stop}
                  className="flex items-center gap-1.5 rounded-xl bg-red-500/20 px-3 py-1.5 text-xs font-bold text-red-800"
                >
                  <Square className="h-3.5 w-3.5" />
                  إيقاف الشرح الصوتي
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      void voice.speakAi(`modal-${selectedCard.id}`, buildNarrationScript(selectedCard))
                    }
                    disabled={voice.loadingId === `modal-${selectedCard.id}`}
                    className="flex items-center gap-1.5 rounded-xl bg-blue-100/80 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-yellow-400/30"
                  >
                    {voice.loadingId === `modal-${selectedCard.id}` ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                    شرح صوتي للتجربة
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      voice.speakBrowser(`modal-${selectedCard.id}`, buildNarrationScript(selectedCard))
                    }
                    className="rounded-xl bg-[#eff4fb] px-3 py-1.5 text-xs font-bold text-slate-700 hover:text-[#0f172a]"
                  >
                    قراءة سريعة (دون إنترنت)
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  onAskTutor(
                    `ساعدني بفهم نشاط «${selectedCard.title}» دون إعطائي الاستنتاج النهائي مباشرة.`,
                    selectedCard.title,
                    selectedCard.objective
                  );
                }}
                className="flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-500/25"
              >
                <Bot className="h-3.5 w-3.5" />
                اسأل المساعد الذكي
              </button>
            </div>
            {(voice.error || voice.notice) && (
              <div
                className={`mt-2 rounded-xl border px-3 py-1.5 text-xs ${
                  voice.error
                    ? 'border-red-500/35 bg-red-500/10 text-red-800'
                    : 'border-amber-500/25 bg-blue-50/70 text-amber-900'
                }`}
              >
                {voice.error || voice.notice}
              </div>
            )}

            <div className="mt-4 space-y-4 text-sm">
              <div>
                <h3 className="font-bold text-amber-700">الهدف من التجربة</h3>
                <p className="mt-1 text-slate-800">{selectedCard.objective}</p>
              </div>

              <div>
                <h3 className="font-bold text-amber-700">الأدوات والمواد</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedCard.tools.map((t, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-[#f4f7fb] px-2.5 py-1 text-xs text-slate-800"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-bold text-amber-700">خطوات العمل</h3>
                <ol className="mt-1.5 list-decimal space-y-1.5 pr-5 text-slate-800">
                  {selectedCard.steps.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>
              </div>

              {resultsHidden ? (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-center">
                  <Sparkles className="mx-auto h-6 w-6 text-amber-700" />
                  <p className="mt-2 text-sm font-bold text-amber-900">
                    جرّب التجربة في المختبر ثلاثي الأبعاد أولاً وتوقّع النتيجة!
                  </p>
                  <button
                    onClick={() => toggleReveal(selectedCard.id)}
                    className="mt-3 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-[#0f172a] hover:bg-amber-400"
                  >
                    إظهار الملاحظة والاستنتاج والتفسير
                  </button>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-emerald-500/25 bg-[#f4f7fb] p-4">
                  <div>
                    <h4 className="text-xs font-bold text-emerald-400">الملاحظة</h4>
                    <p className="mt-1 text-slate-800">{selectedCard.observation}</p>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-amber-700">الاستنتاج</h4>
                    <p className="mt-1 text-slate-800">{selectedCard.conclusion}</p>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-amber-700">التفسير العلمي</h4>
                    <p className="mt-1 text-slate-700">{selectedCard.explanation}</p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  onClick={() => {
                    onLaunchIn3D(selectedCard.id);
                    onSelectCard(null);
                  }}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-yellow-400 py-2.5 text-sm font-bold text-[#0f172a] hover:bg-amber-400"
                >
                  <FlaskConical className="h-4 w-4" />
                  نفّذها الآن في المختبر 3D
                </button>
                <button
                  onClick={() => onMarkComplete(selectedCard.id)}
                  className={`rounded-xl border px-4 py-2.5 text-sm font-bold ${
                    completedIds.includes(selectedCard.id)
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-700'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-700'
                  }`}
                >
                  {completedIds.includes(selectedCard.id) ? 'منجزة ✓' : 'تحديد كمنجزة'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
