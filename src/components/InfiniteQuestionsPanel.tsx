import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  HelpCircle,
  Infinity as InfinityIcon,
  Loader2,
  Plus,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { CurriculumGrade } from '../services/storage';
import { canCallBackendApi, resolveApiUrl } from '../services/api';
import { GRADE6_CHAPTERS } from '../data/grade6Curriculum';
import { QUIZ_CHAPTER_NAMES } from '../data/quizzesAndProblems';
import {
  InfiniteGeneratedQuestion,
  InfiniteQuestionTypeFilter,
  generateInfiniteProblem,
} from '../data/infiniteProblemGenerator';

interface InfiniteQuestionsPanelProps {
  grade: CurriculumGrade;
  onAskTutor: (prompt: string, title: string, details: string) => void;
  onSolvedOne?: () => void;
}

const TYPE_FILTER_PILLS: { id: InfiniteQuestionTypeFilter; label: string }[] = [
  { id: 'all', label: 'الكل' },
  { id: 'problem', label: 'مسائل' },
  { id: 'mcq', label: 'اختيار من متعدد' },
  { id: 'tf', label: 'صح وخطأ' },
  { id: 'fill', label: 'فراغات' },
  { id: 'explain', label: 'تعاليل' },
];

const TYPE_BADGE_LABELS: Record<string, string> = {
  problem: 'مسألة حسابية',
  mcq: 'اختيار من متعدد',
  tf: 'صح وخطأ',
  fill: 'فراغات',
  explain: 'تعليل',
  definition: 'تعريف',
};

function normVal(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/\s+/g, ' ');
}

