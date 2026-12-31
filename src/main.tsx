import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { isPackagedNativeApp } from './services/api';

// Native APK / EXE: purge stale service workers & caches and reload once if an old SW controlled the page.
// Web PWA: register /sw.js explicitly so updates roll out cleanly without hijacking native shells.
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  if (isPackagedNativeApp()) {
    const wasControlled = Boolean(navigator.serviceWorker.controller);
    const cleanup = Promise.all([
      navigator.serviceWorker.getRegistrations().then((regs) => Promise.all(regs.map((r) => r.unregister()))),
      'caches' in window
        ? caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        : Promise.resolve([]),
    ]);
    cleanup
      .then(() => {
        if (wasControlled && !sessionStorage.getItem('pl_sw_purged_once')) {
          sessionStorage.setItem('pl_sw_purged_once', '1');
          window.location.reload();
        }
      })
      .catch(() => {});
  } else if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    });
  }
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'حدث خطأ غير متوقع في تشغيل التطبيق.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="flex min-h-screen flex-col items-center justify-center bg-[#f4f7fb] p-6 text-center text-[#0f172a]"
        >
          <div className="max-w-md space-y-4 rounded-3xl border border-slate-900/10 bg-white p-7 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.18)]">
            <h1 className="text-lg font-extrabold text-[#0f172a]">تعذّر عرض الصفحة مؤقتاً</h1>
            <p className="text-xs leading-relaxed text-slate-600">
              واجه التطبيق خطأ أثناء تحميل أحد المكونات ({this.state.message}). اضغط أدناه لإعادة التشغيل.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#2563eb] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#1d4ed8]"
            >
              إعادة تحميل التطبيق
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
