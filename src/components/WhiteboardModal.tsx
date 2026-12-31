import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Download,
  Eraser,
  Grid,
  Highlighter,
  Maximize2,
  Minimize2,
  Minus,
  PenTool,
  Redo2,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';

interface WhiteboardModalProps {
  open: boolean;
  onClose: () => void;
  titleHint?: string;
}

type ToolMode = 'pen' | 'highlighter' | 'line' | 'eraser';
type BoardBg = 'navy' | 'chalk' | 'white' | 'grid';

const COLOR_PALETTE: { hex: string; name: string }[] = [
  { hex: '#ffffff', name: 'أبيض' },
  { hex: '#38bdf8', name: 'سماوي' },
  { hex: '#3b82f6', name: 'أزرق' },
  { hex: '#facc15', name: 'أصفر' },
  { hex: '#fb923c', name: 'برتقالي' },
  { hex: '#ef4444', name: 'أحمر' },
  { hex: '#f472b6', name: 'وردي' },
  { hex: '#c084fc', name: 'بنفسجي' },
  { hex: '#4ade80', name: 'أخضر فاتح' },
  { hex: '#10b981', name: 'زمردي' },
  { hex: '#2dd4bf', name: 'فيروزي' },
  { hex: '#a16207', name: 'بني' },
  { hex: '#94a3b8', name: 'رمادي' },
  { hex: '#0f172a', name: 'أسود' },
];

const BG_STYLES: Record<BoardBg, { label: string; color: string; isLight: boolean }> = {
  navy: { label: 'داكنة', color: '#091525', isLight: false },
  chalk: { label: 'طباشير خضراء', color: '#103324', isLight: false },
  white: { label: 'بيضاء', color: '#f8fafc', isLight: true },
  grid: { label: 'شبكة بيانية', color: '#0b182b', isLight: false },
};