export const InfiniteQuestionsPanel: React.FC<InfiniteQuestionsPanelProps> = ({
  grade,
  onAskTutor,
  onSolvedOne,
}) => {
  const [chapterChoice, setChapterChoice] = useState<number | 'all'>('all');
  const [questionType, setQuestionType] = useState<InfiniteQuestionTypeFilter>('all');
  const recentSigsRef = useRef<string[]>([]);

  const pickNextQuestion = (
    targetGrade: CurriculumGrade,
    nextCh: number | 'all',
    nextType: InfiniteQuestionTypeFilter
  ): InfiniteGeneratedQuestion => {
    const q = generateInfiniteProblem(targetGrade, nextCh, {
      questionType: nextType,
      avoidSignatures: recentSigsRef.current,
    });
    if (q.signature) {
      recentSigsRef.current = [...recentSigsRef.current.slice(-44), q.signature];
    }
    return q;
  };

  const [current, setCurrent] = useState<InfiniteGeneratedQuestion>(() =>
    pickNextQuestion(grade, 'all', 'all')
  );
  const [questionNumber, setQuestionNumber] = useState<number>(1);
  const [userAnswer, setUserAnswer] = useState('');
  const [checked, setChecked] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [loadingAi, setLoadingAi] = useState(false);
  const [stats, setStats] = useState({ total: 0, correct: 0 });

  useEffect(() => {
    recentSigsRef.current = [];
    setChapterChoice('all');
    setQuestionType('all');
    setCurrent(pickNextQuestion(grade, 'all', 'all'));
    setQuestionNumber(1);
    setUserAnswer('');
    setChecked(false);
    setShowHint(false);
  }, [grade]);

  const chapters =
    grade === 'grade6'
      ? GRADE6_CHAPTERS.map((c) => ({ id: c.id, label: `فصل ${c.id}: ${c.shortTitle}` }))
      : Object.entries(QUIZ_CHAPTER_NAMES).map(([id, label]) => ({
          id: Number(id),
          label,
        }));

  const isCorrect = (() => {
    const n = normVal(userAnswer);
    if (!n) return false;
    if (normVal(current.correctAnswer) === n) return true;
    return (current.acceptedAliases || []).some((a) => normVal(a) === n);
  })();

  const loadNextQuestion = (
    nextCh: number | 'all' = chapterChoice,
    nextType: InfiniteQuestionTypeFilter = questionType
  ) => {
    setCurrent(pickNextQuestion(grade, nextCh, nextType));
    setQuestionNumber((n) => n + 1);
    setUserAnswer('');
    setChecked(false);
    setShowHint(false);
  };

  const loadAiQuestion = async () => {
    setLoadingAi(true);
    const chosenCh =
      chapterChoice === 'all' ? Math.floor(Math.random() * 9) + 1 : chapterChoice;
    const chosenName =
      chapters.find((c) => c.id === chosenCh)?.label ||
      (grade === 'grade6' ? 'فيزياء السادس العلمي' : 'فيزياء الثالث المتوسط');
    const requestedAiType =
      questionType === 'all' || questionType === 'problem' ? 'mcq' : questionType;

    if (!canCallBackendApi()) {
      loadNextQuestion(chapterChoice, questionType);
      setLoadingAi(false);
      return;
    }

    try {
      const res = await fetch(resolveApiUrl('/api/quiz/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grade,
          chapterId: chosenCh,
          chapterName: chosenName,
          questionType: requestedAiType,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        question?: InfiniteGeneratedQuestion;
      };
      if (res.ok && data.question) {
        setCurrent(data.question);
        setQuestionNumber((n) => n + 1);
        setUserAnswer('');
        setChecked(false);
        setShowHint(false);
      } else {
        // Silent instant fallback to endless local generator so questions never run out
        loadNextQuestion(chapterChoice, questionType);
      }
    } catch {
      loadNextQuestion(chapterChoice, questionType);
    } finally {
      setLoadingAi(false);
    }
  };

  const handleCheck = () => {
    if (checked || current.type === 'explain') return;
    setChecked(true);
    const ok = isCorrect;
    setStats((s) => ({ total: s.total + 1, correct: s.correct + (ok ? 1 : 0) }));
    if (ok) onSolvedOne?.();
  };

  return (
    <div className="space-y-4">
      {/* Control Banner */}
      <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/30 bg-[#f4f7fb] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <InfinityIcon className="h-6 w-6 text-amber-700" />
            <div>
              <h2 className="text-base font-extrabold text-[#0f172a]">وضع الأسئلة اللانهائي</h2>
              <p className="text-[11px] text-slate-500">
                بنك أسئلة متجدد لا ينفد لجميع الفصول (1–9) — مسائل حسابية، اختيارات، صح وخطأ، فراغات وتعاليل
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="rounded-xl border border-amber-500/25 bg-[#f4f7fb] px-3 py-1.5 text-xs font-bold text-amber-700 font-mono-num">
              السؤال #{questionNumber}
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#f4f7fb] px-3 py-1.5 text-xs font-bold text-amber-700">
              الإتقان: {stats.correct} / {stats.total}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={String(chapterChoice)}
            onChange={(e) => {
              const v = e.target.value === 'all' ? 'all' : Number(e.target.value);
              setChapterChoice(v);
              loadNextQuestion(v, questionType);
            }}
            className="rounded-xl border border-slate-200 bg-[#f4f7fb] px-3 py-2 text-xs font-bold text-[#0f172a]"
          >
            <option value="all">
              جميع الفصول ({grade === 'grade6' ? 'السادس العلمي' : 'الثالث المتوسط'})
            </option>
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => loadNextQuestion()}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-400 shadow-lg shadow-emerald-500/20"
          >
            <Plus className="h-4 w-4" />
            سؤال جديد
          </button>

          <button
            type="button"
            onClick={() => void loadAiQuestion()}
            disabled={loadingAi}
            className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-500/25 disabled:opacity-50"
          >
            {loadingAi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            سؤال إثرائي ذكي
          </button>
        </div>

        {/* Question Type Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] font-bold text-slate-500 ml-1">نوع السؤال:</span>
          {TYPE_FILTER_PILLS.map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => {
                setQuestionType(pill.id);
                loadNextQuestion(chapterChoice, pill.id);
              }}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition whitespace-nowrap ${
                questionType === pill.id
                  ? 'border border-amber-400/60 bg-blue-100 text-amber-900'
                  : 'bg-[#f4f7fb] text-slate-500 hover:text-[#0f172a]'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active Infinite Question Card */}
      <article className="rounded-2xl border border-slate-200 bg-[#f4f7fb] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-blue-50 px-2.5 py-1 font-bold text-amber-700">
              الفصل {current.chapterId}
            </span>
            <span className="rounded-md border border-slate-200 bg-[#f4f7fb] px-2.5 py-1 font-bold text-slate-800">
              {TYPE_BADGE_LABELS[current.type] || current.type}
            </span>
            {current.isAiGenerated ? (
              <span className="rounded-md bg-amber-500/20 px-2.5 py-1 font-bold text-amber-700">
                إثرائي ذكي
              </span>
            ) : (
              <span className="rounded-md bg-emerald-500/15 px-2.5 py-1 font-bold text-emerald-700">
                متجدد لا نهائي
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              onAskTutor(
                `أريد تلميحاً فقط (بدون الإجابة النهائية) لحل هذا السؤال:\n${current.prompt}`,
                `سؤال — الفصل ${current.chapterId}`,
                current.prompt
              )
            }
            className="flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/15 px-3 py-1.5 font-bold text-amber-900 hover:bg-amber-500/25"
          >
            <Bot className="h-3.5 w-3.5" />
            اسأل المساعد (تلميح بدون حل)
          </button>
        </div>

        <p className="text-base font-bold leading-relaxed text-[#0f172a]">{current.prompt}</p>

        {/* Answer Input */}
        {(current.type === 'mcq' || current.type === 'tf') && current.options && current.options.length > 0 ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {current.options.map((opt) => {
              const selected = userAnswer === opt;
              const isRightOpt = checked && normVal(opt) === normVal(current.correctAnswer);
              const isWrongSel = checked && selected && !isRightOpt;
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => !checked && setUserAnswer(opt)}
                  className={`rounded-xl border px-4 py-3 text-right text-sm font-bold transition ${
                    isRightOpt
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-800'
                      : isWrongSel
                        ? 'border-red-400 bg-red-500/20 text-red-800'
                        : selected
                          ? 'border-amber-400 bg-blue-100/80 text-[#0f172a]'
                          : 'border-slate-200 bg-[#f4f7fb] text-slate-800 hover:border-amber-400/50'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        ) : current.type === 'explain' ? (
          <textarea
            value={userAnswer}
            onChange={(e) => setUserAnswer(e.target.value)}
            rows={3}
            placeholder="اكتب تعليلك هنا ثم قارن بالإجابة النموذجية..."
            className="w-full rounded-xl border border-slate-200 bg-[#f4f7fb] p-3 text-sm text-[#0f172a] placeholder-slate-400 focus:border-amber-400 focus:outline-none"
          />
        ) : (
          <input
            type="text"
            value={userAnswer}
            onChange={(e) => setUserAnswer(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !checked && userAnswer.trim()) {
                handleCheck();
              }
            }}
            placeholder="اكتب إجابتك هنا (مثال: 12 أو 24.5)..."
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-[#f4f7fb] px-4 py-2.5 text-sm text-[#0f172a] placeholder-slate-400 focus:border-amber-400 focus:outline-none"
          />
        )}

        {/* Hint */}
        {showHint && current.hint && (
          <div className="rounded-xl border border-slate-200 bg-blue-50/70 p-3 text-xs text-amber-900">
            <strong>تلميح:</strong> {current.hint}
          </div>
        )}

        {/* Result */}
        {checked && (
          <div
            className={`rounded-xl border p-3.5 text-sm ${
              current.type === 'explain'
                ? 'border-amber-500/25 bg-blue-50/70 text-slate-900'
                : isCorrect
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-800'
                  : 'border-red-500/40 bg-red-500/15 text-red-800'
            }`}
          >
            <div className="flex items-center gap-2 font-extrabold">
              {current.type === 'explain' ? (
                <span>الإجابة النموذجية:</span>
              ) : isCorrect ? (
                <>
                  <CheckCircle2 className="h-5 w-5" />
                  أحسنت! إجابة صحيحة
                </>
              ) : (
                <>
                  <XCircle className="h-5 w-5" />
                  الإجابة الصحيحة هي: {current.correctAnswer}
                </>
              )}
            </div>
            {current.type === 'explain' && <p className="mt-1.5 text-[#0f172a]">{current.correctAnswer}</p>}
            {current.explanation && <p className="mt-1.5 text-xs leading-relaxed opacity-95">{current.explanation}</p>}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {!checked ? (
            <button
              type="button"
              onClick={() => (current.type === 'explain' ? setChecked(true) : handleCheck())}
              disabled={current.type !== 'explain' && !userAnswer.trim()}
              className="rounded-xl bg-yellow-400 px-5 py-2.5 text-sm font-bold text-[#0f172a] hover:bg-amber-400 disabled:opacity-40"
            >
              {current.type === 'explain' ? 'إظهار الإجابة النموذجية' : 'تحقق من إجابتي'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => loadNextQuestion()}
              className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-400"
            >
              سؤال جديد ←
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#eff4fb] px-4 py-2.5 text-xs font-bold text-amber-900 hover:text-[#0f172a]"
          >
            <HelpCircle className="h-4 w-4" />
            {showHint ? 'إخفاء التلميح' : 'تلميح'}
          </button>
        </div>
      </article>
    </div>
  );
};
