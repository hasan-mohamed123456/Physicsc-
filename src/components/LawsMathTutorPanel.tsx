import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Calculator,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  Loader2,
  PenTool,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  WifiOff,
} from 'lucide-react';
import {
  LawCalcTab,
  LawInputContext,
  buildLawBreakdown,
  generateLocalLawTutorReply,
} from '../engine/lawsTutorEngine';
import { PhysicsSolution } from '../engine/physicsEngine';
import { canCallBackendApi, resolveApiUrl } from '../services/api';
import { useVoiceNarration } from '../hooks/useVoiceNarration';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'ai' | 'local';
}

interface LawsMathTutorPanelProps {
  tab: LawCalcTab;
  solution: PhysicsSolution;
  inputs: Record<string, string | number | boolean | number[]>;
  onOpenWhiteboard?: () => void;
}

const QUICK_ACTIONS = [
  { id: 'math', label: 'اشرح خطوات الرياضيات ببساطة', prompt: 'اشرح لي خطوات الرياضيات والحساب (الأسس، القسمة، التربيع أو المقامات) لهذه المسألة ببساطة جداً لمستوى الثالث المتوسط.' },
  { id: 'units', label: 'ليش حوّلنا الوحدات؟', prompt: 'لماذا نحوّل الوحدات في هذا القانون وكيف أحوّلها بدون خطأ؟' },
  { id: 'physics', label: 'الفكرة الفيزيائية', prompt: 'شنو الفكرة الفيزيائية من هذا القانون بعبارة سهلة؟' },
  { id: 'mistakes', label: 'أخطاء شائعة بالوزاري', prompt: 'ما أكثر الأخطاء الشائعة التي يقع فيها الطلاب بالامتحان الوزاري في هذا القانون؟' },
  { id: 'practice', label: 'اعطني مسألة مشابهة', prompt: 'اعطني مسألة تدريبية مشابهة لمستوى الثالث المتوسط العراقي مع خطة الحل.' },
];

type GuideTab = 'chat' | 'math' | 'physics' | 'mistakes';

