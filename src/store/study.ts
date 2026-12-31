import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  type Choice,
  type ChoiceOrder,
  type ChoicePick,
  type LastMap,
  type Mode,
  buildChoiceOrders,
  drawAllSaa,
  drawClimb,
  drawDomain,
  drawDue,
  drawExamPractice,
  drawFoundation,
  drawMissed,
  drawDomainWeighted,
  drawTimed,
  drawTopic,
  drawWeighted,
  examIdForQuestionIds,
  examLength,
  hasPick,
  isCorrectPick,
  isPickComplete,
  mulberry32,
  nextAnswerRecord,
  pickList,
  questionById,
} from "@/data/engine";
import { isMultiQuestion, type DomainId, type ExamId } from "@/data/types";
import {
  capSessions,
  parseProgressExport,
  sanitizePersistedStudyState,
  type ActiveSession,
  type SessionResult,
  type Streak,
} from "./progress";

export { capSessions, sanitizePersistedStudyState, sessionExamId } from "./progress";
export type { ActiveSession, PersistedStudyState, SessionResult } from "./progress";

export const MAX_PROGRESS_IMPORT_BYTES = 2 * 1024 * 1024;
export type ImportOutcome =
  { ok: true; questions: number; sessions: number } | { ok: false; error: string };

type StudyState = {
  hydrated: boolean;
  selectedExam: ExamId;
  lastByQuestion: LastMap;
  notesByQuestion: Record<string, string>;
  sessions: SessionResult[];
  streak: Streak;
  active: ActiveSession | null;
  view: "home" | "quiz" | "results";
  resultId: string | null;
  setHydrated: () => void;
  setExam: (examId: ExamId) => void;
  setNote: (questionId: string, note: string) => void;
  openHome: () => void;
  openResult: (id: string) => void;
  resume: () => void;
  start: (
    mode: Mode,
    domain?: DomainId,
    reviewIds?: string[],
    examId?: ExamId,
    topic?: string,
  ) => void;
  pick: (choice: Choice) => void;
  reveal: () => void;
  toggleFlag: () => void;
  goTo: (index: number) => void;
  next: () => void;
  prev: () => void;
  submit: (timedOut?: boolean) => void;
  exportProgress: () => string;
  importProgress: (raw: string) => ImportOutcome;
  resetProgress: () => void;
};

const memory = new Map<string, string>();
let persistWritesEnabled = false;

const storage = {
  getItem: (key: string) => {
    if (memory.has(key)) return memory.get(key) ?? null;
    if (typeof window === "undefined") return memory.get(key) ?? null;
    try {
      return window.localStorage.getItem(key);
    } catch {
      return memory.get(key) ?? null;
    }
  },
  setItem: (key: string, value: string) => {
    if (typeof window === "undefined") {
      memory.set(key, value);
      return;
    }
    if (!persistWritesEnabled) return;
    try {
      window.localStorage.setItem(key, value);
      memory.delete(key);
    } catch {
      memory.set(key, value);
    }
  },
  removeItem: (key: string) => {
    if (typeof window === "undefined") {
      memory.delete(key);
      return;
    }
    memory.delete(key);
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage access errors in restricted browser contexts.
    }
  },
};

