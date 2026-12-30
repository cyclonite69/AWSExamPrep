import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  type AnswerRecord,
  type Choice,
  type ChoiceOrder,
  type ChoicePick,
  type LastMap,
  type Mode,
  buildChoiceOrders,
  drawAllSaa,
  drawClimb,
  drawDomain,
  drawFoundation,
  drawMissed,
  drawWeighted,
  examLength,
  hasPick,
  isCorrectPick,
  isPickComplete,
  mulberry32,
  nextAnswerRecord,
  pickList,
  questionById,
} from "@/data/engine";
import { DOMAIN_IDS, isMultiQuestion, type DomainId } from "@/data/types";

const MAX_SESSIONS = 20;
const VALID_MODES = new Set<Mode>([
  "climb",
  "foundation",
  "domain",
  "mini",
  "full",
  "all-saa",
  "review",
  "missed",
]);
const VALID_DOMAINS = new Set<string>(DOMAIN_IDS);

export type SessionResult = {
  id: string;
  mode: Mode;
  domain?: DomainId;
  at: number;
  correct: number;
  total: number;
  durationMs: number;
  timedOut: boolean;
  missedIds: string[];
  flaggedIds?: string[];
  questionIds: string[];
  picks: Record<string, ChoicePick | null>;
};

export type ImportOutcome =
  { ok: true; questions: number; sessions: number } | { ok: false; error: string };

export type ActiveSession = {
  id: string;
  mode: Mode;
  domain?: DomainId;
  learn: boolean;
  questionIds: string[];
  choiceOrders?: Record<string, ChoiceOrder>;
  cursor: number;
  picks: Partial<Record<string, ChoicePick>>;
  revealed: Record<string, boolean>;
  flagged: Record<string, boolean>;
  startedAt: number;
  limitMs: number | null;
  submitted: boolean;
};

type Streak = { count: number; lastDay: string };

