import { QUESTION_MAP, QUESTIONS } from "./questions";
import {
  DOMAINS,
  PASS_BENCHMARK,
  PILLARS,
  answerIndices,
  isMultiQuestion,
  type DomainId,
  type Pillar,
  type Question,
} from "./types";

export type Mode =
  "climb" | "foundation" | "domain" | "mini" | "full" | "all-saa" | "review" | "missed";

export type Choice = number;

export type ChoicePick = Choice | Choice[];

export type ChoiceOrder = Choice[];

export function identityChoiceOrder(length: number): ChoiceOrder {
  return Array.from({ length }, (_, index) => index);
}

export function buildChoiceOrders(
  questionIds: readonly string[],
  rng: () => number,
): Record<string, ChoiceOrder> {
  const orders: Record<string, ChoiceOrder> = {};
  for (const id of questionIds) {
    const question = questionById(id);
    const length = question?.choices.length ?? 4;
    orders[id] = shuffle(identityChoiceOrder(length), rng);
  }
  return orders;
}

export function pickList(pick: ChoicePick | null | undefined): Choice[] {
  if (pick == null) return [];
  return Array.isArray(pick) ? pick : [pick];
}

export function hasPick(pick: ChoicePick | null | undefined): boolean {
  return pickList(pick).length > 0;
}

export function isPickComplete(question: Question, pick: ChoicePick | null | undefined): boolean {
  if (isMultiQuestion(question)) {
    return pickList(pick).length === question.answers.length;
  }
  return pickList(pick).length === 1;
}

export function isCorrectPick(question: Question, pick: ChoicePick | null | undefined): boolean {
  const chosen = [...new Set(pickList(pick))].sort((a, b) => a - b);
  const expected = [...answerIndices(question)].sort((a, b) => a - b);
  if (chosen.length !== expected.length) return false;
  return expected.every((value, index) => chosen[index] === value);
}

export type AnswerRecord = {
  choice: ChoicePick;
  correct: boolean;
  at: number;
  attempts?: number;
  streak?: number;
  nextDueAt?: number;
};

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const REVIEW_INTERVAL_DAYS = [1, 3, 7, 14, 30] as const;

export function nextAnswerRecord(
  previous: AnswerRecord | undefined,
  choice: ChoicePick,
  correct: boolean,
  now: number,
): AnswerRecord {
  const attempts = (previous?.attempts ?? (previous ? 1 : 0)) + 1;
  if (!correct) {
    return { choice, correct: false, at: now, attempts, streak: 0, nextDueAt: now };
  }
  const streak = (previous?.streak ?? (previous?.correct ? 1 : 0)) + 1;
  const days = REVIEW_INTERVAL_DAYS[Math.min(streak - 1, REVIEW_INTERVAL_DAYS.length - 1)] ?? 30;
  return { choice, correct: true, at: now, attempts, streak, nextDueAt: now + days * DAY_MS };
}

export function isDueForReview(record: AnswerRecord | undefined, now: number): boolean {
  if (!record) return false;
  if (!record.correct) return true;
  if (record.nextDueAt != null) return now >= record.nextDueAt;
  return now >= record.at + DAY_MS;
}

export function dueQuestionIds(last: LastMap, now: number): string[] {
  return QUESTIONS.filter((q) => isDueForReview(last[q.id], now)).map((q) => q.id);
}

export function modeLabel(mode: Mode, domain?: DomainId): string {
  if (mode === "climb") return "Climb";
  if (mode === "foundation") return "Foundations";
  if (mode === "mini") return "Mini exam";
  if (mode === "full") return "Full mock";
  if (mode === "all-saa") return "All SAA";
  if (mode === "review") return "Review";
  if (mode === "missed") return "Missed bank";
  if (mode === "domain" && domain) {
    return DOMAINS.find((item) => item.id === domain)?.name ?? "Domain drill";
  }
  return "Drill";
}

export type LastMap = Record<string, AnswerRecord>;

const MINI_COUNT = 20;
const FULL_COUNT = 65;
const MINI_MS = 40 * 60 * 1000;
const FULL_MS = 130 * 60 * 1000;
const CLIMB_COUNT = 10;

