import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  Atom,
  Award,
  Bot,
  Calculator,
  Download,
  Eye,
  FlaskConical,
  Loader2,
  Monitor,
  Moon,
  PenTool,
  Presentation,
  Settings,
  Smartphone,
  Sparkles,
  Sun,
  WifiOff,
} from 'lucide-react';
import { DeviceMode, VirtualLabView } from './components/VirtualLabView';
import { WhiteboardModal } from './components/WhiteboardModal';
import { SettingsModal } from './components/SettingsModal';
import type { TutorContextInfo } from './components/AITutorDrawer';
import { ExperimentCardData } from './data/experiments';

function lazyWithRetry<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await loader();
      } catch (err) {
        lastError = err;
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
      }
    }
    throw lastError;
  });
}

const ExperimentsView = lazyWithRetry(() =>
  import('./components/ExperimentsView').then((m) => ({ default: m.ExperimentsView }))
);
const LawsCalculatorView = lazyWithRetry(() =>
  import('./components/LawsCalculatorView').then((m) => ({ default: m.LawsCalculatorView }))
);
const DiagramsView = lazyWithRetry(() =>
  import('./components/DiagramsView').then((m) => ({ default: m.DiagramsView }))
);
const QuizzesView = lazyWithRetry(() =>
  import('./components/QuizzesView').then((m) => ({ default: m.QuizzesView }))
);
const PhysicistsView = lazyWithRetry(() =>
  import('./components/PhysicistsView').then((m) => ({ default: m.PhysicistsView }))
);
const AITutorDrawer = lazyWithRetry(() =>
  import('./components/AITutorDrawer').then((m) => ({ default: m.AITutorDrawer }))
);
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  CurriculumGrade,
  QuizAttempt,
  StudentProgress,
  loadProgress,
  saveProgress,
} from './services/storage';

type AppTab = 'lab' | 'experiments' | 'laws' | 'diagrams' | 'physicists' | 'quizzes';

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'lab', label: 'المختبر', icon: FlaskConical },
  { id: 'experiments', label: 'التجارب', icon: Sparkles },
  { id: 'laws', label: 'القوانين', icon: Calculator },
  { id: 'diagrams', label: 'الرسومات', icon: Eye },
  { id: 'physicists', label: 'العلماء', icon: Atom },
  { id: 'quizzes', label: 'الاختبارات', icon: Award },
];

