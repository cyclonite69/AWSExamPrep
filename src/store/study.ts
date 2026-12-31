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
import {
  DOMAIN_IDS,
  MODES,
  examModule,
  isExamId,
  isMultiQuestion,
  type DomainId,
  type ExamId,
  type Question,
} from "@/data/types";

const MAX_SESSIONS = 20;
export const MAX_PROGRESS_IMPORT_BYTES = 2 * 1024 * 1024;
const VALID_MODES = new Set<Mode>(MODES);
const VALID_DOMAINS = new Set<string>(DOMAIN_IDS);

export type SessionResult = {
  id: string;
  examId?: ExamId;
  mode: Mode;
  domain?: DomainId;
  topic?: string;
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

export function sessionExamId(session: SessionResult): ExamId {
  return (
    session.examId ??
    (session.mode === "climb" ? "saa-c03" : undefined) ??
    examIdForQuestionIds(session.questionIds) ??
    "saa-c03"
  );
}

export function capSessions(sessions: SessionResult[]): SessionResult[] {
  const ranked = sessions
    .map((session, index) => ({ session, index }))
    .sort((left, right) => right.session.at - left.session.at || left.index - right.index);
  const counts = new Map<ExamId, number>();
  const keep = new Set<number>();
  for (const item of ranked) {
    const examId = sessionExamId(item.session);
    const count = counts.get(examId) ?? 0;
    if (count >= MAX_SESSIONS) continue;
    counts.set(examId, count + 1);
    keep.add(item.index);
  }
  return sessions.filter((_, index) => keep.has(index));
}

export type ImportOutcome =
  { ok: true; questions: number; sessions: number } | { ok: false; error: string };

export type ActiveSession = {
  id: string;
  examId?: ExamId;
  mode: Mode;
  domain?: DomainId;
  topic?: string;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeQuestionPick(question: Question, value: unknown): ChoicePick | null {
  const pick = normalizePick(value);
  if (pick === null) return null;
  const choices = Array.isArray(pick) ? pick : [pick];
  if (
    choices.some((choice) => choice >= question.choices.length) ||
    new Set(choices).size !== choices.length ||
    !isPickComplete(question, pick)
  ) {
    return null;
  }
  return pick;
}

function isDayKey(value: string) {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const daysInMonth = new Date(year, month, 0).getDate();
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth;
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

type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export type PersistedStudyState = {
  selectedExam: ExamId;
  lastByQuestion: LastMap;
  notesByQuestion: Record<string, string>;
  sessions: SessionResult[];
  streak: Streak;
  active: ActiveSession | null;
};

function parseAnswerRecord(id: string, entry: unknown): ParseResult<AnswerRecord | null> {
  const question = questionById(id);
  if (!question) return { ok: true, value: null };
  if (!isRecord(entry)) {
    return { ok: false, error: `Progress for ${id} is malformed.` };
  }
  const choice = normalizeQuestionPick(question, entry.choice);
  if (
    choice === null ||
    typeof entry.correct !== "boolean" ||
    typeof entry.at !== "number" ||
    !Number.isFinite(entry.at) ||
    entry.at < 0
  ) {
    return { ok: false, error: `Progress for ${id} is invalid.` };
  }
  const correct = isCorrectPick(question, choice);
  if (entry.correct !== correct) {
    return { ok: false, error: `Progress for ${id} does not match its answer.` };
  }
  const clean: AnswerRecord = {
    choice,
    correct,
    at: entry.at,
  };
  if (entry.attempts !== undefined) {
    if (!Number.isSafeInteger(entry.attempts) || (entry.attempts as number) < 1) {
      return { ok: false, error: `Attempt count for ${id} is invalid.` };
    }
    clean.attempts = entry.attempts as number;
  }
  if (entry.streak !== undefined) {
    if (!Number.isSafeInteger(entry.streak) || (entry.streak as number) < 0) {
      return { ok: false, error: `Review streak for ${id} is invalid.` };
    }
    clean.streak = entry.streak as number;
  }
  if (entry.nextDueAt !== undefined) {
    if (
      typeof entry.nextDueAt !== "number" ||
      !Number.isFinite(entry.nextDueAt) ||
      entry.nextDueAt < 0
    ) {
      return { ok: false, error: `Review date for ${id} is invalid.` };
    }
    clean.nextDueAt = entry.nextDueAt;
  }
  return { ok: true, value: clean };
}

function parseLastMap(value: unknown): ParseResult<LastMap> {
  if (!isRecord(value)) {
    return { ok: false, error: "Progress export data is incomplete or malformed." };
  }
  const nextLast: LastMap = {};
  for (const [id, entry] of Object.entries(value)) {
    const parsed = parseAnswerRecord(id, entry);
    if (!parsed.ok) return parsed;
    if (parsed.value) nextLast[id] = parsed.value;
  }
  return { ok: true, value: nextLast };
}

function parseNotes(value: unknown): ParseResult<Record<string, string>> {
  if (!isRecord(value)) {
    return { ok: false, error: "Progress export data is incomplete or malformed." };
  }
  const nextNotes: Record<string, string> = {};
  for (const [id, note] of Object.entries(value)) {
    if (!questionById(id)) continue;
    if (typeof note !== "string") {
      return { ok: false, error: `Personal note for ${id} is invalid.` };
    }
    if (note.trim()) nextNotes[id] = note.slice(0, 5000);
  }
  return { ok: true, value: nextNotes };
}

function parseSession(item: unknown): ParseResult<SessionResult> {
  if (!isRecord(item)) return { ok: false, error: "A saved session is malformed." };
  const s = item;
  if (
    typeof s.id !== "string" ||
    !s.id.trim() ||
    s.id.length > 128 ||
    typeof s.mode !== "string" ||
    !VALID_MODES.has(s.mode as Mode) ||
    (s.examId !== undefined && !isExamId(s.examId)) ||
    (s.topic !== undefined &&
      (typeof s.topic !== "string" || !s.topic.trim() || s.topic.length > 200)) ||
    typeof s.at !== "number" ||
    !Number.isFinite(s.at) ||
    s.at < 0 ||
    !Number.isSafeInteger(s.correct) ||
    !Number.isSafeInteger(s.total) ||
    (s.total as number) < 1 ||
    (s.correct as number) < 0 ||
    (s.correct as number) > (s.total as number) ||
    typeof s.durationMs !== "number" ||
    !Number.isFinite(s.durationMs) ||
    s.durationMs < 0 ||
    typeof s.timedOut !== "boolean" ||
    !Array.isArray(s.questionIds) ||
    s.questionIds.length !== s.total ||
    !Array.isArray(s.missedIds) ||
    (s.flaggedIds !== undefined && !Array.isArray(s.flaggedIds)) ||
    !isRecord(s.picks)
  ) {
    return { ok: false, error: "A saved session contains invalid values." };
  }

  const questionIds = s.questionIds as unknown[];
  if (
    questionIds.some((id) => typeof id !== "string" || !questionById(id)) ||
    new Set(questionIds).size !== questionIds.length
  ) {
    return { ok: false, error: "A saved session references invalid questions." };
  }
  const validIds = new Set(questionIds as string[]);
  if (
    s.mode === "topic" &&
    (typeof s.topic !== "string" ||
      (questionIds as string[]).some(
        (id) =>
          questionById(id)?.topic !== s.topic ||
          (s.domain !== undefined && questionById(id)?.domain !== s.domain),
      ))
  ) {
    return { ok: false, error: "A saved topic drill contains unrelated questions." };
  }
  const normalizeIdList = (ids: unknown): string[] | null => {
    if (!Array.isArray(ids)) return null;
    if (ids.some((id) => typeof id !== "string" || !validIds.has(id))) return null;
    return [...new Set(ids as string[])];
  };
  const missedIds = normalizeIdList(s.missedIds);
  const flaggedIds = normalizeIdList(s.flaggedIds ?? []);
  if (!missedIds || !flaggedIds) {
    return { ok: false, error: "A saved session contains invalid question markers." };
  }
  const picks: Record<string, ChoicePick | null> = {};
  for (const [qid, value] of Object.entries(s.picks)) {
    if (!validIds.has(qid)) {
      return { ok: false, error: "A saved session contains an unrelated answer." };
    }
    if (value === null) {
      picks[qid] = null;
      continue;
    }
    const question = questionById(qid);
    const pick = question ? normalizeQuestionPick(question, value) : null;
    if (pick === null) return { ok: false, error: `Saved answer for ${qid} is invalid.` };
    picks[qid] = pick;
  }
  const computedCorrect = (questionIds as string[]).filter((qid) => {
    const question = questionById(qid);
    return question && isCorrectPick(question, picks[qid]);
  }).length;
  const computedMissed = (questionIds as string[]).filter((qid) => {
    const question = questionById(qid);
    return !question || !isCorrectPick(question, picks[qid]);
  });
  if (
    computedCorrect !== s.correct ||
    computedMissed.length !== missedIds.length ||
    computedMissed.some((id) => !missedIds.includes(id))
  ) {
    return { ok: false, error: "A saved session score does not match its answers." };
  }
  let domain: DomainId | undefined;
  if (s.domain !== undefined) {
    if (typeof s.domain !== "string" || !VALID_DOMAINS.has(s.domain)) {
      return { ok: false, error: "A saved session has an invalid domain." };
    }
    domain = s.domain as DomainId;
  }
  return {
    ok: true,
    value: {
      id: s.id,
      examId:
        (isExamId(s.examId) ? s.examId : undefined) ??
        (s.mode === "climb"
          ? "saa-c03"
          : (examIdForQuestionIds(questionIds as string[]) ?? "saa-c03")),
      mode: s.mode as Mode,
      domain,
      topic: typeof s.topic === "string" ? s.topic : undefined,
      at: s.at,
      correct: s.correct as number,
      total: s.total as number,
      durationMs: s.durationMs,
      timedOut: s.timedOut,
      missedIds,
      flaggedIds,
      questionIds: questionIds as string[],
      picks,
    },
  };
}

function parseSessions(value: unknown): ParseResult<SessionResult[]> {
  if (!Array.isArray(value)) {
    return { ok: false, error: "Progress export data is incomplete or malformed." };
  }
  if (value.length > 100) {
    return { ok: false, error: "Progress export contains too many session records." };
  }
  const nextSessions: SessionResult[] = [];
  const seenIds = new Set<string>();
  for (const item of value) {
    const parsed = parseSession(item);
    if (!parsed.ok) return parsed;
    if (seenIds.has(parsed.value.id)) {
      return { ok: false, error: "Progress export contains duplicate session IDs." };
    }
    seenIds.add(parsed.value.id);
    nextSessions.push(parsed.value);
  }
  return { ok: true, value: nextSessions };
}

function parseStreak(value: unknown): ParseResult<Streak> {
  if (!isRecord(value)) {
    return { ok: false, error: "Progress export data is incomplete or malformed." };
  }
  if (
    !Number.isSafeInteger(value.count) ||
    (value.count as number) < 0 ||
    (value.count as number) > 1_000_000 ||
    typeof value.lastDay !== "string" ||
    !((value.lastDay === "" && value.count === 0) || isDayKey(value.lastDay))
  ) {
    return { ok: false, error: "Study streak data is invalid." };
  }
  return { ok: true, value: { count: value.count as number, lastDay: value.lastDay } };
}

function sanitizeChoiceOrders(
  value: unknown,
  questionIds: string[],
): Record<string, ChoiceOrder> | undefined {
  if (!isRecord(value)) return undefined;
  const orders: Record<string, ChoiceOrder> = {};
  for (const id of questionIds) {
    const order = value[id];
    const question = questionById(id);
    if (!question || !Array.isArray(order) || order.length !== question.choices.length) continue;
    if (
      order.some(
        (choice) =>
          typeof choice !== "number" ||
          !Number.isInteger(choice) ||
          choice < 0 ||
          choice >= question.choices.length,
      ) ||
      new Set(order).size !== order.length
    ) {
      continue;
    }
    orders[id] = order as ChoiceOrder;
  }
  return Object.keys(orders).length > 0 ? orders : undefined;
}

function sanitizeActiveSession(value: unknown): ActiveSession | null {
  if (!isRecord(value) || value.submitted === true) return null;
  if (typeof value.mode !== "string" || !VALID_MODES.has(value.mode as Mode)) return null;
  if (!Array.isArray(value.questionIds)) return null;
  const questionIds = [
    ...new Set(
      value.questionIds.filter(
        (id): id is string => typeof id === "string" && Boolean(questionById(id)),
      ),
    ),
  ];
  if (questionIds.length === 0) return null;
  const validIds = new Set(questionIds);
  const picks: Partial<Record<string, ChoicePick>> = {};
  if (isRecord(value.picks)) {
    for (const [id, pick] of Object.entries(value.picks)) {
      if (!validIds.has(id)) continue;
      const question = questionById(id);
      const clean = question ? normalizeQuestionPick(question, pick) : null;
      if (clean !== null) picks[id] = clean;
    }
  }
  const revealed: Record<string, boolean> = {};
  const flagged: Record<string, boolean> = {};
  if (isRecord(value.revealed)) {
    for (const id of questionIds) {
      if (value.revealed[id] === true) revealed[id] = true;
    }
  }
  if (isRecord(value.flagged)) {
    for (const id of questionIds) {
      if (value.flagged[id] === true) flagged[id] = true;
    }
  }
  const cursor =
    typeof value.cursor === "number" && Number.isInteger(value.cursor)
      ? Math.min(Math.max(value.cursor, 0), questionIds.length - 1)
      : 0;
  const mode = value.mode as Mode;
  const examId =
    (isExamId(value.examId) ? value.examId : undefined) ??
    (mode === "climb" ? "saa-c03" : (examIdForQuestionIds(questionIds) ?? "saa-c03"));
  if (!examModule(examId).modes.includes(mode)) return null;
  const examMode = mode === "mini" || mode === "full" || mode === "timed";
  const learn = typeof value.learn === "boolean" ? value.learn : !examMode;
  const timing = examLength(mode, examId);
  return {
    id:
      typeof value.id === "string" && value.id.trim() ? value.id.slice(0, 128) : `${mode}-restored`,
    examId,
    mode,
    domain:
      typeof value.domain === "string" && VALID_DOMAINS.has(value.domain)
        ? (value.domain as DomainId)
        : undefined,
    topic: typeof value.topic === "string" && value.topic.trim() ? value.topic : undefined,
    learn,
    questionIds,
    choiceOrders: sanitizeChoiceOrders(value.choiceOrders, questionIds),
    cursor,
    picks,
    revealed,
    flagged,
    startedAt:
      typeof value.startedAt === "number" &&
      Number.isFinite(value.startedAt) &&
      value.startedAt >= 0
        ? value.startedAt
        : Date.now(),
    limitMs: learn ? null : timing.limitMs,
    submitted: false,
  };
}

export function sanitizePersistedStudyState(value: unknown): PersistedStudyState {
  const source = isRecord(value) ? value : {};
  const lastByQuestion: LastMap = {};
  if (isRecord(source.lastByQuestion)) {
    for (const [id, entry] of Object.entries(source.lastByQuestion)) {
      const parsed = parseAnswerRecord(id, entry);
      if (parsed.ok && parsed.value) lastByQuestion[id] = parsed.value;
    }
  }
  const notesByQuestion: Record<string, string> = {};
  if (isRecord(source.notesByQuestion)) {
    for (const [id, note] of Object.entries(source.notesByQuestion)) {
      if (questionById(id) && typeof note === "string" && note.trim()) {
        notesByQuestion[id] = note.slice(0, 5000);
      }
    }
  }
  const sessions: SessionResult[] = [];
  const seenSessionIds = new Set<string>();
  if (Array.isArray(source.sessions)) {
    for (const item of source.sessions) {
      const parsed = parseSession(item);
      if (parsed.ok && !seenSessionIds.has(parsed.value.id)) {
        seenSessionIds.add(parsed.value.id);
        sessions.push(parsed.value);
      }
    }
  }
  const streak = parseStreak(source.streak);
  return {
    selectedExam: isExamId(source.selectedExam) ? source.selectedExam : "saa-c03",
    lastByQuestion,
    notesByQuestion,
    sessions: capSessions(sessions),
    streak: streak.ok ? streak.value : { count: 0, lastDay: "" },
    active: sanitizeActiveSession(source.active),
  };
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
        if (!isRecord(parsed)) {
          return { ok: false, error: "Invalid progress file format." };
        }
        if (parsed.app !== "meridian-saa-c03" || (parsed.version !== 1 && parsed.version !== 2)) {
          return {
            ok: false,
            error: "This file is not a supported AWS Exam Prep progress export.",
          };
        }

        const { lastByQuestion, notesByQuestion, sessions, streak, exportedAt } = parsed;
        const selectedExam = parsed.selectedExam ?? "saa-c03";
        if (
          !isRecord(lastByQuestion) ||
          !isRecord(notesByQuestion) ||
          !Array.isArray(sessions) ||
          !isRecord(streak) ||
          typeof exportedAt !== "number" ||
          !Number.isFinite(exportedAt) ||
          exportedAt < 0 ||
          !isExamId(selectedExam)
        ) {
          return { ok: false, error: "Progress export data is incomplete or malformed." };
        }

        const parsedLast = parseLastMap(lastByQuestion);
        if (!parsedLast.ok) return parsedLast;
        const parsedNotes = parseNotes(notesByQuestion);
        if (!parsedNotes.ok) return parsedNotes;
        const parsedSessions = parseSessions(sessions);
        if (!parsedSessions.ok) return parsedSessions;
        const parsedStreak = parseStreak(streak);
        if (!parsedStreak.ok) return parsedStreak;
        const nextLast = parsedLast.value;
        const nextNotes = parsedNotes.value;
        const nextSessions = parsedSessions.value;
        const nextStreak = parsedStreak.value;

        set({
          selectedExam,
          lastByQuestion: nextLast,
          notesByQuestion: nextNotes,
          sessions: capSessions(nextSessions),
          streak: nextStreak,
          active: null,
          view: "home",
          resultId: null,
        });
        return {
          ok: true,
          questions: Object.keys(nextLast).length,
          sessions: capSessions(nextSessions).length,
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