export const LawsMathTutorPanel: React.FC<LawsMathTutorPanelProps> = ({
  tab,
  solution,
  inputs,
  onOpenWhiteboard,
}) => {
  const [guideTab, setGuideTab] = useState<GuideTab>('chat');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showCheckAnswer, setShowCheckAnswer] = useState(false);
  const [cloudNote, setCloudNote] = useState<string | null>(null);
  const voice = useVoiceNarration();
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const ctx: LawInputContext = useMemo(
    () => ({ tab, solution, inputs }),
    [tab, solution, inputs]
  );

  const breakdown = useMemo(() => buildLawBreakdown(ctx), [ctx]);

  useEffect(() => {
    setShowCheckAnswer(false);
    setCloudNote(null);
  }, [tab]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, loading]);

  const askAssistant = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || loading) return;

    setGuideTab('chat');
    setInput('');
    setCloudNote(null);

    const userMsg: ChatMsg = { id: `lu-${Date.now()}`, role: 'user', text: q };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    // Offline or packaged APK without remote API base -> instant local smart solver
    if (!canCallBackendApi()) {
      const localReply = generateLocalLawTutorReply(q, ctx);
      setMessages((prev) => [
        ...prev,
        { id: `la-${Date.now()}`, role: 'assistant', text: localReply, source: 'local' },
      ]);
      setCloudNote('يعمل المساعد الآن بالمحرك المحلي الذكي داخل التطبيق (دون حاجة للإنترنت).');
      setLoading(false);
      return;
    }

    try {
      const res = await fetch(resolveApiUrl('/api/laws/explain'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lawName: solution.lawName,
          lawFormula: solution.lawFormula,
          givens: solution.givens,
          conversions: solution.conversions,
          resultSummary: `${solution.resultValue} ${solution.resultUnit}`,
          question: q,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'تعذّر الوصول للمساعد السحابي');
      }

      setMessages((prev) => [
        ...prev,
        { id: `la-${Date.now()}`, role: 'assistant', text: data.reply!, source: 'ai' },
      ]);
    } catch (err) {
      const localReply = generateLocalLawTutorReply(q, ctx);
      setMessages((prev) => [
        ...prev,
        { id: `la-${Date.now()}`, role: 'assistant', text: localReply, source: 'local' },
      ]);
      setCloudNote(
        err instanceof Error
          ? `${err.message} — تم استخدام الشرح المحلي الذكي بدلاً منه.`
          : 'تم التحويل إلى الشرح المحلي الذكي تلقائياً.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      id="laws-smart-assistant"
      className="overflow-hidden rounded-2xl border-2 border-slate-200 bg-white shadow-md"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#e8f0fe] px-4 py-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2563eb] text-white shadow-md">
            <Bot className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-sm font-extrabold text-[#0f172a] sm:text-base">
              المساعد الذكي لقسم القوانين والمسائل
            </h2>
            <p className="truncate text-[11px] text-amber-700/90">
              يبسّط الخطوات الرياضية والفيزيائية لمستوى الثالث المتوسط (المنهج العراقي)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onOpenWhiteboard && (
            <button
              type="button"
              onClick={onOpenWhiteboard}
              className="flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-blue-50 px-3 py-1.5 text-xs font-bold text-amber-900 transition hover:bg-blue-100"
            >
              <PenTool className="h-3.5 w-3.5" />
              جرّب الحل على السبورة
            </button>
          )}
          {messages.length > 0 && guideTab === 'chat' && (
            <button
              type="button"
              onClick={() => {
                voice.stop();
                setMessages([]);
                setCloudNote(null);
              }}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-red-500/15 hover:text-red-700"
              title="مسح المحادثة"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-slate-200 bg-[#fffdf4] px-3 py-2">
        {(
          [
            ['chat', 'اسأل المساعد', Sparkles],
            ['math', 'تبسيط الرياضيات', Calculator],
            ['physics', 'الفكرة والوحدات', Lightbulb],
            ['mistakes', 'أخطاء وزارية', AlertTriangle],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setGuideTab(id)}
            className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
              guideTab === id
                ? 'bg-[#facc15] text-[#0f172a]'
                : 'bg-[#f4f7fb] text-slate-700 hover:text-[#0f172a]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="p-4">
        {guideTab === 'math' && (
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 bg-[#f4f7fb] p-3.5">
              <p className="text-xs font-extrabold text-amber-700">
                خدع وخطوات الرياضيات المبسطة لـ ({solution.lawName})
              </p>
              <ol className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-800">
                {breakdown.mathTricks.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2 rounded-lg bg-[#f4f7fb] p-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-blue-100/80 text-[11px] font-extrabold text-amber-700">
                      {idx + 1}
                    </span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                <HelpCircle className="h-4 w-4" />
                تحدّي فهم سريع بأرقامك الحالية:
              </div>
              <p className="mt-1.5 text-xs font-semibold text-[#0f172a]">{breakdown.selfCheck.question}</p>
              {showCheckAnswer ? (
                <div className="mt-2 rounded-lg bg-[#f4f7fb]/80 p-2.5 text-xs text-emerald-800">
                  <p className="flex items-center gap-1 font-extrabold">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    الإجابة: {breakdown.selfCheck.answer}
                  </p>
                  <p className="mt-1 text-slate-700">{breakdown.selfCheck.reason}</p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCheckAnswer(true)}
                  className="mt-2 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-400"
                >
                  أظهر الجواب والتوضيح
                </button>
              )}
            </div>
          </div>
        )}

        {guideTab === 'physics' && (
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 bg-[#f4f7fb] p-3.5">
              <p className="text-xs font-extrabold text-amber-700">الفكرة الفيزيائية ببساطة</p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-800">{breakdown.physicalIdea}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#f4f7fb] p-3.5">
              <p className="text-xs font-extrabold text-amber-700">لماذا نحوّل الوحدات بهذا الشكل؟</p>
              <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-800 list-disc pr-4">
                {breakdown.unitWhy.map((u, i) => (
                  <li key={i}>{u}</li>
                ))}
              </ul>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
              {[
                ['m (ملي)', '× 10⁻³'],
                ['µ (مايكرو)', '× 10⁻⁶'],
                ['n (نانو)', '× 10⁻⁹'],
                ['cm ← m', '× 10⁻²'],
              ].map(([name, factor]) => (
                <div key={name} className="rounded-xl border border-slate-200 bg-[#f4f7fb] p-2 text-center">
                  <p className="font-bold text-slate-700">{name}</p>
                  <p className="ltr-formula mt-0.5 font-bold text-amber-700">{factor}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {guideTab === 'mistakes' && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2.5">
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-700">
              <AlertTriangle className="h-4 w-4" />
              احذر من هذه الأخطاء الشائعة في الامتحان الوزاري:
            </p>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-900">
              {breakdown.commonMistakes.map((m, idx) => (
                <li key={idx} className="flex items-start gap-2 rounded-lg bg-[#f4f7fb]/70 p-2.5">
                  <span className="font-extrabold text-amber-700">!</span>
                  <span>{m}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {guideTab === 'chat' && (
          <div className="space-y-3">
            {/* Quick Action Buttons */}
            <div className="flex flex-wrap gap-1.5">
              {QUICK_ACTIONS.map((qa) => (
                <button
                  key={qa.id}
                  type="button"
                  disabled={loading}
                  onClick={() => void askAssistant(qa.prompt)}
                  className="rounded-xl border border-slate-200 bg-[#f4f7fb] px-3 py-1.5 text-[11px] font-bold text-amber-900 transition hover:border-amber-400/60 hover:bg-[#eff4fb] hover:text-[#0f172a] disabled:opacity-50"
                >
                  {qa.label}
                </button>
              ))}
            </div>

            {cloudNote && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-blue-50/70 px-3 py-2 text-[11px] text-amber-900">
                <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                <span>{cloudNote}</span>
              </div>
            )}

            {/* Chat History */}
            <div className="max-h-[300px] space-y-2.5 overflow-y-auto rounded-xl border border-slate-200 bg-[#f4f7fb] p-3">
              {messages.length === 0 ? (
                <div className="space-y-2 py-2 text-xs leading-relaxed text-slate-700">
                  <p className="font-bold text-amber-700">
                    أهلاً بك! أنا مرتبط مباشرة بقانون «{solution.lawName}» وبأرقامك الحالية.
                  </p>
                  <p>
                    اسألني أي سؤال رياضياتي أو فيزيائي مثل: «شلون أوحّد المقامات؟»، «منين إجت 10⁻¹⁹ بالبسط؟»، «ليش حوّلنا الدقائق للثواني؟» أو اضغط أحد الأزرار أعلاه لأشرح لك فوراً.
                  </p>
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.role === 'user' ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                        m.role === 'user'
                          ? 'bg-yellow-400 font-bold text-[#0f172a]'
                          : 'border border-slate-200 bg-[#f4f7fb] text-slate-900'
                      }`}
                    >
                      {m.text}
                      {m.role === 'assistant' && (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-1.5">
                          <div className="flex items-center gap-1.5">
                            {voice.speakingId === m.id ? (
                              <button
                                type="button"
                                onClick={voice.stop}
                                className="flex items-center gap-1 rounded-lg bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-800"
                              >
                                <Square className="h-3 w-3" />
                                إيقاف
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void voice.speakAi(m.id, m.text)}
                                className="flex items-center gap-1 rounded-lg bg-blue-100/80 px-2 py-0.5 text-[10px] font-bold text-amber-900 hover:bg-yellow-400/30"
                              >
                                {voice.loadingId === m.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Volume2 className="h-3 w-3" />
                                )}
                                استمع للشرح
                              </button>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-500">
                            {m.source === 'ai' ? 'مساعد ذكي سحابي' : 'محرك محلي فوري'}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}

              {loading && (
                <div className="flex items-center gap-2 text-xs text-amber-700">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  يحضر المساعد شرحاً مبسطاً للخطوات...
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Free-text Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void askAssistant(input);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="اسأل عن أي خطوة رياضياتية أو فيزيائية..."
                className="flex-1 rounded-xl border border-slate-200 bg-[#f4f7fb] px-3 py-2.5 text-xs text-[#0f172a] placeholder-slate-400 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2563eb] text-white transition hover:bg-amber-400 disabled:opacity-40"
                title="إرسال"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </section>
  );
};