type StudyState = {
  hydrated: boolean;
  lastByQuestion: LastMap;
  notesByQuestion: Record<string, string>;
  sessions: SessionResult[];
  streak: Streak;
  active: ActiveSession | null;
  view: "home" | "quiz" | "results";
  resultId: string | null;
  setHydrated: () => void;
  setNote: (questionId: string, note: string) => void;
  openHome: () => void;
  openResult: (id: string) => void;
  resume: () => void;
  start: (mode: Mode, domain?: DomainId, reviewIds?: string[]) => void;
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

const storage = {
  getItem: (key: string) => {
    if (typeof window === "undefined") return memory.get(key) ?? null;
    return window.localStorage.getItem(key);
  },
  setItem: (key: string, value: string) => {
    if (typeof window === "undefined") {
      memory.set(key, value);
      return;
    }
    window.localStorage.setItem(key, value);
  },
  removeItem: (key: string) => {
    if (typeof window === "undefined") {
      memory.delete(key);
      return;
    }
    window.localStorage.removeItem(key);
  },
};

function dayKey(ts: number) {
  const date = new Date(ts);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function normalizePick(value: unknown): ChoicePick | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 5) {
    return value;
  }
  if (
    Array.isArray(value) &&
    value.every(
      (item) => typeof item === "number" && Number.isInteger(item) && item >= 0 && item <= 5,
    )
  ) {
    return value;
  }
  return null;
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
  questionIds: string[],
  learn: boolean,
  choiceOrders: Record<string, ChoiceOrder>,
  domain?: DomainId,
): ActiveSession {
  const timing = examLength(mode);
  return {
    id: `${mode}-${Date.now()}`,
    mode,
    domain,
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
      lastByQuestion: {},
      notesByQuestion: {},
      sessions: [],
      streak: { count: 0, lastDay: "" },
      active: null,
      view: "home",
      resultId: null,
      setHydrated: () => set({ hydrated: true }),
      setNote: (questionId, note) => {
        if (!questionById(questionId)) return;
        const nextNotes = { ...get().notesByQuestion };
        if (note.trim()) nextNotes[questionId] = note.slice(0, 5000);
        else delete nextNotes[questionId];
        set({ notesByQuestion: nextNotes });
      },
      openHome: () => set({ view: "home" }),
      openResult: (id) => set({ view: "results", resultId: id }),
      resume: () => {
        const active = get().active;
        if (active && !active.submitted) set({ view: "quiz" });
      },
      start: (mode, domain, reviewIds) => {
        const seed = Date.now() % 2147483647;
        const rng = mulberry32(seed || 1);
        let ids: string[] = [];
        let learn = true;
        if (mode === "climb") ids = drawClimb(get().lastByQuestion, rng);
        if (mode === "foundation") ids = drawFoundation(rng);
        if (mode === "domain" && domain) ids = drawDomain(domain, rng);
        if (mode === "mini") {
          ids = drawWeighted(20, rng);
          learn = false;
        }
        if (mode === "full") {
          ids = drawWeighted(65, rng);
          learn = false;
        }
        if (mode === "all-saa") ids = drawAllSaa(rng);
        if (mode === "review") {
          ids = (reviewIds ?? []).filter((id) => questionById(id));
          learn = true;
        }
        if (mode === "missed") {
          ids = drawMissed(get().lastByQuestion, rng);
          learn = true;
        }
        ids = ids.filter((id) => questionById(id));
        if (ids.length === 0) return;
        set({
          active: newSession(mode, ids, learn, buildChoiceOrders(ids, rng), domain),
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
        if (!active || active.learn || active.submitted) return;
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
          mode: active.mode,
          domain: active.domain,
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
          sessions: [result, ...get().sessions].slice(0, MAX_SESSIONS),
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
            version: 1,
            exportedAt: Date.now(),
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
        let parsed: unknown;
        try {
          parsed = JSON.parse(raw);
        } catch {
          return { ok: false, error: "File is not valid JSON." };
        }
        if (!parsed || typeof parsed !== "object") {
          return { ok: false, error: "Invalid progress file format." };
        }
        const data = parsed as Record<string, unknown>;
        const lastRaw = data.lastByQuestion;
        const notesRaw = data.notesByQuestion;
        const sessionsRaw = data.sessions;
        const streakRaw = data.streak;

        if (!lastRaw || typeof lastRaw !== "object" || Array.isArray(lastRaw)) {
          return { ok: false, error: "Missing question progress data." };
        }

        const nextLast: LastMap = {};
        for (const [id, entry] of Object.entries(lastRaw as Record<string, unknown>)) {
          if (!questionById(id) || !entry || typeof entry !== "object") continue;
          const rec = entry as Record<string, unknown>;
          if (typeof rec.correct !== "boolean" || typeof rec.at !== "number") continue;
          const choice = normalizePick(rec.choice);
          if (choice === null) continue;
          const clean: AnswerRecord = {
            choice,
            correct: rec.correct,
            at: rec.at,
          };
          if (typeof rec.attempts === "number" && Number.isFinite(rec.attempts)) {
            clean.attempts = rec.attempts;
          }
          if (typeof rec.streak === "number" && Number.isFinite(rec.streak)) {
            clean.streak = rec.streak;
          }
          if (typeof rec.nextDueAt === "number" && Number.isFinite(rec.nextDueAt)) {
            clean.nextDueAt = rec.nextDueAt;
          }
          nextLast[id] = clean;
        }

        const nextNotes: Record<string, string> = {};
        if (notesRaw && typeof notesRaw === "object" && !Array.isArray(notesRaw)) {
          for (const [id, note] of Object.entries(notesRaw as Record<string, unknown>)) {
            if (questionById(id) && typeof note === "string" && note.trim()) {
              nextNotes[id] = note.slice(0, 5000);
            }
          }
        }

        const nextSessions: SessionResult[] = [];
        if (Array.isArray(sessionsRaw)) {
          for (const item of sessionsRaw) {
            if (!item || typeof item !== "object") continue;
            const s = item as Record<string, unknown>;
            if (
              typeof s.id !== "string" ||
              typeof s.mode !== "string" ||
              !VALID_MODES.has(s.mode as Mode) ||
              typeof s.at !== "number" ||
              typeof s.correct !== "number" ||
              typeof s.total !== "number" ||
              typeof s.durationMs !== "number" ||
              !Array.isArray(s.questionIds)
            ) {
              continue;
            }
            const questionIds = s.questionIds.filter(
              (id): id is string => typeof id === "string" && Boolean(questionById(id)),
            );
            if (questionIds.length === 0) continue;
            const missedIds = Array.isArray(s.missedIds)
              ? s.missedIds.filter(
                  (id): id is string => typeof id === "string" && Boolean(questionById(id)),
                )
              : [];
            const flaggedIds = Array.isArray(s.flaggedIds)
              ? s.flaggedIds.filter(
                  (id): id is string => typeof id === "string" && Boolean(questionById(id)),
                )
              : [];
            const picks: Record<string, ChoicePick | null> = {};
            if (s.picks && typeof s.picks === "object" && !Array.isArray(s.picks)) {
              for (const [qid, p] of Object.entries(s.picks as Record<string, unknown>)) {
                if (!questionById(qid)) continue;
                picks[qid] = normalizePick(p);
              }
            }
            nextSessions.push({
              id: s.id,
              mode: s.mode as Mode,
              domain:
                typeof s.domain === "string" && VALID_DOMAINS.has(s.domain)
                  ? (s.domain as DomainId)
                  : undefined,
              at: s.at,
              correct: s.correct,
              total: s.total,
              durationMs: s.durationMs,
              timedOut: Boolean(s.timedOut),
              missedIds,
              flaggedIds,
              questionIds,
              picks,
            });
          }
        }

        let nextStreak: Streak = { count: 0, lastDay: "" };
        if (streakRaw && typeof streakRaw === "object") {
          const st = streakRaw as Record<string, unknown>;
          if (typeof st.count === "number" && typeof st.lastDay === "string") {
            nextStreak = { count: Math.max(0, Math.floor(st.count)), lastDay: st.lastDay };
          }
        }

        set({
          lastByQuestion: nextLast,
          notesByQuestion: nextNotes,
          sessions: nextSessions.slice(0, MAX_SESSIONS),
          streak: nextStreak,
          active: null,
          view: "home",
          resultId: null,
        });
        return {
          ok: true,
          questions: Object.keys(nextLast).length,
          sessions: Math.min(nextSessions.length, MAX_SESSIONS),
        };
      },
      resetProgress: () =>
        set({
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
        lastByQuestion: state.lastByQuestion,
        notesByQuestion: state.notesByQuestion,
        sessions: state.sessions,
        streak: state.streak,
        active: state.active,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        if (state.active) {
          const ids = state.active.questionIds.filter((id) => questionById(id));
          if (ids.length === 0 || state.active.submitted) state.active = null;
          else state.active = { ...state.active, questionIds: ids };
        }
        state.setHydrated();
      },
    },
  ),
);
