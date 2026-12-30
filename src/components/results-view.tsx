import {
  benchmarkLabel,
  formatClock,
  hasPick,
  isCorrectPick,
  modeLabel,
  pickList,
  questionById,
} from "@/data/engine";
import { DOMAINS, PASS_BENCHMARK, PILLARS, answerIndices } from "@/data/types";
import { QuestionReferences } from "@/components/question-references";
import { sessionExamId, useStudy, type SessionResult } from "@/store/study";

export function ResultsView({ sessionId }: { sessionId?: string }) {
  const hydrated = useStudy((state) => state.hydrated);
  const resultId = useStudy((state) => state.resultId);
  const sessions = useStudy((state) => state.sessions);
  const start = useStudy((state) => state.start);
  const openHome = useStudy((state) => state.openHome);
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
  const flaggedCorrectIds = flaggedIds.filter((id) => !missedSet.has(id));

  return (
    <div className="grid gap-8">
      <div>
        <p className="text-sm font-medium tracking-wide text-brass">
          {modeLabel(result.mode, result.domain, sessionExamId(result), result.topic)}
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
            onClick={() =>
              start(result.mode, result.domain, undefined, sessionExamId(result), result.topic)
            }
          >
            New set
          </button>
        )}
        {result.missedIds.length > 0 && (
          <button
            type="button"
            className="tap tap-ghost"
            onClick={() => start("review", result.domain, result.missedIds, sessionExamId(result))}
          >
            Review {result.missedIds.length} missed
          </button>
        )}
        {flaggedIds.length > 0 && (
          <button
            type="button"
            className="tap tap-ghost"
            onClick={() => start("review", result.domain, flaggedIds, sessionExamId(result))}
          >
            Review {flaggedIds.length} flagged
          </button>
        )}
        <button type="button" className="tap tap-ghost" onClick={openHome}>
          Back to exam modules
        </button>
      </div>

      {sessionExamId(result) === "saa-c03" &&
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
        <h2 className="font-display text-2xl">
          {result.missedIds.length === 0 ? "No misses" : "Missed questions"}
        </h2>
        {result.missedIds.length === 0 ? (
          <p className="mt-2 text-muted">Every item in this sitting matched the best answer.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {result.missedIds.map((id) => (
              <QuestionDetailRow key={id} id={id} result={result} flagged={flaggedSet.has(id)} />
            ))}
          </ul>
        )}
      </section>

      {flaggedCorrectIds.length > 0 && (
        <section>
          <h2 className="font-display text-2xl">Flagged &amp; answered right</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {flaggedCorrectIds.map((id) => (
              <QuestionDetailRow key={id} id={id} result={result} flagged />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function QuestionDetailRow({
  id,
  result,
  flagged,
}: {
  id: string;
  result: SessionResult;
  flagged: boolean;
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
        {hasPick(pick) && !isCorrectPick(question, pick) && (
          <p className="mt-2 text-sm leading-relaxed text-muted">
            <span className="text-bad">Yours: </span>
            {picked.map((index) => question.choices[index]).join(" · ")}
          </p>
        )}
        {!hasPick(pick) && <p className="mt-2 text-sm text-muted">Left blank.</p>}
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