function dayKey(ts: number) {
  const date = new Date(ts);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function touchStreak(streak: Streak, now: number): Streak {
  const key = dayKey(now);
  if (streak.lastDay === key) return streak;
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (streak.lastDay === dayKey(yesterday.getTime())) {
    return { count: streak.count + 1, lastDay: key };
  }
  return { count: 1, lastDay: key };
}

function newSession(
  mode: Mode,
  examId: ExamId,
  questionIds: string[],
  learn: boolean,
  choiceOrders: Record<string, ChoiceOrder>,
  domain?: DomainId,
  topic?: string,
): ActiveSession {
  const timing = examLength(mode, examId);
  return {
    id: `${mode}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    examId,
    mode,
    domain,
    topic,
    learn,
    questionIds,
    choiceOrders,
    cursor: 0,
    picks: {},
    revealed: {},
    flagged: {},
    startedAt: Date.now(),
    limitMs: learn ? null : timing.limitMs,
    submitted: false,
  };
}

export const useStudy = create<StudyState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      selectedExam: "saa-c03",
      lastByQuestion: {},
      notesByQuestion: {},
      sessions: [],
      streak: { count: 0, lastDay: "" },
      active: null,
      view: "home",
      resultId: null,
      setHydrated: () => set({ hydrated: true }),
      setExam: (selectedExam) => set({ selectedExam }),
      setNote: (questionId, note) => {
        if (!questionById(questionId)) return;
        const nextNotes = { ...get().notesByQuestion };
        if (note.trim()) nextNotes[questionId] = note.slice(0, 5000);
        else delete nextNotes[questionId];
        set({ notesByQuestion: nextNotes });
      },
      openHome: () => {
        if (get().view !== "home") set({ view: "home" });
      },
      openResult: (id) => {
        if (get().view !== "results" || get().resultId !== id)
          set({ view: "results", resultId: id });
      },
      resume: () => {
        const active = get().active;
        if (active && !active.submitted && get().view !== "quiz") set({ view: "quiz" });
      },
      start: (mode, domain, reviewIds, requestedExamId, topic) => {
        const seed = Date.now() % 2147483647;
        const rng = mulberry32(seed || 1);
        const examId =
          mode === "foundation"
            ? "clf-c02"
            : (requestedExamId ??
              (mode === "review" ? examIdForQuestionIds(reviewIds ?? []) : undefined) ??
              get().selectedExam);
        let ids: string[] = [];
        let learn = true;
        if (mode === "climb" && examId === "saa-c03") ids = drawClimb(get().lastByQuestion, rng);
        if (mode === "foundation" && examId === "clf-c02") {
          ids = drawFoundation(get().lastByQuestion, rng);
        }
        if (mode === "practice") {
          ids = drawExamPractice(examId, get().lastByQuestion, rng);
        }
        if (mode === "domain" && domain)
          ids = drawDomain(domain, get().lastByQuestion, rng, examId);
        if (mode === "topic" && topic) {
          ids = drawTopic(topic, get().lastByQuestion, rng, examId, Date.now(), domain);
        }
        if (mode === "mini" && examId === "saa-c03") {
          ids = drawWeighted(20, rng);
          learn = false;
        }
        if (mode === "full" && examId === "saa-c03") {
          ids = drawWeighted(65, rng);
          learn = false;
        }
        if (mode === "full" && (examId === "clf-c02" || examId === "scs-c02")) {
          ids = drawDomainWeighted(examId, 65, rng);
          learn = false;
        }
        if (mode === "timed" && (examId === "clf-c02" || examId === "scs-c02")) {
          ids = drawTimed(examId, rng);
          learn = false;
        }
        if (mode === "all-saa" && examId === "saa-c03") ids = drawAllSaa(rng);
        if (mode === "review") {
          ids = (reviewIds ?? []).filter((id) => questionById(id));
          learn = true;
        }
        if (mode === "missed") {
          ids = drawMissed(get().lastByQuestion, rng, examId);
          learn = true;
        }
        if (mode === "due") {
          ids = drawDue(get().lastByQuestion, rng, examId);
          learn = true;
        }
        ids = ids.filter((id) => questionById(id));
        if (ids.length === 0) return;
        set({
          selectedExam: examId,
          active: newSession(mode, examId, ids, learn, buildChoiceOrders(ids, rng), domain, topic),
          view: "quiz",
        });
      },
      pick: (choice) => {
        const active = get().active;
        if (!active || active.submitted) return;
        const id = active.questionIds[active.cursor];
        if (!id || active.revealed[id]) return;
        const question = questionById(id);
        if (!question) return;
        if (isMultiQuestion(question)) {
          const current = pickList(active.picks[id]);
          let nextPick: Choice[];
          if (current.includes(choice)) {
            nextPick = current.filter((item) => item !== choice);
          } else if (current.length < question.answers.length) {
            nextPick = [...current, choice].sort((a, b) => a - b);
          } else {
            return;
          }
          set({ active: { ...active, picks: { ...active.picks, [id]: nextPick } } });
          return;
        }
        set({ active: { ...active, picks: { ...active.picks, [id]: choice } } });
      },
      reveal: () => {
        const active = get().active;
        if (!active || !active.learn || active.submitted) return;
        const id = active.questionIds[active.cursor];
        if (!id || active.revealed[id]) return;
        const question = questionById(id);
        const choice = active.picks[id];
        if (!question || choice === undefined || !isPickComplete(question, choice)) return;
        const now = Date.now();
        const prevRecord = get().lastByQuestion[id];
        set({
          active: { ...active, revealed: { ...active.revealed, [id]: true } },
          lastByQuestion: {
            ...get().lastByQuestion,
            [id]: nextAnswerRecord(prevRecord, choice, isCorrectPick(question, choice), now),
          },
          streak: touchStreak(get().streak, now),
        });
      },
      toggleFlag: () => {
        const active = get().active;
        if (!active || active.submitted) return;
        const id = active.questionIds[active.cursor];
        if (!id) return;
        set({
          active: {
            ...active,
            flagged: { ...active.flagged, [id]: !active.flagged[id] },
          },
        });
      },
      goTo: (index) => {
        const active = get().active;
        if (!active || active.submitted) return;
        if (index < 0 || index >= active.questionIds.length) return;
        set({ active: { ...active, cursor: index } });
      },
      next: () => {
        const active = get().active;
        if (!active || active.submitted) return;
        const id = active.questionIds[active.cursor];
        if (active.learn && id && !active.revealed[id]) return;
        if (active.cursor >= active.questionIds.length - 1) return;
        set({ active: { ...active, cursor: active.cursor + 1 } });
      },
      prev: () => {
        const active = get().active;
        if (!active || active.submitted) return;
        if (active.cursor === 0) return;
        set({ active: { ...active, cursor: active.cursor - 1 } });
      },
      submit: (timedOut = false) => {
        const active = get().active;
        if (!active || active.submitted) return;
        const now = Date.now();
        let correct = 0;
        const missedIds: string[] = [];
        const flaggedIds = active.questionIds.filter((id) => Boolean(active.flagged[id]));
        const picks: Record<string, ChoicePick | null> = {};
        const last = { ...get().lastByQuestion };
        for (const id of active.questionIds) {
          const question = questionById(id);
          if (!question) continue;
          const choice = active.picks[id];
          if (!hasPick(choice)) {
            picks[id] = null;
            missedIds.push(id);
            continue;
          }
          picks[id] = choice!;
          const ok = isCorrectPick(question, choice);
          if (ok) correct += 1;
          else missedIds.push(id);
          if (!(active.learn && active.revealed[id])) {
            last[id] = nextAnswerRecord(last[id], choice!, ok, now);
          }
        }
        const elapsed = now - active.startedAt;
        const result: SessionResult = {
          id: active.id,
          examId: active.examId ?? examIdForQuestionIds(active.questionIds) ?? "saa-c03",
          mode: active.mode,
          domain: active.domain,
          topic: active.topic,
          at: now,
          correct,
          total: active.questionIds.length,
          durationMs: active.limitMs ? Math.min(elapsed, active.limitMs) : elapsed,
          timedOut,
          missedIds,
          flaggedIds,
          questionIds: active.questionIds,
          picks,
        };
        set({
          lastByQuestion: last,
          sessions: capSessions([result, ...get().sessions]),
          streak: touchStreak(get().streak, now),
          active: null,
          view: "results",
          resultId: result.id,
        });
      },
      exportProgress: () => {
        const state = get();
        return JSON.stringify(
          {
            app: "meridian-saa-c03",
            version: 2,
            exportedAt: Date.now(),
            selectedExam: state.selectedExam,
            lastByQuestion: state.lastByQuestion,
            notesByQuestion: state.notesByQuestion,
            sessions: state.sessions,
            streak: state.streak,
          },
          null,
          2,
        );
      },
      importProgress: (raw) => {
        if (new TextEncoder().encode(raw).byteLength > MAX_PROGRESS_IMPORT_BYTES) {
          return { ok: false, error: "Progress files must be 2 MB or smaller." };
        }
        let parsed: unknown;
        try {
          parsed = JSON.parse(raw);
        } catch {
          return { ok: false, error: "File is not valid JSON." };
        }
        const progress = parseProgressExport(parsed);
        if (!progress.ok) return progress;

        set({
          selectedExam: progress.value.selectedExam,
          lastByQuestion: progress.value.lastByQuestion,
          notesByQuestion: progress.value.notesByQuestion,
          sessions: capSessions(progress.value.sessions),
          streak: progress.value.streak,
          active: null,
          view: "home",
          resultId: null,
        });
        return {
          ok: true,
          questions: Object.keys(progress.value.lastByQuestion).length,
          sessions: capSessions(progress.value.sessions).length,
        };
      },
      resetProgress: () =>
        set({
          selectedExam: "saa-c03",
          lastByQuestion: {},
          notesByQuestion: {},
          sessions: [],
          streak: { count: 0, lastDay: "" },
          active: null,
          view: "home",
          resultId: null,
        }),
    }),
    {
      name: "meridian-saa-c03",
      version: 1,
      skipHydration: true,
      storage: createJSONStorage(() => storage),
      partialize: (state) => ({
        selectedExam: state.selectedExam,
        lastByQuestion: state.lastByQuestion,
        notesByQuestion: state.notesByQuestion,
        sessions: state.sessions,
        streak: state.streak,
        active: state.active,
      }),
      onRehydrateStorage: () => (state) => {
        persistWritesEnabled = true;
        if (!state) {
          useStudy.getState().setHydrated();
          return;
        }
        const cleaned = sanitizePersistedStudyState(state);
        state.selectedExam = cleaned.selectedExam;
        state.lastByQuestion = cleaned.lastByQuestion;
        state.notesByQuestion = cleaned.notesByQuestion;
        state.sessions = cleaned.sessions;
        state.streak = cleaned.streak;
        state.active = cleaned.active;
        state.setHydrated();
      },
    },
  ),
);