export function examLength(mode: Mode): { count: number; limitMs: number | null } {
  if (mode === "mini") return { count: MINI_COUNT, limitMs: MINI_MS };
  if (mode === "full") return { count: FULL_COUNT, limitMs: FULL_MS };
  return { count: 0, limitMs: null };
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const swap = copy[i];
    copy[i] = copy[j]!;
    copy[j] = swap!;
  }
  return copy;
}

export function saaPool(): Question[] {
  return QUESTIONS.filter((q) => q.level !== "foundation");
}

export function allocatePillarCounts(count: number): Record<Pillar, number> {
  const rows = PILLARS.map((p) => ({
    id: p.id,
    exact: count * p.weight,
    n: Math.floor(count * p.weight),
  }));
  let left = count - rows.reduce((sum, row) => sum + row.n, 0);
  const byRemainder = [...rows].sort((a, b) => b.exact - b.n - (a.exact - a.n));
  for (const row of byRemainder) {
    if (left <= 0) break;
    row.n += 1;
    left -= 1;
  }
  return {
    secure: rows.find((r) => r.id === "secure")?.n ?? 0,
    resilient: rows.find((r) => r.id === "resilient")?.n ?? 0,
    performant: rows.find((r) => r.id === "performant")?.n ?? 0,
    cost: rows.find((r) => r.id === "cost")?.n ?? 0,
  };
}

export function drawWeighted(count: number, rng: () => number): string[] {
  const pool = saaPool();
  const targets = allocatePillarCounts(count);
  const used = new Set<string>();
  const picked: Question[] = [];
  for (const pillar of PILLARS) {
    const bucket = shuffle(
      pool.filter((q) => q.pillar === pillar.id),
      rng,
    );
    for (const question of bucket) {
      if (picked.filter((q) => q.pillar === pillar.id).length >= targets[pillar.id]) break;
      picked.push(question);
      used.add(question.id);
    }
  }
  if (picked.length < count) {
    for (const question of shuffle(
      pool.filter((q) => !used.has(q.id)),
      rng,
    )) {
      if (picked.length >= count) break;
      picked.push(question);
    }
  }
  return shuffle(picked, rng)
    .slice(0, count)
    .map((q) => q.id);
}

export function drawAllSaa(rng: () => number): string[] {
  return shuffle(saaPool(), rng).map((question) => question.id);
}

export type DomainStat = {
  id: DomainId;
  total: number;
  seen: number;
  correct: number;
  accuracy: number;
  credit: number;
};

export function domainStat(id: DomainId, last: LastMap): DomainStat {
  const questions = QUESTIONS.filter((q) => q.domain === id);
  const seen = questions.filter((q) => last[q.id]);
  const correct = seen.filter((q) => last[q.id]?.correct).length;
  const accuracy = seen.length ? correct / seen.length : 0;
  const credit = accuracy * Math.min(1, seen.length / 6);
  return { id, total: questions.length, seen: seen.length, correct, accuracy, credit };
}

export function readiness(last: LastMap): number | null {
  const stats = DOMAINS.filter((d) => d.saa).map((d) => domainStat(d.id, last));
  const seen = stats.reduce((sum, stat) => sum + stat.seen, 0);
  if (seen === 0) return null;
  return stats.reduce((sum, stat) => sum + stat.credit, 0) / stats.length;
}

export type ClimbFocus = {
  phase: "foundation" | "domains";
  reason: string;
  seen: number;
  accuracy: number;
};

export function climbFocus(last: LastMap): ClimbFocus {
  const foundation = QUESTIONS.filter((q) => q.domain === "foundations");
  const seen = foundation.filter((q) => last[q.id]);
  const correct = seen.filter((q) => last[q.id]?.correct).length;
  const accuracy = seen.length ? correct / seen.length : 0;
  if (seen.length < 8 || (seen.length > 0 && accuracy < 0.75)) {
    if (seen.length < 8) {
      return {
        phase: "foundation",
        seen: seen.length,
        accuracy,
        reason: `Cloud Practitioner foundations first — ${seen.length} of 8 to open the associate climb.`,
      };
    }
    return {
      phase: "foundation",
      seen: seen.length,
      accuracy,
      reason: `Foundation accuracy is ${Math.round(accuracy * 100)}%. Reach 75% before the scenario sets.`,
    };
  }
  const ranked = DOMAINS.filter((d) => d.saa)
    .map((d) => ({ meta: d, stat: domainStat(d.id, last) }))
    .sort((a, b) => a.stat.credit - b.stat.credit || a.stat.seen - b.stat.seen);
  const names = ranked.slice(0, 3).map((row) => row.meta.short);
  return {
    phase: "domains",
    seen: seen.length,
    accuracy,
    reason: `Next pressure: ${names.join(", ")}.`,
  };
}

