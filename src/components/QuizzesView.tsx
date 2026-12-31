import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bot,
  CheckCircle2,
  Clock,
  HelpCircle,
  Infinity as InfinityIcon,
  RotateCcw,
  Shuffle,
  Star,
  XCircle,
} from 'lucide-react';
import {
  QuestionType,
  QuizQuestion,
  getQuizChapterNames,
  getQuizQuestions,
} from '../data/quizzesAndProblems';
import { CurriculumGrade, QuizAttempt } from '../services/storage';
import { InfiniteQuestionsPanel } from './InfiniteQuestionsPanel';
import { DeviceMode } from './VirtualLabView';

interface QuizzesViewProps {
  deviceMode: DeviceMode;
  grade: CurriculumGrade;
  recentAttempts: QuizAttempt[];
  onRecordAttempt: (attempt: QuizAttempt) => void;
  onAskTutor: (prompt: string, title: string, details: string) => void;
  onProblemSolved?: () => void;
}

const TYPE_LABELS: Record<'all' | QuestionType, string> = {
  all: 'الكل',
  mcq: 'اختيار من متعدد',
  tf: 'صح وخطأ',
  fill: 'فراغات',
  explain: 'تعاليل',
  definition: 'تعاريف',
  problem: 'مسائل',
};

function normalizeAnswer(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/[\u064B-\u0652]/g, '')
    .replace(/\s+/g, ' ');
}

function isObjectiveCorrect(q: QuizQuestion, userVal: string): boolean {
  const norm = normalizeAnswer(userVal);
  if (!norm) return false;
  if (q.type === 'mcq' || q.type === 'tf') return norm === q.correctAnswer;
  if (q.type === 'fill') {
    if (norm === normalizeAnswer(q.correctAnswer)) return true;
    return (q.acceptedAliases || []).some((a) => normalizeAnswer(a) === norm);
  }
  return false;
}

function getGradeLabel(pct: number): { label: string; color: string } {
  if (pct >= 90) return { label: 'ممتاز — إتقان عالٍ', color: 'text-emerald-700' };
  if (pct >= 80) return { label: 'جيد جداً', color: 'text-amber-700' };
  if (pct >= 65) return { label: 'جيد — يحتاج مراجعة بسيطة', color: 'text-amber-700' };
  return { label: 'تحتاج مراجعة إضافية للدرس', color: 'text-red-700' };
}

