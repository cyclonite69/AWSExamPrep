import {
  type AnswerRecord,
  type ChoiceOrder,
  type ChoicePick,
  type LastMap,
  type Mode,
  examIdForQuestionIds,
  examLength,
  isCorrectPick,
  isPickComplete,
  questionById,
} from "@/data/engine";
import {
  DOMAIN_IDS,
  MODES,
  examModule,
  isExamId,
  type DomainId,
  type ExamId,
  type Question,
} from "@/data/types";

const MAX_SESSIONS = 20;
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

export type Streak = { count: number; lastDay: string };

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

type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export type PersistedStudyState = {
  selectedExam: ExamId;
  lastByQuestion: LastMap;
  notesByQuestion: Record<string, string>;
  sessions: SessionResult[];
  streak: Streak;
  active: ActiveSession | null;
};

export type ImportedProgress = Omit<PersistedStudyState, "active">;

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

export function parseProgressExport(value: unknown): ParseResult<ImportedProgress> {
  if (!isRecord(value)) return { ok: false, error: "Invalid progress file format." };
  if (value.app !== "meridian-saa-c03" || (value.version !== 1 && value.version !== 2)) {
    return {
      ok: false,
      error: "This file is not a supported AWS Exam Prep progress export.",
    };
  }

  const { lastByQuestion, notesByQuestion, sessions, streak, exportedAt } = value;
  const selectedExam = value.selectedExam ?? "saa-c03";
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

  return {
    ok: true,
    value: {
      selectedExam,
      lastByQuestion: parsedLast.value,
      notesByQuestion: parsedNotes.value,
      sessions: parsedSessions.value,
      streak: parsedStreak.value,
    },
  };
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
