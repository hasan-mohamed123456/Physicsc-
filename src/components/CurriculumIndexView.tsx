import React, { useMemo, useState } from 'react';
import { BookOpen, FlaskConical, Search, Star } from 'lucide-react';
import { CURRICULUM_CHAPTERS } from '../data/curriculumChapters';
import { DeviceMode } from './VirtualLabView';

interface CurriculumIndexViewProps {
  deviceMode: DeviceMode;
  viewedChapters: number[];
  onMarkChapterViewed: (chapterId: number) => void;
  onLaunchLab: (experimentId: string) => void;
}

export const CurriculumIndexView: React.FC<CurriculumIndexViewProps> = ({
  deviceMode,
  viewedChapters,
  onMarkChapterViewed,
  onLaunchLab,
}) => {
  const [activeId, setActiveId] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [subTab, setSubTab] = useState<'topics' | 'definitions' | 'reasons' | 'notes' | 'formulas'>('topics');

  const isSmart = deviceMode === 'smartboard';

  const chapter = useMemo(
    () => CURRICULUM_CHAPTERS.find((c) => c.id === activeId) || CURRICULUM_CHAPTERS[0],
    [activeId]
  );

  const handleSelectChapter = (id: number) => {
    setActiveId(id);
    onMarkChapterViewed(id);
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredDefs = chapter.definitions.filter(
    (d) => !q || d.title.toLowerCase().includes(q) || d.content.toLowerCase().includes(q)
  );
  const filteredReasons = chapter.reasons.filter(
    (r) => !q || r.title.toLowerCase().includes(q) || r.content.toLowerCase().includes(q)
  );
  const filteredNotes = chapter.notes.filter(
    (n) => !q || n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
  );

  return (
    <div className="flex flex-col gap-5 animate-lab-enter">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-[#f4f7fb] p-4">
        <div>
          <h1 className={`${isSmart ? 'text-2xl' : 'text-xl'} font-extrabold text-[#0f172a]`}>
            فهرس الملزمة الكامل (9 فصول)
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            مرجع: فيزياء 2027 — د. أحمد إبراهيم (ص 1 – 190 / PDF 2 – 191)
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث عن تعريف أو تعليل..."
            className="w-full rounded-xl border border-slate-200 bg-[#f4f7fb] py-2 pr-9 pl-3 text-sm text-[#0f172a] placeholder-slate-500 outline-none focus:border-amber-400"
          />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        {/* Chapters List */}
        <aside className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-x-visible">
          {CURRICULUM_CHAPTERS.map((ch) => {
            const active = ch.id === chapter.id;
            const viewed = viewedChapters.includes(ch.id);
            return (
              <button
                key={ch.id}
                onClick={() => handleSelectChapter(ch.id)}
                className={`shrink-0 rounded-2xl border p-3.5 text-right transition lg:w-full ${
                  active
                    ? 'border-amber-400 bg-blue-50 text-[#0f172a]'
                    : 'border-slate-200 bg-[#f4f7fb] text-slate-700 hover:border-amber-500/30'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span style={{ color: ch.accentColor }} className="font-bold">
                    الفصل {ch.id}
                  </span>
                  <span>
                    {ch.pageRangeBook} {viewed ? '· ✓' : ''}
                  </span>
                </div>
                <p className={`${isSmart ? 'text-base' : 'text-sm'} mt-1 font-bold text-[#0f172a]`}>
                  {ch.title.replace(/^الفصل [^:]+:\s*/, '')}
                </p>
              </button>
            );
          })}
        </aside>

        {/* Chapter Detail */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-[#f4f7fb] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-amber-700">
                <BookOpen className="h-4 w-4" />
                <span>{chapter.pageRangeBook}</span>
                <span>·</span>
                <span className="text-slate-500">{chapter.pageRangePdf}</span>
              </div>
              <h2 className={`${isSmart ? 'text-2xl' : 'text-xl'} mt-1 font-extrabold text-[#0f172a]`}>
                {chapter.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{chapter.summary}</p>
            </div>
            <button
              onClick={() => onLaunchLab(chapter.defaultLabId)}
              className="flex shrink-0 items-center gap-2 rounded-xl bg-yellow-400 px-4 py-2.5 text-sm font-bold text-[#0f172a] hover:bg-amber-400 transition whitespace-nowrap"
            >
              <FlaskConical className="h-4 w-4" />
              افتح تجربة الفصل 3D
            </button>
          </div>

          {/* Sub Tabs */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['topics', `الموضوعات (${chapter.topics.length})`],
                ['definitions', `التعاريف (${chapter.definitions.length})`],
                ['reasons', `التعاليل (${chapter.reasons.length})`],
                ['notes', `الملاحظات (${chapter.notes.length})`],
                ['formulas', `القوانين (${chapter.formulas.length})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setSubTab(k)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition whitespace-nowrap ${
                  subTab === k ? 'bg-[#facc15] text-[#0f172a]' : 'bg-[#f4f7fb] text-slate-700 hover:text-[#0f172a]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Topics */}
          {subTab === 'topics' && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {chapter.topics.map((t, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded-xl border border-amber-500/25 bg-[#f4f7fb] px-3.5 py-3"
                >
                  <span className="text-sm font-semibold text-slate-900">{t.title}</span>
                  <span className="shrink-0 rounded-lg bg-blue-50 px-2 py-0.5 text-xs font-mono-num text-amber-700">
                    ص {t.pageBook}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Definitions */}
          {subTab === 'definitions' && (
            <div className="space-y-3">
              {filteredDefs.map((item, i) => (
                <div key={i} className="rounded-xl border border-slate-200 bg-[#f4f7fb] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-amber-700">
                      {item.isMinisterial && <Star className="h-4 w-4 text-amber-700 fill-amber-400" />}
                      {item.title}
                    </h3>
                    <span className="text-xs text-slate-500">ص {item.pageBook}</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-800">{item.content}</p>
                </div>
              ))}
            </div>
          )}

          {/* Reasons */}
          {subTab === 'reasons' && (
            <div className="space-y-3">
              {filteredReasons.map((item, i) => (
                <div key={i} className="rounded-xl border border-amber-500/20 bg-[#f4f7fb] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-amber-700">
                      {item.isMinisterial && <Star className="h-4 w-4 text-amber-700 fill-amber-400" />}
                      علل: {item.title}
                    </h3>
                    <span className="text-xs text-slate-500">ص {item.pageBook}</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-800">{item.content}</p>
                </div>
              ))}
            </div>
          )}

          {/* Notes */}
          {subTab === 'notes' && (
            <div className="space-y-3">
              {filteredNotes.map((item, i) => (
                <div key={i} className="rounded-xl border border-emerald-500/20 bg-[#f4f7fb] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-emerald-700">{item.title}</h3>
                    <span className="text-xs text-slate-500">ص {item.pageBook}</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-slate-800">{item.content}</p>
                </div>
              ))}
            </div>
          )}

          {/* Formulas */}
          {subTab === 'formulas' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {chapter.formulas.length === 0 ? (
                <p className="col-span-2 rounded-xl bg-[#f4f7fb] p-4 text-sm text-slate-500">
                  هذا الفصل نظري ووصفي ولا يتضمن قوانين حسابية إلزامية في الملزمة.
                </p>
              ) : (
                chapter.formulas.map((f, i) => (
                  <div key={i} className="rounded-xl border border-slate-200 bg-[#f4f7fb] p-4">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-bold text-amber-700">{f.name}</span>
                      <span>ص {f.pageBook}</span>
                    </div>
                    <p className="ltr-formula mt-2 rounded-lg bg-[#f4f7fb] px-3 py-2 text-center text-base font-bold text-amber-700">
                      {f.expression}
                    </p>
                    <p className="mt-2 text-xs text-slate-500">{f.variables}</p>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
