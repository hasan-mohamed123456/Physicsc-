import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Loader2,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { CurriculumGrade } from '../services/storage';
import { canCallBackendApi, resolveApiUrl } from '../services/api';
import { useVoiceNarration } from '../hooks/useVoiceNarration';

export interface TutorContextInfo {
  title: string;
  details: string;
}

interface TutorMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface AITutorDrawerProps {
  open: boolean;
  onClose: () => void;
  grade: CurriculumGrade;
  context: TutorContextInfo;
  prefillQuestion?: string | null;
  onConsumePrefill?: () => void;
}

const QUICK_PROMPTS = [
  'اشرح لي هذا النشاط بالتفصيل',
  'اعطني مسألة تدريبية واختبرني',
  'ما القانون المناسب لهذه التجربة؟',
  'أعطني أول خطوة للحل دون إعطائي الجواب.',
];

function buildLocalTutorReply(question: string, context: TutorContextInfo, grade: CurriculumGrade): string {
  const q = question.toLowerCase();
  const gradeName = grade === 'grade6' ? 'السادس العلمي' : 'الثالث المتوسط';

  if (/مسأل|مسال|سؤال|تمرين|اختبر/.test(q)) {
    const v = [6, 12, 18, 24][Math.floor(Math.random() * 4)];
    const r = [2, 3, 4, 6][Math.floor(Math.random() * 4)];
    return `📝 مسألة تدريبية (${gradeName} — ${context.title || 'المختبر'}):\n• المعطيات: فرق الجهد V = ${v} V، والمقاومة R = ${r} Ω.\n• المطلوب: احسب مقدار التيار المنساب في الدائرة (I).\n• خطوة البداية: اكتب قانون أوم (I = V / R) ثم عوّض الأرقام واخبرني بالناتج!`;
  }

  if (/شرح|نشاط|تجرب|فكر|وضح/.test(q)) {
    return `📚 شرح النشاط (${context.title || 'النشاط الحالي'}):\n• الهدف: دراسة وفهم المبدأ الفيزيائي المقرّر في منهج ${gradeName}.\n• القراءات الحالية: ${context.details || 'حرّك أدوات المحاكاة لتلاحظ تغيّر النتائج'}.\n• خطوات العمل: شغّل التجربة، غيّر القيم تدريجياً (مثل الجهد أو المقاومة)، ولاحظ كيف تستجيب المؤشرات.\n• الخلاصة: تربط التجربة بين الجانب العملي والقانون الرياضي الذي ندرسه.`;
  }

  if (/قانون|صيغ|معادل/.test(q)) {
    return `📐 أشهر القوانين المرتبطة بـ «${context.title || gradeName}»:\n• قانون أوم: I = V / R\n• شدة التيار: I = q / t\n• القدرة الكهربائية: P = I × V\n• القوة الدافعة: emf = W / q\n• المحولة: V₂/V₁ = N₂/N₁\nأخبرني ما المعطيات التي لديك لأوجّهك للخطوة الأولى!`;
  }

  return `💡 تلميح ذكي (${context.title || gradeName}):\n1. حدّد المعطيات والمطلوب في السؤال.\n2. تأكد من تحويل الوحدات للنظام الدولي (cm → m، min → s، µC → C).\n3. اختر القانون المناسب ثم عوض القيم خطوة بخطوة.\nيمكنك الضغط على «اشرح لي هذا النشاط بالتفصيل» أو «اعطني مسألة تدريبية واختبرني».`;
}

