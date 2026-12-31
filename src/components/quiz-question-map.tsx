import { useState } from "react";
import { Flag } from "lucide-react";
import { hasPick } from "@/data/engine";
import { cn } from "@/lib/cn";
import type { ActiveSession } from "@/store/study";

export function QuizQuestionMap({
  active,
  unanswered,
  flaggedCount,
  goTo,
}: {
  active: ActiveSession;
  unanswered: number;
  flaggedCount: number;
  goTo: (index: number) => void;
}) {
  const [mapOpen, setMapOpen] = useState(false);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const mapItems = active.questionIds
    .map((id, index) => ({ id, index }))
    .filter(({ id }) => !flaggedOnly || Boolean(active.flagged[id]));

  if (active.questionIds.length <= 1) return null;

  return (
    <aside className="rounded-lg border border-line bg-surface p-3">
      <button
        type="button"
        className="tap tap-ghost w-full lg:hidden"
        onClick={() => setMapOpen((open) => !open)}
        aria-expanded={mapOpen}
        aria-controls="quiz-question-map"
      >
        {mapOpen ? "Hide question map" : "Question map"}
      </button>
      <div
        id="quiz-question-map"
        className={cn("mt-3 lg:mt-0", mapOpen ? "block" : "hidden lg:block")}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted">
            {active.learn
              ? `${active.questionIds.filter((id) => active.revealed[id]).length} of ${active.questionIds.length} checked`
              : unanswered === 0
                ? "Every question has an answer."
                : `${unanswered} unanswered`}
          </p>
          {flaggedCount > 0 && (
            <button
              type="button"
              onClick={() => setFlaggedOnly((value) => !value)}
              aria-pressed={flaggedOnly}
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs",
                flaggedOnly
                  ? "border-brass bg-brass-soft text-brass"
                  : "border-line text-muted hover:text-fg",
              )}
            >
              <Flag className="size-3" aria-hidden="true" />
              {flaggedOnly ? "Showing flagged" : `Flagged (${flaggedCount})`}
            </button>
          )}
        </div>
        {mapItems.length === 0 ? (
          <p className="mt-3 text-xs text-muted">No flagged questions yet.</p>
        ) : (
          <div className="mt-3 grid grid-cols-5 gap-2">
            {mapItems.map(({ id, index }) => {
              const answered = active.learn
                ? Boolean(active.revealed[id])
                : hasPick(active.picks[id]);
              const flagged = Boolean(active.flagged[id]);
              const current = index === active.cursor;
              const progressLabel = active.learn
                ? answered
                  ? ", checked"
                  : ", not checked"
                : answered
                  ? ", answered"
                  : ", unanswered";
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => goTo(index)}
                  className={cn(
                    "relative grid h-11 place-items-center rounded-md border text-sm tabular-nums",
                    current ? "border-brass bg-brass-soft text-brass" : "border-line",
                    answered && !current && "bg-raised",
                  )}
                  aria-current={current ? "true" : undefined}
                  aria-label={`Question ${index + 1}${progressLabel}${flagged ? ", flagged" : ""}`}
                >
                  {index + 1}
                  {flagged && (
                    <Flag
                      className="absolute top-1 right-1 size-2.5 fill-brass text-brass"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
