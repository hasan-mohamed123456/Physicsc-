/**
 * Offline-first persistence layer using IndexedDB with localStorage fallback.
 * Stores student progress, completed experiments, quiz results, Teacher Mode PDF reports,
 * and saved virtual circuit snapshots.
 */

export interface LabReport {
  id: string;
  experimentId: string;
  experimentTitle: string;
  studentName: string;
  dateIso: string;
  observations: string;
  results: string;
  conclusion: string;
  parametersSummary: string;
}

export interface QuizAttempt {
  id: string;
  chapterId: number | 'ministerial';
  score: number;
  total: number;
  dateIso: string;
}

export type CurriculumGrade = 'grade3' | 'grade6';

export interface StudentProgress {
  completedExperiments: string[];
  viewedChapters: number[];
  quizAttempts: QuizAttempt[];
  reports: LabReport[];
  solvedProblems: number;
  streakDays: number;
  lastActiveIso: string;
  studentName: string;
  curriculumGrade: CurriculumGrade;
}

const DEFAULT_PROGRESS: StudentProgress = {
  completedExperiments: [],
  viewedChapters: [1],
  quizAttempts: [],
  reports: [],
  solvedProblems: 0,
  streakDays: 1,
  lastActiveIso: new Date().toISOString(),
  studentName: 'طالب الثالث المتوسط',
  curriculumGrade: 'grade3',
};

const DB_NAME = 'physics_lab_3_db';
const DB_VERSION = 1;
const STORE_NAME = 'progress_store';
const PROGRESS_KEY = 'student_progress_v1';

function openDatabase(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadProgress(): Promise<StudentProgress> {
  try {
    const db = await openDatabase();
    if (db) {
      const value = await new Promise<StudentProgress | undefined>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(PROGRESS_KEY);
        req.onsuccess = () => resolve(req.result as StudentProgress | undefined);
        req.onerror = () => resolve(undefined);
      });
      if (value) return { ...DEFAULT_PROGRESS, ...value };
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      return { ...DEFAULT_PROGRESS, ...(JSON.parse(raw) as Partial<StudentProgress>) };
    }
  } catch {
    // Ignore storage quota / privacy errors
  }

  return { ...DEFAULT_PROGRESS };
}

export async function saveProgress(progress: StudentProgress): Promise<void> {
  const updated: StudentProgress = {
    ...progress,
    lastActiveIso: new Date().toISOString(),
  };

  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore
  }

  try {
    const db = await openDatabase();
    if (db) {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(updated, PROGRESS_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
  } catch {
    // Already persisted in localStorage
  }
}

export async function resetAllProgress(): Promise<StudentProgress> {
  const fresh = { ...DEFAULT_PROGRESS, lastActiveIso: new Date().toISOString() };
  await saveProgress(fresh);
  return fresh;
}
