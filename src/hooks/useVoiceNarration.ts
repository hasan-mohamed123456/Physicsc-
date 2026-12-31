import { useCallback, useEffect, useRef, useState } from 'react';
import { isPackagedNativeApp, resolveApiUrl } from '../services/api';

export type NarrationEngine = 'ai' | 'browser' | 'native';

interface CapacitorTtsPlugin {
  speak: (options: {
    text: string;
    lang?: string;
    rate?: number;
    pitch?: number;
    volume?: number;
  }) => Promise<void>;
  stop: () => Promise<void>;
}

function getCapacitorTts(): CapacitorTtsPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as unknown as { Capacitor?: { Plugins?: { TextToSpeech?: CapacitorTtsPlugin } } }).Capacitor;
  const plugin = cap?.Plugins?.TextToSpeech;
  return plugin && typeof plugin.speak === 'function' ? plugin : null;
}


function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/mpeg' });
  return URL.createObjectURL(blob);
}

const audioBlobCache = new Map<string, { url: string; mimeType: string }>();

export function useVoiceNarration() {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const cleanupAudio = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
      audioRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    cleanupAudio();
    const nativeTts = getCapacitorTts();
    if (nativeTts) {
      void nativeTts.stop().catch(() => {});
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser speech cancel errors
      }
    }
    setSpeakingId(null);
    setLoadingId(null);
  }, [cleanupAudio]);

  useEffect(() => () => stop(), [stop]);

  const speakNative = useCallback(
    async (id: string, text: string): Promise<boolean> => {
      const nativeTts = getCapacitorTts();
      if (!nativeTts) return false;
      try {
        setError(null);
        setSpeakingId(id);
        await nativeTts.speak({
          text: text.slice(0, 650),
          lang: 'ar-SA',
          rate: 0.95,
          pitch: 1.0,
          volume: 1.0,
        });
        setSpeakingId(null);
        return true;
      } catch {
        setSpeakingId(null);
        return false;
      }
    },
    []
  );

  const speakBrowser = useCallback(
    (id: string, text: string): boolean => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return false;
      }
      try {
        const synth = window.speechSynthesis;
        synth.cancel();
        synth.resume();
        const utter = new SpeechSynthesisUtterance(text.slice(0, 650));
        utter.lang = 'ar-SA';
        utter.rate = 0.95;

        const pickArabicVoice = () => {
          const voices = synth.getVoices();
          return voices.find((v) => v.lang.toLowerCase().startsWith('ar')) || null;
        };

        const arVoice = pickArabicVoice();
        if (arVoice) utter.voice = arVoice;

        utter.onstart = () => setSpeakingId(id);
        utter.onend = () => setSpeakingId(null);
        utter.onerror = () => {
          setSpeakingId(null);
        };

        setSpeakingId(id);
        synth.speak(utter);
        return true;
      } catch {
        setSpeakingId(null);
        return false;
      }
    },
    []
  );

  const speakAi = useCallback(
    async (id: string, text: string) => {
      const trimmed = text.trim().slice(0, 620);
      if (!trimmed) return;

      stop();
      setError(null);
      setNotice(null);

      // Installed APK/EXE without a configured external API base -> go straight to native/local Arabic voice!
      const customBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
      if (isPackagedNativeApp() && !customBase) {
        if (getCapacitorTts()) {
          const ok = await speakNative(id, trimmed);
          if (ok) return;
        }
        if (speakBrowser(id, trimmed)) {
          setNotice('يعمل الشرح الصوتي بقارئ الجهاز المحلي.');
          return;
        }
        setError('تعذّر تشغيل الصوت داخل النسخة المثبتة. تأكد من تفعيل صوت اللغة العربية في إعدادات الجهاز.');
        return;
      }

      // Instant replay from in-memory MP3 cache
      const cached = audioBlobCache.get(trimmed);
      if (cached) {
        const audio = new Audio(cached.url);
        audio.setAttribute('playsinline', 'true');
        audioRef.current = audio;
        audio.onended = () => {
          cleanupAudio();
          setSpeakingId(null);
        };
        audio.onerror = () => {
          cleanupAudio();
          audioBlobCache.delete(trimmed);
          setSpeakingId(null);
          if (!speakBrowser(id, trimmed)) {
            setError('تعذّر تشغيل الملف الصوتي على هذا الجهاز.');
          }
        };
        setSpeakingId(id);
        try {
          await audio.play();
          return;
        } catch {
          cleanupAudio();
          setSpeakingId(null);
          if (speakBrowser(id, trimmed)) {
            setNotice('تم التحويل تلقائياً لقارئ الجهاز المحلي.');
            return;
          }
        }
      }

      setLoadingId(id);

      // Synchronously allocate Audio inside the user gesture for mobile autoplay compatibility
      const audio = new Audio();
      audio.setAttribute('playsinline', 'true');
      audioRef.current = audio;

      const controller = new AbortController();
      abortRef.current = controller;
      const timer = window.setTimeout(() => controller.abort(), 16000);

      try {
        const res = await fetch(resolveApiUrl('/api/tts'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: trimmed }),
          signal: controller.signal,
        });
        window.clearTimeout(timer);

        const contentType = res.headers.get('content-type') || '';
        const data = contentType.includes('application/json')
          ? ((await res.json().catch(() => ({}))) as {
              audioBase64?: string;
              mimeType?: string;
              error?: string;
            })
          : {};

        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || 'cloud_tts_unavailable');
        }

        const mime = data.mimeType || 'audio/mpeg';
        const url = base64ToBlobUrl(data.audioBase64, mime);
        audioBlobCache.set(trimmed, { url, mimeType: mime });

        audio.src = url;
        audio.onended = () => {
          cleanupAudio();
          setSpeakingId(null);
        };
        audio.onerror = () => {
          cleanupAudio();
          setSpeakingId(null);
          void (async () => {
            if (getCapacitorTts() && (await speakNative(id, trimmed))) return;
            if (speakBrowser(id, trimmed)) {
              setNotice('تم التحويل تلقائياً لقارئ الجهاز المحلي.');
            } else {
              setError('تعذّر تشغيل الصوت على هذا الجهاز.');
            }
          })();
        };

        setLoadingId(null);
        setSpeakingId(id);
        await audio.play();
      } catch {
        window.clearTimeout(timer);
        cleanupAudio();
        setLoadingId(null);

        // Smooth offline / native / browser Arabic fallback
        if (getCapacitorTts()) {
          const nativeOk = await speakNative(id, trimmed);
          if (nativeOk) {
            setNotice('تم تشغيل الشرح الصوتي بقارئ الجهاز المحلي.');
            return;
          }
        }
        if (speakBrowser(id, trimmed)) {
          setNotice('يعمل الشرح الصوتي الآن بقارئ الجهاز المحلي.');
          return;
        }
        setSpeakingId(null);
        setError('تعذّر تشغيل الشرح الصوتي. تحقق من اتصال الإنترنت أو فعّل صوت العربية في إعدادات جهازك.');
      }
    },
    [stop, cleanupAudio, speakNative, speakBrowser]
  );

  return {
    speakingId,
    loadingId,
    error,
    notice,
    clearError: () => {
      setError(null);
      setNotice(null);
    },
    speakAi,
    speakBrowser: (id: string, text: string) => {
      stop();
      setError(null);
      setNotice(null);
      if (getCapacitorTts()) {
        void speakNative(id, text);
        return true;
      }
      const ok = speakBrowser(id, text);
      if (!ok) {
        setError('المتصفح الحالي لا يدعم القراءة الصوتية المحلية.');
      }
      return ok;
    },
    stop,
  };
}