export function drawClimb(last: LastMap, rng: () => number, now = Date.now()): string[] {
  const focus = climbFocus(last);
  if (focus.phase === "foundation") {
    const foundation = QUESTIONS.filter((q) => q.domain === "foundations");
    const wrong = shuffle(
      foundation.filter((q) => last[q.id] && !last[q.id]?.correct),
      rng,
    );
    const unseen = shuffle(
      foundation.filter((q) => !last[q.id]),
      rng,
    );
    const due = shuffle(
      foundation.filter((q) => last[q.id]?.correct && isDueForReview(last[q.id], now)),
      rng,
    );
    const known = shuffle(
      foundation.filter((q) => last[q.id]?.correct && !isDueForReview(last[q.id], now)),
      rng,
    );
    return [...wrong, ...unseen, ...due, ...known].slice(0, CLIMB_COUNT).map((q) => q.id);
  }
  const ranked = DOMAINS.filter((d) => d.saa)
    .map((d) => ({ id: d.id, stat: domainStat(d.id, last) }))
    .sort((a, b) => a.stat.credit - b.stat.credit || a.stat.seen - b.stat.seen);
  const counts = [4, 3, 3];
  const chosen: Question[] = [];
  ranked.slice(0, 3).forEach((row, index) => {
    const questions = QUESTIONS.filter((q) => q.domain === row.id);
    const preferExam = row.stat.accuracy >= 0.8 && row.stat.seen >= 6;
    const wrong = shuffle(
      questions.filter((q) => last[q.id] && !last[q.id]?.correct),
      rng,
    );
    const unseen = shuffle(
      questions.filter((q) => !last[q.id]),
      rng,
    );
    const unseenExam = unseen.filter((q) => q.level === "exam");
    const unseenCore = unseen.filter((q) => q.level !== "exam");
    const due = shuffle(
      questions.filter((q) => last[q.id]?.correct && isDueForReview(last[q.id], now)),
      rng,
    );
    const known = shuffle(
      questions.filter((q) => last[q.id]?.correct && !isDueForReview(last[q.id], now)),
      rng,
    );
    const ordered = preferExam
      ? [...wrong, ...unseenExam, ...unseenCore, ...due, ...known]
      : [...wrong, ...unseenCore, ...unseenExam, ...due, ...known];
    const take: Question[] = [];
    for (const question of ordered) {
      if (take.length >= (counts[index] ?? 0)) break;
      if (chosen.some((item) => item.id === question.id)) continue;
      take.push(question);
    }
    chosen.push(...take);
  });
  return shuffle(chosen, rng)
    .slice(0, CLIMB_COUNT)
    .map((q) => q.id);
}

export function drawDomain(id: DomainId, rng: () => number): string[] {
  return shuffle(
    QUESTIONS.filter((q) => q.domain === id),
    rng,
  ).map((q) => q.id);
}

export function drawFoundation(rng: () => number): string[] {
  return shuffle(
    QUESTIONS.filter((q) => q.level === "foundation"),
    rng,
  ).map((q) => q.id);
}

export function missedQuestionIds(last: LastMap): string[] {
  return QUESTIONS.filter((q) => last[q.id] && !last[q.id]?.correct).map((q) => q.id);
}

export function drawMissed(last: LastMap, rng: () => number): string[] {
  return shuffle(missedQuestionIds(last), rng);
}

export function questionById(id: string): Question | undefined {
  return QUESTION_MAP.get(id);
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  if (hours > 0) return `${hours}:${mm}:${ss}`;
  return `${minutes}:${ss}`;
}

export function benchmarkLabel(score: number): string {
  if (score >= PASS_BENCHMARK) return "At or above the 72% study benchmark";
  return "Below the 72% study benchmark";
}

export const LETTERS = ["A", "B", "C", "D", "E", "F"] as const;
