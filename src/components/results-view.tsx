import { useState } from "react";
import {
  PRACTICE_COUNT,
  benchmarkLabel,
  examLength,
  formatClock,
  hasPick,
  isCorrectPick,
  modeLabel,
  pickList,
  questionById,
} from "@/data/engine";
import { DOMAINS, PASS_BENCHMARK, PILLARS, answerIndices, examModule } from "@/data/types";
import { QuestionReferences } from "@/components/question-references";
import { sessionExamId, useStudy, type SessionResult } from "@/store/study";

type ReviewFilter = "all" | "missed" | "flagged";

export function ResultsView({ sessionId }: { sessionId?: string }) {
  const hydrated = useStudy((state) => state.hydrated);
  const resultId = useStudy((state) => state.resultId);
  const sessions = useStudy((state) => state.sessions);
  const start = useStudy((state) => state.start);
  const openHome = useStudy((state) => state.openHome);
  const notesByQuestion = useStudy((state) => state.notesByQuestion);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>("all");
  const [armedNewSet, setArmedNewSet] = useState(false);
  const result =
    sessions.find((item) => item.id === (sessionId ?? resultId)) ??
    (sessionId ? undefined : sessions[0]);

  if (!hydrated) {
    return <p>Loading this sitting…</p>;
  }

  if (!result) {
    return (
      <div>
        <p>No sitting to review yet.</p>
        <button type="button" className="tap tap-primary mt-4" onClick={openHome}>
          Back to exam modules
        </button>
      </div>
    );
  }

  const score = result.total ? result.correct / result.total : 0;
  const passed = score >= PASS_BENCHMARK;
  const pillars = pillarRows(result);
  const domains = domainRows(result);
  const flaggedIds = result.flaggedIds ?? [];
  const flaggedSet = new Set(flaggedIds);
  const missedSet = new Set(result.missedIds);
  const missedReviewIds = result.missedIds.slice(0, PRACTICE_COUNT);
  const flaggedReviewIds = flaggedIds.slice(0, PRACTICE_COUNT);
  const reviewIds = result.questionIds.filter((id) => {
    if (reviewFilter === "missed") return missedSet.has(id);
    if (reviewFilter === "flagged") return flaggedSet.has(id);
    return true;
  });
  const resultExamId = sessionExamId(result);
  const timedNewSet = result.mode === "mini" || result.mode === "full" || result.mode === "timed";
  const timedCopy =
    result.mode === "mini"
      ? "20 questions, 40 minutes, weighted toward the four SAA-C03 domains. No answers until you submit. The clock keeps running if you leave."
      : result.mode === "full"
        ? resultExamId === "scs-c02"
          ? "65 questions drawn from the SCS-C02 bank, weighted to the official domains. 170 minutes; answers appear after you submit. The clock keeps running if you leave. Original study questions, not an AWS exam."
          : resultExamId === "clf-c02"
            ? "65 questions drawn from the CLF-C02 bank, weighted to the official domains. 90 minutes; answers appear after you submit. The clock keeps running if you leave. Original study questions, not an AWS exam."
            : "65 questions drawn from the SAA-C03 bank, weighted to the exam domains. 130 minutes; answers appear after you submit. The clock keeps running if you leave."
        : resultExamId === "scs-c02"
          ? "20 questions, 50 minutes, weighted toward the six SCS-C02 domains. This is timed practice, not a full mock. No answers until you submit. The clock keeps running if you leave."
          : "20 questions, 30 minutes, weighted toward the four CLF-C02 domains. This is timed practice, not a full mock. No answers until you submit. The clock keeps running if you leave.";
  const timedLabel =
    result.mode === "mini" ? "Mini exam" : result.mode === "full" ? "Full mock" : "Timed practice";

  const currentResult = result;
  function startNewSet() {
    setArmedNewSet(false);
    start(currentResult.mode, currentResult.domain, undefined, resultExamId, currentResult.topic);
  }

  return (
    <div className="grid gap-8">
      <div>
        <p className="text-sm font-medium tracking-wide text-brass">
          {modeLabel(result.mode, result.domain, resultExamId, result.topic)}
        </p>
        <h1 className="mt-2 font-display text-5xl tabular-nums">{Math.round(score * 100)}%</h1>
        <p className="mt-2 text-lg">
          {result.correct} of {result.total} correct
        </p>
        <p className={passed ? "mt-1 text-brass" : "mt-1 text-muted"}>{benchmarkLabel(score)}</p>
        <p className="mt-2 text-sm tabular-nums text-muted">
          {formatClock(result.durationMs)}
          {result.timedOut ? " · time expired" : ""}
          {flaggedIds.length > 0 ? ` · ${flaggedIds.length} flagged` : ""}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {result.mode !== "review" && result.mode !== "missed" && (
          <button
            type="button"
            className="tap tap-primary"
            onClick={() => {
              if (timedNewSet) {
                setArmedNewSet(true);
                return;
              }
              startNewSet();
            }}
          >
            New set
          </button>
        )}
        {result.missedIds.length > 0 && (
          <button
            type="button"
            className="tap tap-ghost"
            onClick={() => start("review", result.domain, missedReviewIds, resultExamId)}
          >
            {result.missedIds.length > PRACTICE_COUNT
              ? `Review next ${PRACTICE_COUNT} missed`
              : `Review ${result.missedIds.length} missed`}
          </button>
        )}
        {flaggedIds.length > 0 && (
          <button
            type="button"
            className="tap tap-ghost"
            onClick={() => start("review", result.domain, flaggedReviewIds, resultExamId)}
          >
            {flaggedIds.length > PRACTICE_COUNT
              ? `Review next ${PRACTICE_COUNT} flagged`
              : `Review ${flaggedIds.length} flagged`}
          </button>
        )}
        <button type="button" className="tap tap-ghost" onClick={openHome}>
          Back to exam modules
        </button>
      </div>

      {armedNewSet && timedNewSet && (
        <section
          aria-label={`${timedLabel} start options`}
          className="rounded-lg border border-line bg-surface p-4"
        >
          <p className="leading-relaxed">{timedCopy}</p>
          <p className="mt-2 text-sm text-muted">
            {examModule(resultExamId).code} · {examLength(result.mode, resultExamId).count}{" "}
            questions
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="tap tap-primary" onClick={startNewSet}>
              Start the clock
            </button>
            <button type="button" className="tap tap-ghost" onClick={() => setArmedNewSet(false)}>
              Not now
            </button>
          </div>
        </section>
      )}

      {resultExamId === "saa-c03" &&
        (result.mode === "mini" || result.mode === "full" || result.mode === "all-saa") && (
          <section>
            <h2 className="font-display text-2xl">
              {result.mode === "all-saa" ? "SAA bank coverage" : "Official domains"}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {result.mode === "all-saa"
                ? "Your results across the full question bank, grouped by exam domain."
                : "Weighted the way SAA-C03 publishes them. This sitting only."}
            </p>
            <ul className="mt-4 grid gap-3">
              {pillars.map((pillar) => (
                <Bar
                  key={pillar.id}
                  label={pillar.name}
                  correct={pillar.correct}
                  total={pillar.total}
                />
              ))}
            </ul>
          </section>
        )}

      <section>
        <h2 className="font-display text-2xl">This sitting by domain</h2>
        <ul className="mt-4 grid gap-3">
          {domains.map((domain) => (
            <Bar
              key={domain.id}
              label={domain.name}
              correct={domain.correct}
              total={domain.total}
            />
          ))}
        </ul>
      </section>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-2xl">This sitting</h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Review filter">
            <FilterChip
              pressed={reviewFilter === "all"}
              onClick={() => setReviewFilter("all")}
              label={`All ${result.questionIds.length}`}
            />
            <FilterChip
              pressed={reviewFilter === "missed"}
              onClick={() => setReviewFilter("missed")}
              label={`Missed ${result.missedIds.length}`}
            />
            {flaggedIds.length > 0 && (
              <FilterChip
                pressed={reviewFilter === "flagged"}
                onClick={() => setReviewFilter("flagged")}
                label={`Flagged ${flaggedIds.length}`}
              />
            )}
          </div>
        </div>
        {reviewIds.length === 0 ? (
          <p className="mt-2 text-muted">
            {reviewFilter === "missed"
              ? "Every item in this sitting matched the best answer."
              : "No flagged questions in this sitting."}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {reviewIds.map((id) => (
              <QuestionDetailRow
                key={id}
                id={id}
                result={result}
                flagged={flaggedSet.has(id)}
                missed={missedSet.has(id)}
                note={notesByQuestion[id]}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function FilterChip({
  pressed,
  onClick,
  label,
}: {
  pressed: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex min-h-9 items-center rounded-full border px-3 py-1 text-xs ${
        pressed ? "border-brass bg-brass-soft text-brass" : "border-line text-muted hover:text-fg"
      }`}
    >
      {label}
    </button>
  );
}

function QuestionDetailRow({
  id,
  result,
  flagged,
  missed,
  note,
}: {
  id: string;
  result: SessionResult;
  flagged: boolean;
  missed: boolean;
  note?: string;
}) {
  const question = questionById(id);
  if (!question) return null;
  const pick = result.picks[id];
  const picked = pickList(pick);
  const best = answerIndices(question);
  return (
    <li>
      <details className="py-3">
        <summary className="min-h-11 text-pretty leading-relaxed">
          {question.stem}
          <span
            className={`ml-2 inline-block rounded-full border px-2 py-0.5 align-middle text-xs ${
              missed ? "border-bad/40 bg-bad-soft text-bad" : "border-line bg-surface text-brass"
            }`}
          >
            {missed ? "Missed" : "Correct"}
          </span>
          {flagged && (
            <span className="ml-2 inline-block rounded-full border border-line bg-surface px-2 py-0.5 align-middle text-xs text-brass">
              Flagged
            </span>
          )}
        </summary>
        <p className="mt-3 text-sm leading-relaxed text-muted">{question.topic}</p>
        <p className="mt-2 leading-relaxed">{question.explain}</p>
        <QuestionReferences references={question.references} />
        <p className="mt-3 text-sm leading-relaxed">
          <span className="text-brass">Best: </span>
          {best.map((index) => question.choices[index]).join(" · ")}
        </p>
        {hasPick(pick) && (
          <p className="mt-2 text-sm leading-relaxed text-muted">
            <span className={missed ? "text-bad" : "text-brass"}>Yours: </span>
            {picked.map((index) => question.choices[index]).join(" · ")}
          </p>
        )}
        {!hasPick(pick) && <p className="mt-2 text-sm text-muted">Left blank.</p>}
        {note?.trim() && (
          <p className="mt-3 text-sm leading-relaxed">
            <span className="text-brass">Your note: </span>
            {note}
          </p>
        )}
      </details>
    </li>
  );
}

function pillarRows(result: SessionResult) {
  return PILLARS.map((pillar) =>
    countWhere(result, (id) => questionById(id)?.pillar === pillar.id),
  ).map((counts, index) => ({ ...PILLARS[index]!, ...counts }));
}

function domainRows(result: SessionResult) {
  return DOMAINS.map((domain) => ({
    id: domain.id,
    name: domain.short,
    ...countWhere(result, (id) => questionById(id)?.domain === domain.id),
  })).filter((domain) => domain.total > 0);
}

function countWhere(result: SessionResult, match: (id: string) => boolean) {
  const ids = result.questionIds.filter(match);
  const correct = ids.filter((id) => {
    const question = questionById(id);
    return question != null && isCorrectPick(question, result.picks[id]);
  }).length;
  return { correct, total: ids.length };
}

function Bar({ label, correct, total }: { label: string; correct: number; total: number }) {
  const width = total ? Math.round((correct / total) * 100) : 0;
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="tabular-nums text-muted">
          {correct}/{total}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-raised">
        <div className="h-full bg-brass" style={{ width: `${width}%` }} />
      </div>
    </li>
  );
}