export const AITutorDrawer: React.FC<AITutorDrawerProps> = ({
  open,
  onClose,
  grade,
  context,
  prefillQuestion,
  onConsumePrefill,
}) => {
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const voice = useVoiceNarration();

  useEffect(() => {
    if (open && prefillQuestion) {
      setInput(prefillQuestion);
      onConsumePrefill?.();
    }
  }, [open, prefillQuestion, onConsumePrefill]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!open) return null;

  const sendMessage = async (rawText: string) => {
    const question = rawText.trim();
    if (!question || loading) return;
    setError(null);
    setInput('');

    const userMsg: TutorMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: question,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setLoading(true);

    // Offline or installed APK/EXE without external server -> instant smart local tutor
    if (!canCallBackendApi()) {
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: buildLocalTutorReply(question, context, grade) },
      ]);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(resolveApiUrl('/api/tutor/hint'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grade,
          question,
          contextTitle: context.title,
          contextDetails: context.details,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'تعذّر الحصول على رد سحابي.');
      }
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: data.reply! },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: buildLocalTutorReply(question, context, grade) },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0f172a]/45 p-0 sm:items-center sm:justify-start sm:p-4">
      <div
        dir="rtl"
        className="flex h-[84vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-amber-500/25 bg-[#fffdf4] shadow-2xl sm:h-[620px] sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#f4f7fb] px-4 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#facc15] text-[#0f172a]">
              <Bot className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold text-[#0f172a]">المساعد الفيزيائي الذكي</h2>
              <p className="truncate text-[11px] text-amber-700">
                {grade === 'grade6' ? 'منهج السادس العلمي' : 'منهج الثالث المتوسط'} · تلميحات فقط دون حل مباشر
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                onClick={() => {
                  voice.stop();
                  setMessages([]);
                  setError(null);
                }}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-red-500/15 hover:text-red-700"
                title="مسح المحادثة"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={() => {
                voice.stop();
                onClose();
              }}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#0f172a]"
              title="إغلاق"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Active Context Banner */}
        {context.title && (
          <div className="border-b border-slate-200 bg-[#f4f7fb] px-4 py-2 text-[11px] text-slate-700">
            <span className="font-bold text-amber-700">السياق الحالي: </span>
            <span>{context.title}</span>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {messages.length === 0 && (
            <div className="space-y-3 py-4">
              <div className="rounded-2xl border border-slate-200 bg-[#f4f7fb] p-3.5 text-xs leading-relaxed text-slate-800">
                <div className="mb-1 flex items-center gap-1.5 font-bold text-amber-700">
                  <Sparkles className="h-4 w-4" />
                  مرحباً بك! أنا مرشدك الفيزيائي
                </div>
                اسألني عن أي خطوة في التجربة أو المسألة؛ سأساعدك بالتلميح والقانون المناسب وطريقة التفكير حتى تصل للحل بنفسك.
              </div>
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-slate-500">أسئلة سريعة:</p>
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    onClick={() => void sendMessage(qp)}
                    className="block w-full rounded-xl border border-slate-200 bg-[#f4f7fb] px-3 py-2 text-right text-xs text-slate-800 transition hover:border-slate-900 hover:bg-[#eff4fb]"
                  >
                    {qp}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-start' : 'items-end'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                  m.role === 'user'
                    ? 'bg-yellow-400 font-semibold text-[#0f172a]'
                    : 'border border-slate-200 bg-white text-slate-900 shadow-sm'
                }`}
              >
                {m.text}
                {m.role === 'assistant' && (
                  <div className="mt-2 flex items-center gap-1.5 border-t border-slate-200 pt-1.5">
                    {voice.speakingId === m.id ? (
                      <button
                        onClick={voice.stop}
                        className="flex items-center gap-1 rounded-lg bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-800"
                      >
                        <Square className="h-3 w-3" />
                        إيقاف
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={() => void voice.speakAi(m.id, m.text)}
                          disabled={voice.loadingId === m.id}
                          className="flex items-center gap-1 rounded-lg bg-blue-100/80 px-2 py-0.5 text-[10px] font-bold text-amber-900 hover:bg-yellow-400/30"
                        >
                          {voice.loadingId === m.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Volume2 className="h-3 w-3" />
                          )}
                          استمع
                        </button>
                        <button
                          onClick={() => voice.speakBrowser(m.id, m.text)}
                          className="rounded-lg border border-slate-200 bg-[#f4f7fb] px-2 py-0.5 text-[10px] font-bold text-slate-800 hover:bg-[#eff4fb]"
                        >
                          قراءة سريعة
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-amber-700">
              <Loader2 className="h-4 w-4 animate-spin" />
              يفكّر المساعد في تلميح مناسب...
            </div>
          )}

          {(error || voice.error) && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-800">
              {error || voice.error}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-slate-200 bg-[#f4f7fb] p-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="اكتب سؤالك عن التجربة أو المسألة..."
            className="flex-1 rounded-xl border border-slate-200 bg-[#f4f7fb] px-3 py-2.5 text-xs text-[#0f172a] placeholder-slate-400 focus:border-amber-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#facc15] text-[#0f172a] transition hover:bg-amber-400 disabled:opacity-40"
            title="إرسال"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