function detectInitialDeviceMode(): DeviceMode {
  if (typeof window === 'undefined') return 'desktop';
  if (window.innerWidth < 768) return 'mobile';
  if (window.innerWidth >= 1600) return 'smartboard';
  return 'desktop';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('lab');
  const [deviceMode, setDeviceMode] = useState<DeviceMode>(detectInitialDeviceMode);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('physics-lab-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [activeExperimentId, setActiveExperimentId] = useState<string>('circuit_ohms_law');
  const [labLaunchSeq, setLabLaunchSeq] = useState(0);
  const [selectedExperimentCard, setSelectedExperimentCard] = useState<ExperimentCardData | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [whiteboardOpen, setWhiteboardOpen] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorPrefill, setTutorPrefill] = useState<string | null>(null);
  const [tutorContext, setTutorContext] = useState<TutorContextInfo>({
    title: 'المختبر الفيزيائي التفاعلي',
    details: 'فيزياء المنهج العراقي',
  });
  const [progress, setProgress] = useState<StudentProgress>({
    completedExperiments: [],
    viewedChapters: [1],
    quizAttempts: [],
    reports: [],
    solvedProblems: 0,
    streakDays: 1,
    lastActiveIso: new Date().toISOString(),
    studentName: 'طالب الثالث المتوسط',
    curriculumGrade: 'grade3',
  });
  const [loaded, setLoaded] = useState(false);

  const { canInstall, isOnline, installApp } = usePWAInstall();

  useEffect(() => {
    let active = true;
    loadProgress().then((data) => {
      if (active) {
        setProgress({
          ...data,
          curriculumGrade: data.curriculumGrade === 'grade6' ? 'grade6' : 'grade3',
        });
        setLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    void saveProgress(progress);
  }, [progress, loaded]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('physics-lab-theme', theme);
    } catch {
      // ignore storage quota/privacy restrictions
    }
  }, [theme]);

  const grade: CurriculumGrade = progress.curriculumGrade || 'grade3';

  const handleChangeGrade = (nextGrade: CurriculumGrade) => {
    setSelectedExperimentCard(null);
    setProgress((prev) => ({
      ...prev,
      curriculumGrade: nextGrade,
      studentName: nextGrade === 'grade6' ? 'طالب السادس العلمي' : 'طالب الثالث المتوسط',
    }));
  };

  const handleResetProgress = () => {
    setProgress((prev) => ({
      completedExperiments: [],
      viewedChapters: [1],
      quizAttempts: [],
      reports: [],
      solvedProblems: 0,
      streakDays: 1,
      lastActiveIso: new Date().toISOString(),
      studentName: prev.curriculumGrade === 'grade6' ? 'طالب السادس العلمي' : 'طالب الثالث المتوسط',
      curriculumGrade: prev.curriculumGrade,
    }));
  };

  const markExperimentComplete = (id: string) => {
    setProgress((prev) =>
      prev.completedExperiments.includes(id)
        ? prev
        : { ...prev, completedExperiments: [...prev.completedExperiments, id] }
    );
  };

  const handleRecordQuizAttempt = (attempt: QuizAttempt) => {
    setProgress((prev) => ({
      ...prev,
      quizAttempts: [...prev.quizAttempts, attempt],
    }));
  };

  const handleProblemSolved = () => {
    setProgress((prev) => ({
      ...prev,
      solvedProblems: prev.solvedProblems + 1,
    }));
  };

  const handleLaunchLab = (experimentId: string) => {
    setActiveExperimentId(experimentId);
    setLabLaunchSeq((s) => s + 1);
    setActiveTab('lab');
  };

  const handleOpenExperimentCard = (exp: ExperimentCardData) => {
    setSelectedExperimentCard(exp);
    setActiveTab('experiments');
  };

  const handleAskTutor = useCallback((prompt: string, title: string, details: string) => {
    setTutorContext({ title, details });
    setTutorPrefill(prompt);
    setTutorOpen(true);
  }, []);

  const handleLabContextChange = useCallback((title: string, details: string) => {
    setTutorContext({ title, details });
  }, []);

  const isMobile = deviceMode === 'mobile';
  const isSmart = deviceMode === 'smartboard';

  return (
    <div dir="rtl" className="flex min-h-screen w-full max-w-full flex-col overflow-x-clip text-[#0f172a]">
      {/* Crisp Royal Blue to Sun-Gold Top Accent Ribbon */}
      <div className="fixed inset-x-0 top-0 z-50 h-[3px] bg-gradient-to-l from-[#1d4ed8] via-[#2563eb] to-[#f59e0b] no-print" />

      {/* Clean Frosted Scientific Studio Header */}
      <header className="sticky top-[3px] z-40 border-b border-slate-900/8 bg-white/88 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_6px_22px_-16px_rgba(15,23,42,0.16)] no-print">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 py-2 md:px-6 md:py-2.5">
          <button
            type="button"
            onClick={() => setActiveTab('lab')}
            className="group flex shrink-0 items-center gap-2 text-right whitespace-nowrap"
          >
            <div className="relative rounded-xl bg-gradient-to-br from-[#0f172a] to-[#1e3a8a] p-0.5 shadow-[0_3px_10px_-3px_rgba(37,99,235,0.45)] ring-1 ring-blue-500/25 transition group-hover:-translate-y-0.5">
              <img src="/icon-192.png" alt="PHYSICS LAB" className="h-7 w-7 sm:h-8 sm:w-8 rounded-[10px]" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono-num text-sm sm:text-[15px] font-bold tracking-tight text-[#0f172a]">
                PHYSICS LAB
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">·</span>
              <span className="hidden sm:inline text-[11px] font-semibold text-slate-500">
                {grade === 'grade6' ? 'السادس العلمي' : 'الثالث المتوسط'}
              </span>
            </div>
          </button>

          {!isMobile && (
            <nav
              className="hidden items-center gap-0.5 rounded-2xl border border-slate-900/6 bg-[#eff4fb] p-1 md:flex"
              aria-label="التنقل الرئيسي"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setActiveTab(item.id)}
                    className={`relative flex shrink-0 items-center gap-1.5 rounded-xl font-bold transition whitespace-nowrap ${
                      isSmart ? 'px-4 py-2 text-sm' : 'px-3.5 py-1.5 text-xs'
                    } ${
                      active
                        ? 'bg-[#2563eb] text-white shadow-[0_4px_12px_-4px_rgba(37,99,235,0.55)]'
                        : 'text-slate-600 hover:bg-white hover:text-[#0f172a]'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${active ? 'text-[#fde68a]' : 'text-slate-400'}`} />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}

          <div className="flex shrink-0 items-center gap-1.5">
            {canInstall && (
              <button
                type="button"
                onClick={() => void installApp()}
                className="flex items-center gap-1 rounded-xl bg-[#2563eb] px-3 py-1.5 text-[11px] font-bold text-white shadow-sm hover:bg-[#1d4ed8] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">تثبيت</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setWhiteboardOpen(true)}
              title="السبورة التفاعلية"
              className="flex items-center gap-1.5 rounded-xl border border-slate-900/8 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-blue-300 hover:bg-[#eff6ff] hover:text-[#1d4ed8] whitespace-nowrap"
            >
              <PenTool className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">السبورة</span>
            </button>

            <button
              type="button"
              onClick={() => setTutorOpen(true)}
              title="المساعد الذكي (تلميحات وإرشادات بدون إعطاء الحل النهائي)"
              className="flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-2.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#1d4ed8] whitespace-nowrap"
            >
              <Bot className="h-3.5 w-3.5 text-[#fde68a]" />
              <span className="hidden lg:inline">المساعد الذكي</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              title={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
              aria-label={theme === 'dark' ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي'}
              className="flex items-center justify-center rounded-xl border border-slate-900/8 bg-white p-2 text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-blue-300 hover:bg-[#eff6ff] hover:text-[#1d4ed8]"
            >
              {theme === 'dark' ? (
                <Sun className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-slate-700" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="الإعدادات واختيار المنهج (الثالث / السادس)"
              className="flex items-center gap-1.5 rounded-xl border border-slate-900/8 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-blue-300 hover:bg-[#eff6ff] whitespace-nowrap"
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{grade === 'grade6' ? 'السادس' : 'الثالث'}</span>
            </button>

            <div
              className="hidden md:flex items-center rounded-xl border border-slate-900/6 bg-[#eff4fb] p-0.5"
              aria-label="وضع عرض الجهاز"
            >
              {(
                [
                  ['desktop', Monitor, 'وضع الكمبيوتر'],
                  ['smartboard', Presentation, 'وضع الشاشة الذكية'],
                  ['mobile', Smartphone, 'وضع الهاتف'],
                ] as const
              ).map(([mode, Icon, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDeviceMode(mode)}
                  title={label}
                  className={`rounded-lg p-1.5 transition ${
                    deviceMode === mode
                      ? 'bg-white text-[#2563eb] shadow-sm ring-1 ring-slate-900/6'
                      : 'text-slate-400 hover:text-[#0f172a]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {!isOnline && (
        <div className="flex items-center justify-center gap-2 border-b border-blue-500/20 bg-[#0f172a] px-4 py-1.5 text-xs font-semibold text-[#fbbf24] no-print">
          <WifiOff className="h-3.5 w-3.5" />
          وضع دون إنترنت — جميع التجارب والاختبارات محفوظة محلياً
        </div>
      )}

      <main
        className={`mx-auto w-full min-w-0 flex-1 ${
          activeTab === 'lab'
            ? 'px-1.5 py-2 sm:px-3 sm:py-2.5 md:px-4 md:py-3'
            : 'px-2.5 py-3 sm:px-4 sm:py-4 md:px-6 md:py-5'
        } ${
          isSmart ? 'max-w-[1720px]' : isMobile ? 'max-w-lg pb-24' : 'max-w-[1520px]'
        } ${isMobile ? '' : 'pb-24 md:pb-6'}`}
      >
        <div key={activeTab} className="animate-lab-enter">
          <Suspense
            fallback={
              <div className="flex min-h-[280px] flex-col items-center justify-center gap-2.5 rounded-3xl border border-slate-900/8 bg-white p-8 text-slate-700 shadow-sm">
                <Loader2 className="h-6 w-6 animate-spin text-[#2563eb]" />
                <span className="text-xs font-bold">جارٍ التحميل...</span>
              </div>
            }
          >
            {activeTab === 'lab' && (
              <VirtualLabView
                activeExperimentId={activeExperimentId}
                onSelectExperiment={setActiveExperimentId}
                launchSeq={labLaunchSeq}
                deviceMode={deviceMode}
                grade={grade}
                theme={theme}
                completedIds={progress.completedExperiments}
                onMarkComplete={markExperimentComplete}
                onOpenExperimentCard={handleOpenExperimentCard}
                onAskTutor={handleAskTutor}
                onContextChange={handleLabContextChange}
              />
            )}

            {activeTab === 'experiments' && (
              <ExperimentsView
                deviceMode={deviceMode}
                grade={grade}
                completedIds={progress.completedExperiments}
                selectedCard={selectedExperimentCard}
                onSelectCard={setSelectedExperimentCard}
                onMarkComplete={markExperimentComplete}
                onLaunchIn3D={handleLaunchLab}
                onAskTutor={handleAskTutor}
              />
            )}

            {activeTab === 'laws' && (
              <LawsCalculatorView
                deviceMode={deviceMode}
                onProblemSolved={handleProblemSolved}
                onOpenWhiteboard={() => setWhiteboardOpen(true)}
              />
            )}

            {activeTab === 'diagrams' && <DiagramsView deviceMode={deviceMode} />}

            {activeTab === 'physicists' && (
              <PhysicistsView deviceMode={deviceMode} grade={grade} />
            )}

            {activeTab === 'quizzes' && (
              <QuizzesView
                deviceMode={deviceMode}
                grade={grade}
                recentAttempts={progress.quizAttempts}
                onRecordAttempt={handleRecordQuizAttempt}
                onAskTutor={handleAskTutor}
                onProblemSolved={handleProblemSolved}
              />
            )}
          </Suspense>
        </div>
      </main>

      <Suspense fallback={null}>
        {tutorOpen && (
          <AITutorDrawer
            open={tutorOpen}
            onClose={() => setTutorOpen(false)}
            grade={grade}
            context={tutorContext}
            prefillQuestion={tutorPrefill}
            onConsumePrefill={() => setTutorPrefill(null)}
          />
        )}

        {settingsOpen && (
          <SettingsModal
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            grade={grade}
            onChangeGrade={handleChangeGrade}
            deviceMode={deviceMode}
            onChangeDeviceMode={setDeviceMode}
            onResetProgress={handleResetProgress}
          />
        )}

        {whiteboardOpen && (
          <WhiteboardModal
            open={whiteboardOpen}
            onClose={() => setWhiteboardOpen(false)}
            titleHint={tutorContext.title}
          />
        )}
      </Suspense>

      {/* Clean Airy Footer */}
      <footer className="border-t border-slate-900/6 bg-white/70 py-2.5 px-4 text-center text-[11px] text-slate-500 no-print pb-24 md:pb-3 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-center gap-x-2.5 gap-y-1">
          <span>إعداد المطورين:</span>
          <span className="font-bold text-slate-800">باقر احمد · مصطفى عبد موسى · حسن محمد</span>
          <span className="hidden sm:inline text-slate-300" aria-hidden="true">·</span>
          <span>بإشراف:</span>
          <span className="font-bold text-[#1d4ed8]">الأستاذ أحمد إبراهيم</span>
        </div>
      </footer>

      {/* Crisp Floating Frosted Mobile Bottom Navigation Dock */}
      <nav
        aria-label="التنقل السفلي"
        className={`fixed right-2 bottom-2 left-2 z-40 rounded-2xl border border-slate-900/10 bg-white/94 backdrop-blur-2xl backdrop-saturate-150 p-1 shadow-[0_12px_34px_-10px_rgba(15,23,42,0.22),0_1px_2px_rgba(15,23,42,0.05)] no-print ${
          isMobile ? 'flex' : 'flex md:hidden'
        }`}
      >
        <div className="flex w-full items-center justify-around gap-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveTab(item.id)}
                className={`relative flex min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[10px] font-bold transition ${
                  active
                    ? 'bg-[#2563eb] text-white shadow-[0_4px_12px_-3px_rgba(37,99,235,0.5)]'
                    : 'text-slate-500 hover:bg-[#eff6ff] hover:text-[#1d4ed8]'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-[#fde68a]' : 'text-slate-400'}`} />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