export const WhiteboardModal: React.FC<WhiteboardModalProps> = ({ open, onClose, titleHint }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [tool, setTool] = useState<ToolMode>('pen');
  const [color, setColor] = useState<string>('#38bdf8');
  const [size, setSize] = useState<number>(4);
  const [boardBg, setBoardBg] = useState<BoardBg>('navy');
  const [expanded, setExpanded] = useState(false);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const isDrawingRef = useRef(false);
  const startPtRef = useRef<{ x: number; y: number } | null>(null);
  const snapshotBeforeLineRef = useRef<ImageData | null>(null);
  const undoStackRef = useRef<string[]>([]);
  const redoStackRef = useRef<string[]>([]);

  const syncHistoryFlags = () => {
    setCanUndo(undoStackRef.current.length > 0);
    setCanRedo(redoStackRef.current.length > 0);
  };

  // Clear stale undo/redo snapshots when opening a fresh whiteboard session
  useEffect(() => {
    if (open) {
      undoStackRef.current = [];
      redoStackRef.current = [];
      syncHistoryFlags();
    }
  }, [open]);

  // Size transparent strokes canvas cleanly without wiping existing strokes
  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);

    if (canvas.width === targetW && canvas.height === targetH) return;

    let savedUrl: string | null = null;
    if (canvas.width > 0 && canvas.height > 0) {
      try {
        savedUrl = canvas.toDataURL('image/png');
      } catch {
        savedUrl = null;
      }
    }

    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    if (savedUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, rect.width, rect.height);
      };
      img.src = savedUrl;
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => resizeCanvas(), 40);
    const onResize = () => resizeCanvas();
    window.addEventListener('resize', onResize);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', onResize);
    };
  }, [open, expanded, resizeCanvas]);

  const handleChangeBg = (nextBg: BoardBg) => {
    setBoardBg(nextBg);
    if (nextBg === 'white' && color === '#ffffff') {
      setColor('#0f172a');
    } else if (nextBg !== 'white' && color === '#0f172a') {
      setColor('#ffffff');
    }
  };

  const pushUndoSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const snap = canvas.toDataURL('image/png');
      undoStackRef.current = [...undoStackRef.current.slice(-19), snap];
      redoStackRef.current = [];
      syncHistoryFlags();
    } catch {
      // Ignore snapshot quota issues
    }
  };

  const restoreDataUrl = (url: string) => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = container.getBoundingClientRect();
    const img = new Image();
    img.onload = () => {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
      ctx.drawImage(img, 0, 0, rect.width, rect.height);
    };
    img.src = url;
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || undoStackRef.current.length === 0) return;
    const prevUrl = undoStackRef.current.pop()!;
    redoStackRef.current.push(canvas.toDataURL('image/png'));
    restoreDataUrl(prevUrl);
    syncHistoryFlags();
  };

  const handleRedo = () => {
    const canvas = canvasRef.current;
    if (!canvas || redoStackRef.current.length === 0) return;
    const nextUrl = redoStackRef.current.pop()!;
    undoStackRef.current.push(canvas.toDataURL('image/png'));
    restoreDataUrl(nextUrl);
    syncHistoryFlags();
  };

  const handleClearAll = () => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = container.getBoundingClientRect();
    pushUndoSnapshot();
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.restore();
  };

  // Composite board background + optional grid + transparent strokes into a single PNG download
  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const ectx = exportCanvas.getContext('2d');
    if (!ectx) return;

    ectx.fillStyle = BG_STYLES[boardBg].color;
    ectx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

    if (boardBg === 'grid') {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const step = 28 * dpr;
      ectx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
      ectx.lineWidth = Math.max(1, dpr);
      for (let x = step; x < exportCanvas.width; x += step) {
        ectx.beginPath();
        ectx.moveTo(x, 0);
        ectx.lineTo(x, exportCanvas.height);
        ectx.stroke();
      }
      for (let y = step; y < exportCanvas.height; y += step) {
        ectx.beginPath();
        ectx.moveTo(0, y);
        ectx.lineTo(exportCanvas.width, y);
        ectx.stroke();
      }
    }

    ectx.drawImage(canvas, 0, 0);
    const link = document.createElement('a');
    link.download = `physics-lab-board-${Date.now()}.png`;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();
  };

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    pushUndoSnapshot();

    const pt = getPoint(e);
    isDrawingRef.current = true;
    startPtRef.current = pt;

    if (tool === 'line') {
      snapshotBeforeLineRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
      return;
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = Math.max(14, size * 4.5);
      ctx.globalAlpha = 1;
    } else if (tool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(14, size * 3.5);
      ctx.globalAlpha = 0.28;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color;
      ctx.lineWidth = size;
      ctx.globalAlpha = 1;
    }

    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
    ctx.stroke();
    ctx.restore();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !startPtRef.current) return;

    const pt = getPoint(e);

    if (tool === 'line') {
      if (snapshotBeforeLineRef.current) {
        ctx.putImageData(snapshotBeforeLineRef.current, 0, 0);
      }
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.lineWidth = size;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(startPtRef.current.x, startPtRef.current.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = Math.max(14, size * 4.5);
      ctx.globalAlpha = 1;
    } else if (tool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(14, size * 3.5);
      ctx.globalAlpha = 0.28;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color;
      ctx.lineWidth = size;
      ctx.globalAlpha = 1;
    }

    ctx.beginPath();
    ctx.moveTo(startPtRef.current.x, startPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    ctx.restore();

    startPtRef.current = pt;
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    startPtRef.current = null;
    snapshotBeforeLineRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if already released
    }
  };

  if (!open) return null;

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/45 ${expanded ? 'p-0' : 'p-2 sm:p-4'}`}>
      <div
        dir="rtl"
        className={`flex w-full flex-col overflow-hidden border border-amber-500/25 bg-[#fffdf4] shadow-2xl ${
          expanded ? 'h-full rounded-none' : 'h-[90vh] max-w-5xl rounded-2xl'
        }`}
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#f4f7fb] px-3 py-2.5 sm:px-4">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#facc15] text-[#0f172a]">
              <PenTool className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold text-[#0f172a]">السبورة التفاعلية للكتابة والرسم</h2>
              {titleHint && <p className="truncate text-[10px] text-amber-700">{titleHint}</p>}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              className="rounded-lg border border-slate-200 bg-[#f4f7fb] p-1.5 text-slate-800 hover:bg-[#eff4fb] disabled:opacity-35"
              title="تراجع"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              className="rounded-lg border border-slate-200 bg-[#f4f7fb] p-1.5 text-slate-800 hover:bg-[#eff4fb] disabled:opacity-35"
              title="إعادة"
            >
              <Redo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="flex items-center gap-1 rounded-lg border border-red-500/35 bg-red-500/15 px-2.5 py-1.5 text-xs font-bold text-red-800 hover:bg-red-500/25"
              title="مسح السبورة بالكامل"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">مسح الكل</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="rounded-lg border border-emerald-500/35 bg-emerald-500/15 p-1.5 text-emerald-800 hover:bg-emerald-500/25"
              title="حفظ السبورة كصورة PNG"
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="rounded-lg border border-slate-200 bg-[#f4f7fb] p-1.5 text-slate-800 hover:bg-[#eff4fb]"
              title={expanded ? 'تصغير' : 'ملء الشاشة'}
            >
              {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#0f172a]"
              title="إغلاق"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Tools & Colors Toolbar */}
        <div className="flex flex-col gap-2 border-b border-slate-200 bg-[#fff9db] px-3 py-2 sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-[#f4f7fb] p-1">
              {(
                [
                  ['pen', 'قلم', PenTool],
                  ['highlighter', 'تظليل', Highlighter],
                  ['line', 'مستقيم', Minus],
                  ['eraser', 'ممحاة', Eraser],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTool(id)}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    tool === id
                      ? id === 'eraser'
                        ? 'bg-[#2563eb] text-white'
                        : 'bg-[#facc15] text-[#0f172a]'
                      : 'text-slate-700 hover:text-[#0f172a]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-slate-700">
              <span>الحجم:</span>
              {[2, 4, 7, 12].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                    size === s
                      ? 'border-amber-400 bg-blue-100'
                      : 'border-slate-200 bg-[#f4f7fb] hover:border-amber-400/50'
                  }`}
                  title={`حجم ${s}`}
                >
                  <span
                    className="rounded-full bg-[#0f172a]"
                    style={{ width: Math.min(14, s + 2), height: Math.min(14, s + 2) }}
                  />
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <Grid className="h-3.5 w-3.5 text-slate-500 ml-0.5" />
              {(['navy', 'chalk', 'white', 'grid'] as BoardBg[]).map((bgKey) => (
                <button
                  key={bgKey}
                  type="button"
                  onClick={() => handleChangeBg(bgKey)}
                  className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
                    boardBg === bgKey
                      ? 'border-amber-400 bg-blue-100/80 text-amber-900'
                      : 'border-slate-200 bg-[#f4f7fb] text-slate-500 hover:text-[#0f172a]'
                  }`}
                >
                  {BG_STYLES[bgKey].label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="shrink-0 text-[11px] font-bold text-slate-500 ml-1">الألوان:</span>
            {COLOR_PALETTE.map((c) => {
              const active = color.toLowerCase() === c.hex.toLowerCase() && tool !== 'eraser';
              return (
                <button
                  key={c.hex}
                  type="button"
                  title={c.name}
                  onClick={() => {
                    setColor(c.hex);
                    if (tool === 'eraser') setTool('pen');
                  }}
                  className={`h-7 w-7 shrink-0 rounded-full border-2 transition ${
                    active ? 'scale-110 border-white ring-2 ring-amber-400' : 'border-slate-600 hover:scale-105'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              );
            })}
            <label
              className="flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border border-amber-500/25 bg-[#f4f7fb] px-2 text-[10px] font-bold text-amber-900 hover:border-amber-400"
              title="اختيار لون مخصص"
            >
              <span>لون آخر</span>
              <input
                type="color"
                value={color}
                onChange={(e) => {
                  setColor(e.target.value);
                  if (tool === 'eraser') setTool('pen');
                }}
                className="h-4 w-4 cursor-pointer rounded border-0 bg-transparent p-0"
              />
            </label>
          </div>
        </div>

        {/* Drawing Canvas sitting above lossless background + optional grid */}
        <div
          ref={containerRef}
          className="relative flex-1 overflow-hidden touch-none select-none"
          style={{
            backgroundColor: BG_STYLES[boardBg].color,
            backgroundImage:
              boardBg === 'grid'
                ? 'linear-gradient(to right, rgba(56,189,248,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.14) 1px, transparent 1px)'
                : undefined,
            backgroundSize: boardBg === 'grid' ? '28px 28px' : undefined,
          }}
        >
          <canvas
            ref={canvasRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="block h-full w-full cursor-crosshair touch-none"
          />
        </div>
      </div>
    </div>
  );
};