export const QuizzesView: React.FC<QuizzesViewProps> = ({
  deviceMode,
  grade,
  recentAttempts,
  onRecordAttempt,
  onAskTutor,
  onProblemSolved,
}) => {
  const [chapterFilter, setChapterFilter] = useState<number | 'ministerial'>(1);
  const [typeFilter, setTypeFilter] = useState<'all' | QuestionType>('all');
  const [studyMode, setStudyMode] = useState<'practice' | 'exam' | 'infinite'>(() =>
    grade === 'grade6' ? 'infinite' : 'practice'
  );
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [checkedPracticeIds, setCheckedPracticeIds] = useState<string[]>([]);
  const [revealedOpen, setRevealedOpen] = useState<string[]>([]);
  const [shownHints, setShownHints] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [onlyMistakes, setOnlyMistakes] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const isSmart = deviceMode === 'smartboard';
  const gradeQuestions = useMemo(() => getQuizQuestions(grade), [grade]);
  const gradeChapterNames = useMemo(() => getQuizChapterNames(grade), [grade]);

  useEffect(() => {
    setChapterFilter(1);
    setTypeFilter('all');
    setAnswers({});
    setCheckedPracticeIds([]);
    setRevealedOpen([]);
    setShownHints([]);
    setSubmitted(false);
    setOnlyMistakes(false);
  }, [grade]);

  const baseQuestions = useMemo(() => {
    const byChapter =
      chapterFilter === 'ministerial'
        ? gradeQuestions.filter((q) => q.isMinisterial)
        : gradeQuestions.filter((q) => q.chapterId === chapterFilter);
    const byType = typeFilter === 'all' ? byChapter : byChapter.filter((q) => q.type === typeFilter);
    if (!shuffleSeed) return byType;
    const copy = [...byType];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = (i * 7 + shuffleSeed * 13) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [gradeQuestions, chapterFilter, typeFilter, shuffleSeed]);

  const objectiveQuestions = useMemo(
    () => baseQuestions.filter((q) => q.type === 'mcq' || q.type === 'tf' || q.type === 'fill'),
    [baseQuestions]
  );

  const answeredCount = useMemo(
    () => objectiveQuestions.filter((q) => normalizeAnswer(answers[q.id] || '').length > 0).length,
    [objectiveQuestions, answers]
  );

  const score = useMemo(
    () => objectiveQuestions.reduce((acc, q) => acc + (isObjectiveCorrect(q, answers[q.id] || '') ? 1 : 0), 0),
    [objectiveQuestions, answers]
  );

  const displayedQuestions = useMemo(() => {
    if (!submitted || !onlyMistakes) return baseQuestions;
    return baseQuestions.filter((q) => {
      if (q.type === 'explain' || q.type === 'definition' || q.type === 'problem') return false;
      return !isObjectiveCorrect(q, answers[q.id] || '');
    });
  }, [baseQuestions, submitted, onlyMistakes, answers]);

  const pct = objectiveQuestions.length > 0 ? Math.round((score / objectiveQuestions.length) * 100) : 0;
  const scoreGrade = getGradeLabel(pct);

  const resetQuiz = () => {
    setAnswers({});
    setCheckedPracticeIds([]);
    setRevealedOpen([]);
    setShownHints([]);
    setSubmitted(false);
    setOnlyMistakes(false);
  };

  const handleSubmitExam = () => {
    setSubmitted(true);
    setOnlyMistakes(false);
    if (objectiveQuestions.length > 0) {
      onRecordAttempt({
        id: `quiz-${Date.now()}`,
        chapterId: chapterFilter,
        score,
        total: objectiveQuestions.length,
        dateIso: new Date().toISOString(),
      });
    }
  };

  const progressPct = objectiveQuestions.length > 0 ? Math.round((answeredCount / objectiveQuestions.length) * 100) : 0;

  const attemptStats = useMemo(() => {
    const valid = recentAttempts.filter((a) => a.total > 0);
    if (valid.length === 0) return { count: 0, bestPct: 0, avgPct: 0 };
    const pcts = valid.map((a) => Math.round((a.score / a.total) * 100));
    return {
      count: valid.length,
      bestPct: Math.max(...pcts),
      avgPct: Math.round(pcts.reduce((s, n) => s + n, 0) / pcts.length),
    };
  }, [recentAttempts]);

  const startQuickMinisterial = () => {
    setStudyMode('practice');
    setChapterFilter('ministerial');
    setTypeFilter('all');
    setShuffleSeed((s) => s + 1);
    resetQuiz();
  };

  return (
    <div className="flex flex-col gap-5 animate-lab-enter">
      {/* Studio Header */}
      <div className="lab-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <h1 className={`${isSmart ? 'text-2xl' : 'text-xl'} flex items-center gap-2 font-extrabold text-[#0f172a]`}>
            <Award className="h-6 w-6 text-amber-700" />
            بنك الاختبارات والتحدي الوزاري ({gradeQuestions.length} سؤال)
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            منظّم بدقة لكل فصل على حدة — اختيار من متعدد، صح وخطأ، فراغات، تعاليل، تعاريف ومسائل
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Practice vs Exam toggle */}
          <div className="flex items-center rounded-xl border border-slate-200 bg-[#f4f7fb] p-1">
            <button
              onClick={() => {
                setStudyMode('practice');
                resetQuiz();
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                studyMode === 'practice' ? 'bg-[#facc15] text-[#0f172a]' : 'text-slate-700 hover:text-[#0f172a]'
              }`}
            >
              تدريب فوري
            </button>
            <button
              onClick={() => {
                setStudyMode('exam');
                resetQuiz();
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                studyMode === 'exam' ? 'bg-[#2563eb] text-white' : 'text-slate-700 hover:text-[#0f172a]'
              }`}
            >
              اختبار نهائي
            </button>
            <button
              onClick={() => {
                setStudyMode('infinite');
                resetQuiz();
              }}
              className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                studyMode === 'infinite' ? 'bg-emerald-500 text-white' : 'text-emerald-700 hover:text-[#0f172a]'
              }`}
            >
              <InfinityIcon className="h-3.5 w-3.5" />
              لا نهائي
            </button>
          </div>

          <button
            onClick={() => {
              setShuffleSeed((s) => s + 1);
              resetQuiz();
            }}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#f4f7fb] px-3 py-2 text-xs font-bold text-amber-900 hover:text-[#0f172a]"
            title="إعادة ترتيب الأسئلة"
          >
            <Shuffle className="h-3.5 w-3.5" />
            ترتيب عشوائي
          </button>

          <button
            onClick={resetQuiz}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#f4f7fb] px-3 py-2 text-xs font-bold text-slate-800 hover:text-[#0f172a]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            إعادة
          </button>

          <button
            type="button"
            onClick={startQuickMinisterial}
            className="flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#1d4ed8] whitespace-nowrap"
          >
            <Star className="h-3.5 w-3.5 text-[#fde68a]" />
            اختبار وزاري سريع
          </button>
        </div>
      </div>

      {/* Live Mastery Stats Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="lab-panel rounded-xl px-3 py-2 text-center">
          <p className="text-[10px] font-semibold text-slate-500">المحاولات</p>
          <p className="font-mono-num text-sm font-extrabold text-[#0f172a]">{attemptStats.count}</p>
        </div>
        <div className="lab-panel rounded-xl px-3 py-2 text-center">
          <p className="text-[10px] font-semibold text-slate-500">أعلى نتيجة</p>
          <p className="font-mono-num text-sm font-extrabold text-emerald-700">{attemptStats.bestPct}%</p>
        </div>
        <div className="lab-panel rounded-xl px-3 py-2 text-center">
          <p className="text-[10px] font-semibold text-slate-500">متوسط الإتقان</p>
          <p className="font-mono-num text-sm font-extrabold text-[#2563eb]">{attemptStats.avgPct}%</p>
        </div>
      </div>

      {studyMode === 'infinite' ? (
        <InfiniteQuestionsPanel
          grade={grade}
          onAskTutor={onAskTutor}
          onSolvedOne={onProblemSolved}
        />
      ) : (
        <>
      {/* Strict Per-Chapter Selector */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((ch) => {
          const count = gradeQuestions.filter((q) => q.chapterId === ch).length;
          return (
            <button
              key={ch}
              onClick={() => {
                setChapterFilter(ch);
                resetQuiz();
              }}
              className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap transition ${
                chapterFilter === ch
                  ? 'bg-[#facc15] text-[#0f172a]'
                  : 'bg-[#f4f7fb] text-slate-700 hover:text-[#0f172a]'
              }`}
            >
              فصل {ch} ({count})
            </button>
          );
        })}
        <button
          onClick={() => {
            setChapterFilter('ministerial');
            resetQuiz();
          }}
          className={`flex shrink-0 items-center gap-1 rounded-xl border px-3.5 py-2 text-xs font-bold whitespace-nowrap transition ${
            chapterFilter === 'ministerial'
              ? 'border-amber-400 bg-[#2563eb] text-white'
              : 'border-amber-500/30 bg-[#f4f7fb] text-amber-700 hover:text-amber-900'
          }`}
        >
          <Star className="h-3.5 w-3.5" />
          التحدي الوزاري ({gradeQuestions.filter((q) => q.isMinisterial).length})
        </button>
      </div>

      {/* Question Type Filter + Active Chapter Heading */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="text-sm font-extrabold text-amber-700">
          {chapterFilter === 'ministerial'
            ? 'أسئلة التحدي الوزاري المختارة من الفصول (1–9)'
            : gradeChapterNames[chapterFilter]}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(TYPE_LABELS) as ('all' | QuestionType)[]).map((t) => (
            <button
              key={t}
              onClick={() => {
                setTypeFilter(t);
                resetQuiz();
              }}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition whitespace-nowrap ${
                typeFilter === t
                  ? 'bg-blue-100 text-amber-900 border border-amber-400/50'
                  : 'bg-[#f4f7fb] text-slate-500 hover:text-[#0f172a]'
              }`}
            >
              {TYPE_LABELS[t]}
            </button>
          ))}
        </div>
      </div>

      {/* Live Progress Bar */}
      {objectiveQuestions.length > 0 && !submitted && (
        <div className="rounded-xl border border-slate-200 bg-[#f4f7fb] px-4 py-2.5">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-slate-700">
              {studyMode === 'practice' ? 'تقدّم التدريب' : 'تقدّم الإجابة في الاختبار'}
            </span>
            <span className="font-mono-num font-bold text-amber-700">
              {answeredCount} / {objectiveQuestions.length} ({progressPct}%)
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-[#f4f7fb]">
            <div className="h-full bg-yellow-400 transition-all duration-300" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      )}

      {/* Exam Result Summary */}
      {submitted && objectiveQuestions.length > 0 && (
        <div className="rounded-2xl border border-emerald-500/40 bg-[#f4f7fb] p-5 text-center space-y-2">
          <p className="text-xs font-bold text-slate-500">نتيجة الاختبار النهائي</p>
          <p className="font-mono-num text-4xl font-extrabold text-[#0f172a]">
            {score} / {objectiveQuestions.length}
            <span className="mr-2 text-lg text-amber-700">({pct}%)</span>
          </p>
          <p className={`text-sm font-bold ${scoreGrade.color}`}>{scoreGrade.label}</p>
          {score < objectiveQuestions.length && (
            <div className="pt-2">
              <button
                onClick={() => setOnlyMistakes((v) => !v)}
                className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
                  onlyMistakes
                    ? 'border-red-400 bg-red-500 text-white'
                    : 'border-red-400/40 bg-red-500/15 text-red-800'
                }`}
              >
                {onlyMistakes ? 'إظهار جميع الأسئلة' : `مراجعة الأخطاء فقط (${objectiveQuestions.length - score})`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Questions List */}
      <div className="space-y-4">
        {displayedQuestions.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-[#f4f7fb] p-8 text-center text-sm text-slate-500">
            لا توجد أسئلة مطابقة لهذا الفلتر داخل هذا الفصل.
          </div>
        ) : (
          displayedQuestions.map((q, idx) => {
            const isOpenType = q.type === 'explain' || q.type === 'definition' || q.type === 'problem';
            const userVal = answers[q.id] || '';
            const isPracticeRevealed = studyMode === 'practice' && checkedPracticeIds.includes(q.id);
            const showFeedback = !isOpenType && (submitted || isPracticeRevealed);
            const correct = isObjectiveCorrect(q, userVal);
            const showOpen = revealedOpen.includes(q.id);
            const showHint = shownHints.includes(q.id);

            return (
              <article
                key={q.id}
                className={`space-y-3 rounded-2xl border bg-[#f4f7fb] p-4 transition ${
                  showFeedback
                    ? correct
                      ? 'border-emerald-500/45'
                      : 'border-red-500/45'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-blue-50 px-2.5 py-0.5 font-bold text-amber-700">
                      س {idx + 1} · {TYPE_LABELS[q.type]}
                    </span>
                    {chapterFilter === 'ministerial' && (
                      <span className="rounded-lg bg-[#f4f7fb] px-2 py-0.5 text-slate-700">فصل {q.chapterId}</span>
                    )}
                    {q.isMinisterial && (
                      <span className="flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-0.5 font-bold text-amber-700">
                        <Star className="h-3 w-3 fill-amber-400" />
                        وزاري
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        onAskTutor(
                          `ساعدني بفهم هذا السؤال دون إعطائي الجواب النهائي مباشرة: ${q.prompt}`,
                          `سؤال (${TYPE_LABELS[q.type]}) — الفصل ${q.chapterId}`,
                          q.prompt
                        )
                      }
                      className="flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-900 hover:bg-amber-500/25"
                    >
                      <Bot className="h-3 w-3" />
                      اسأل المساعد
                    </button>
                    {q.hint && !showFeedback && (
                      <button
                        onClick={() =>
                          setShownHints((p) => (p.includes(q.id) ? p.filter((x) => x !== q.id) : [...p, q.id]))
                        }
                        className="flex items-center gap-1 rounded-lg bg-[#f4f7fb] px-2 py-0.5 text-[11px] font-bold text-amber-700 hover:bg-[#eff4fb]"
                      >
                        <HelpCircle className="h-3 w-3" />
                        تلميح
                      </button>
                    )}
                    <span className="text-slate-500">ص {q.pageBook}</span>
                  </div>
                </div>

                <p className={`${isSmart ? 'text-base' : 'text-sm'} font-bold leading-relaxed text-[#0f172a]`}>
                  {q.prompt}
                </p>

                {showHint && q.hint && (
                  <p className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-900">
                    تلميح: {q.hint}
                  </p>
                )}

                {(q.type === 'mcq' || q.type === 'tf') && q.options && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const key = String(optIdx);
                      const picked = userVal === key;
                      const rightOpt = showFeedback && key === q.correctAnswer;
                      return (
                        <button
                          key={optIdx}
                          disabled={submitted || isPracticeRevealed}
                          onClick={() => {
                            setAnswers((p) => ({ ...p, [q.id]: key }));
                            if (studyMode === 'practice') {
                              setCheckedPracticeIds((p) => (p.includes(q.id) ? p : [...p, q.id]));
                            }
                          }}
                          className={`rounded-xl border px-3.5 py-2.5 text-right text-sm font-semibold transition ${
                            rightOpt
                              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-800'
                              : showFeedback && picked && !rightOpt
                                ? 'border-red-400 bg-red-500/20 text-red-800'
                                : picked
                                  ? 'border-amber-400 bg-blue-100/80 text-[#0f172a]'
                                  : 'border-slate-200 bg-[#f4f7fb] text-slate-800 hover:border-amber-400/50'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                {q.type === 'fill' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      disabled={submitted || isPracticeRevealed}
                      value={userVal}
                      onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                      placeholder="اكتب الإجابة هنا..."
                      className="w-full max-w-xs rounded-xl border border-slate-200 bg-[#f4f7fb] px-3 py-2 text-sm text-[#0f172a] outline-none focus:border-amber-400"
                    />
                    {studyMode === 'practice' && !isPracticeRevealed && (
                      <button
                        onClick={() => setCheckedPracticeIds((p) => (p.includes(q.id) ? p : [...p, q.id]))}
                        className="rounded-xl bg-yellow-400 px-4 py-2 text-xs font-bold text-[#0f172a] hover:bg-amber-400"
                      >
                        تحقق
                      </button>
                    )}
                  </div>
                )}

                {isOpenType && (
                  <div>
                    <button
                      onClick={() =>
                        setRevealedOpen((p) => (p.includes(q.id) ? p.filter((x) => x !== q.id) : [...p, q.id]))
                      }
                      className="rounded-xl border border-amber-500/25 bg-blue-50 px-4 py-2 text-xs font-bold text-amber-700 hover:bg-blue-100"
                    >
                      {showOpen ? 'إخفاء الجواب النموذجي' : 'إظهار الجواب النموذجي'}
                    </button>
                    {showOpen && (
                      <div className="mt-2.5 rounded-xl border border-emerald-500/25 bg-[#f4f7fb] p-3.5 text-sm text-emerald-800">
                        <p className="font-bold leading-relaxed">{q.correctAnswer}</p>
                        <p className="mt-1.5 text-xs text-slate-700">{q.explanation}</p>
                      </div>
                    )}
                  </div>
                )}

                {showFeedback && (
                  <div
                    className={`flex items-start gap-2 rounded-xl p-3 text-xs ${
                      correct ? 'bg-emerald-500/10 text-emerald-800' : 'bg-red-500/10 text-red-800'
                    }`}
                  >
                    {correct ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <div>
                      <p className="font-bold">{correct ? 'إجابة صحيحة!' : `إجابة غير صحيحة — الجواب الصحيح: ${q.type === 'fill' ? q.correctAnswer : q.options?.[Number(q.correctAnswer)]}`}</p>
                      <p className="mt-1 text-slate-800">{q.explanation}</p>
                    </div>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      {!submitted && studyMode === 'exam' && objectiveQuestions.length > 0 && (
        <button
          onClick={handleSubmitExam}
          className="w-full rounded-2xl bg-yellow-400 py-3.5 text-base font-extrabold text-[#0f172a] hover:bg-amber-400 transition"
        >
          تسليم الاختبار وعرض النتيجة ({objectiveQuestions.length} أسئلة موضوعية)
        </button>
      )}

      {/* Compact Recent Attempts inside Quizzes (no separate Achievements tab needed) */}
      {recentAttempts.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-[#f4f7fb] p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-700">
            <Clock className="h-4 w-4 text-amber-700" />
            آخر محاولات الاختبار المحفوظة
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {recentAttempts
              .slice(-6)
              .reverse()
              .map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between rounded-xl bg-[#f4f7fb] px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-slate-800">
                    {att.chapterId === 'ministerial' ? 'التحدي الوزاري' : `الفصل ${att.chapterId}`}
                  </span>
                  <span className="font-mono-num font-bold text-amber-700">
                    {att.score} / {att.total}
                  </span>
                </div>
              ))}
          </div>
        </section>
      )}
        </>
      )}
    </div>
  );
};
