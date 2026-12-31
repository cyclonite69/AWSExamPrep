import { useEffect, useRef, useState } from "react";
import { Flag } from "lucide-react";
import {
  LETTERS,
  formatClock,
  hasPick,
  identityChoiceOrder,
  isCorrectPick,
  isPickComplete,
  modeLabel,
  pickList,
  questionById,
} from "@/data/engine";
import {
  answerIndices,
  domainMeta,
  isMultiQuestion,
  requiredSelections,
  type Level,
} from "@/data/types";
import { cn } from "@/lib/cn";
import { QuestionReferences } from "@/components/question-references";
import { useStudy } from "@/store/study";

function levelLabel(level: Level) {
  if (level === "foundation") return "Foundation";
  if (level === "associate") return "Associate";
  return "Exam scenario";
}

function selectWord(count: number) {
  if (count === 2) return "TWO";
  if (count === 3) return "THREE";
  return String(count);
}

export function QuizView() {
  const hydrated = useStudy((state) => state.hydrated);
  const active = useStudy((state) => state.active);
  const pick = useStudy((state) => state.pick);
  const reveal = useStudy((state) => state.reveal);
  const toggleFlag = useStudy((state) => state.toggleFlag);
  const goTo = useStudy((state) => state.goTo);
  const next = useStudy((state) => state.next);
  const prev = useStudy((state) => state.prev);
  const submit = useStudy((state) => state.submit);
  const setNote = useStudy((state) => state.setNote);
  const openHome = useStudy((state) => state.openHome);
  const [mapOpen, setMapOpen] = useState(false);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [armSubmit, setArmSubmit] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const headingRef = useRef<HTMLHeadingElement>(null);

  const questionId = active?.questionIds[active.cursor];
  const note = useStudy((state) => (questionId ? (state.notesByQuestion[questionId] ?? "") : ""));
  const question = questionId ? questionById(questionId) : undefined;
  const choiceCount = question?.choices.length ?? 4;
  const savedOrder = questionId ? active?.choiceOrders?.[questionId] : undefined;
  const order =
    savedOrder && savedOrder.length === choiceCount ? savedOrder : identityChoiceOrder(choiceCount);

  useEffect(() => {
    headingRef.current?.focus();
    setArmSubmit(false);
  }, [questionId]);

  useEffect(() => {
    if (!active?.limitMs) return;
    const end = active.startedAt + active.limitMs;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current >= end) submit(true);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [active?.id, active?.limitMs, active?.startedAt, submit]);

  useEffect(() => {
    if (!active?.limitMs) return;
    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [active?.id, active?.limitMs]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!active) return;
      const focusedRadio =
        target instanceof HTMLElement ? target.closest<HTMLElement>('[role="radio"]') : null;
      if (
        focusedRadio &&
        (event.key === "ArrowLeft" ||
          event.key === "ArrowRight" ||
          event.key === "ArrowUp" ||
          event.key === "ArrowDown" ||
          event.key === "Home" ||
          event.key === "End")
      ) {
        const radios = Array.from(
          focusedRadio
            .closest('[role="radiogroup"]')
            ?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [],
        );
        const currentIndex = radios.indexOf(focusedRadio);
        if (currentIndex < 0 || radios.length === 0) return;
        const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
        const nextIndex =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? radios.length - 1
              : (currentIndex + (forward ? 1 : -1) + radios.length) % radios.length;
        const nextChoice = order[nextIndex];
        if (nextChoice !== undefined) {
          event.preventDefault();
          pick(nextChoice);
          radios[nextIndex]?.focus();
        }
        return;
      }
      const num = Number(event.key);
      if (Number.isInteger(num) && num >= 1 && num <= order.length) {
        const mapped = order[num - 1];
        if (mapped !== undefined) {
          event.preventDefault();
          pick(mapped);
        }
      } else if (event.key === "f" || event.key === "F") {
        event.preventDefault();
        toggleFlag();
      } else if (event.key === "Enter" && active.learn) {
        const answerButton =
          target instanceof HTMLButtonElement &&
          ["radio", "checkbox"].includes(target.getAttribute("role") ?? "");
        if (target instanceof HTMLButtonElement && !answerButton) return;
        const currentId = active.questionIds[active.cursor];
        if (!currentId) return;
        if (!active.revealed[currentId]) {
          const currentQuestion = questionById(currentId);
          if (currentQuestion && isPickComplete(currentQuestion, active.picks[currentId])) {
            event.preventDefault();
            reveal();
          } else if (!answerButton) {
            event.preventDefault();
          }
        } else if (active.cursor === active.questionIds.length - 1) {
          event.preventDefault();
          submit(false);
        } else {
          event.preventDefault();
          next();
        }
      } else if (event.key === "ArrowLeft" && active.cursor > 0) {
        event.preventDefault();
        prev();
      } else if (event.key === "ArrowRight" && active.cursor < active.questionIds.length - 1) {
        event.preventDefault();
        next();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, order, pick, prev, next, reveal, submit, toggleFlag]);

  if (!hydrated) {
    return <p>Loading this sitting…</p>;
  }

  if (!active || !questionId || !question) {
    return (
      <div>
        <p>This sitting is no longer available.</p>
        <button type="button" className="tap tap-primary mt-4" onClick={openHome}>
          Back to the path
        </button>
      </div>
    );
  }

  const isMulti = isMultiQuestion(question);
  const requiredCount = requiredSelections(question);
  const correctSet = new Set(answerIndices(question));
  const selectedPick = active.picks[questionId];
  const selectedList = pickList(selectedPick);
  const selectedSet = new Set(selectedList);
  const revealed = Boolean(active.revealed[questionId]);
  const pickComplete = isPickComplete(question, selectedPick);
  const isCorrect = isCorrectPick(question, selectedPick);
  const isLast = active.cursor === active.questionIds.length - 1;
  const unanswered = active.questionIds.filter((id) => !hasPick(active.picks[id])).length;
  const flaggedCount = active.questionIds.filter((id) => Boolean(active.flagged[id])).length;
  const mapItems = active.questionIds
    .map((id, index) => ({ id, index }))
    .filter(({ id }) => !flaggedOnly || Boolean(active.flagged[id]));
  const remaining = active.limitMs ? Math.max(0, active.startedAt + active.limitMs - now) : null;
  const questionsLeft = active.questionIds.length - active.cursor;
  const paceLeft = remaining == null ? null : Math.floor(remaining / Math.max(1, questionsLeft));
  const low = remaining != null && remaining < 5 * 60 * 1000;

  function askSubmit() {
    if (unanswered > 0 && !armSubmit) {
      setArmSubmit(true);
      return;
    }
    submit(false);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-4 lg:items-start">
      <div className="lg:col-span-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm tabular-nums text-muted">
            {active.cursor + 1} / {active.questionIds.length}
            <span className="px-2 text-line">/</span>
            {active.domain && active.mode !== "topic"
              ? domainMeta(active.domain).name
              : modeLabel(active.mode, active.domain, active.examId ?? "saa-c03", active.topic)}
          </p>
          {remaining != null && (
            <p
              role="timer"
              aria-label={`${formatClock(remaining)} remaining. About ${formatClock(paceLeft ?? 0)} per question left.`}
              className={cn(
                "flex flex-wrap gap-x-2 font-medium tabular-nums",
                low ? "text-bad" : "text-brass",
              )}
            >
              <span>{formatClock(remaining)} remaining</span>
              {paceLeft != null && (
                <span className="text-xs font-normal text-muted">
                  ~{formatClock(paceLeft)} per question left
                </span>
              )}
            </p>
          )}
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-raised">
          <div
            className="h-full bg-brass"
            style={{ width: `${((active.cursor + 1) / active.questionIds.length) * 100}%` }}
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Chip>{levelLabel(question.level)}</Chip>
          <Chip>{question.topic}</Chip>
          {isMulti && <Chip>{`Select ${selectWord(requiredCount)}`}</Chip>}
          {active.flagged[questionId] && <Chip>Flagged</Chip>}
        </div>

        <h2
          ref={headingRef}
          tabIndex={-1}
          className="rise mt-4 font-display text-2xl leading-snug md:text-3xl"
        >
          {question.stem}
        </h2>
        <p className="mt-2 text-sm text-muted">
          {isMulti
            ? `Choose ${requiredCount} answers (${selectedList.length} of ${requiredCount} selected).`
            : "Choose the best answer. One option is the better architecture."}
        </p>

        <div
          className="mt-4 grid gap-2"
          role={isMulti ? "group" : "radiogroup"}
          aria-label="Answers"
        >
          {order.map((choiceIndex, displayIndex) => {
            const choice = question.choices[choiceIndex];
            const letter = LETTERS[displayIndex] ?? "A";
            const isSelected = selectedSet.has(choiceIndex);
            const isAnswer = revealed && correctSet.has(choiceIndex);
            const isWrongPick = revealed && isSelected && !correctSet.has(choiceIndex);
            const atLimit = isMulti && !isSelected && selectedList.length >= requiredCount;
            return (
              <button
                key={choiceIndex}
                type="button"
                role={isMulti ? "checkbox" : "radio"}
                aria-checked={isSelected}
                tabIndex={
                  isMulti || isSelected || (!selectedList.length && displayIndex === 0) ? 0 : -1
                }
                disabled={revealed || atLimit}
                onClick={() => pick(choiceIndex)}
                className={cn(
                  "flex min-h-11 w-full items-start gap-3 rounded-lg border px-3 py-3 text-left leading-relaxed",
                  "border-line bg-surface disabled:opacity-70",
                  isSelected && !revealed && "border-brass bg-brass-soft",
                  isAnswer && "border-brass bg-brass-soft",
                  isWrongPick && "border-bad bg-bad-soft",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 grid size-7 shrink-0 place-items-center border border-line text-sm font-medium",
                    isMulti ? "rounded-md" : "rounded-full",
                    (isSelected || isAnswer) && "border-brass text-brass",
                    isWrongPick && "border-bad text-bad",
                  )}
                >
                  {letter}
                </span>
                <span className="text-pretty">
                  {choice}
                  {isAnswer && (
                    <span className="mt-1 block text-sm text-brass">
                      {isMulti
                        ? isSelected
                          ? "Correct choice"
                          : "Missed correct answer"
                        : "Best answer"}
                    </span>
                  )}
                  {isWrongPick && <span className="mt-1 block text-sm text-bad">Your choice</span>}
                </span>
              </button>
            );
          })}
        </div>

        {revealed && (
          <section
            className="rise mt-4 rounded-lg border border-line bg-surface p-4"
            aria-live="polite"
          >
            <h3 className="font-medium text-brass">
              {isCorrect
                ? isMulti
                  ? "Those are the right choices."
                  : "That is the best fit."
                : isMulti
                  ? "A different combination fits better."
                  : "A different option fits better."}
            </h3>
            <p className="mt-2 text-pretty leading-relaxed">{question.explain}</p>
            <ul className="mt-4 grid gap-3">
              {order.map((choiceIndex, displayIndex) => {
                const reason = question.why[choiceIndex];
                const isAnswer = correctSet.has(choiceIndex);
                return (
                  <li
                    key={choiceIndex}
                    className={cn("text-sm leading-relaxed", isAnswer ? "text-fg" : "text-muted")}
                  >
                    <span className={cn("font-medium", isAnswer ? "text-brass" : "text-muted")}>
                      {LETTERS[displayIndex]}.{" "}
                    </span>
                    {reason}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {revealed && <QuestionReferences references={question.references} />}

        <label className="mt-4 block">
          <span className="text-sm font-medium text-muted">Personal note</span>
          <textarea
            value={note}
            onChange={(event) => setNote(questionId, event.currentTarget.value)}
            rows={3}
            maxLength={5000}
            placeholder="Save an architecture reminder for this question…"
            className="mt-2 w-full resize-y rounded-lg border border-line bg-surface px-3 py-2 text-sm leading-relaxed text-fg outline-none placeholder:text-muted focus:border-brass"
            aria-label={`Personal note for ${question.topic}`}
          />
        </label>

        <div className="mt-5 flex flex-wrap gap-2">
          {active.learn && !revealed && (
            <button
              type="button"
              className="tap tap-primary"
              disabled={!pickComplete}
              onClick={reveal}
            >
              Check answer
            </button>
          )}
          {active.learn && revealed && !isLast && (
            <button type="button" className="tap tap-primary" onClick={next}>
              Next question
            </button>
          )}
          {active.learn && revealed && isLast && (
            <button type="button" className="tap tap-primary" onClick={() => submit(false)}>
              Finish
            </button>
          )}
          {!active.learn && (
            <>
              <button
                type="button"
                className="tap tap-ghost"
                disabled={active.cursor === 0}
                onClick={prev}
              >
                Previous
              </button>
              {!isLast && (
                <button type="button" className="tap tap-primary" onClick={next}>
                  Next
                </button>
              )}
              <button type="button" className="tap tap-primary" onClick={askSubmit}>
                {armSubmit ? `Submit ${unanswered} blank` : "Submit exam"}
              </button>
              {armSubmit && (
                <button type="button" className="tap tap-ghost" onClick={() => setArmSubmit(false)}>
                  Cancel
                </button>
              )}
            </>
          )}
          <button
            type="button"
            className="tap tap-ghost"
            onClick={toggleFlag}
            aria-pressed={Boolean(active.flagged[questionId])}
          >
            {active.flagged[questionId] ? "Unflag" : "Flag"}
          </button>
          {active.learn && active.cursor > 0 && (
            <button type="button" className="tap tap-ghost" onClick={prev}>
              Back
            </button>
          )}
        </div>
        <p className="mt-3 text-xs text-muted">
          Keys 1–{order.length} {isMulti ? "toggle an answer" : "select an answer"}. F flags it.
          {active.learn
            ? " Enter checks or advances (and finishes on the last question)."
            : ""}{" "}
          Left and Right move between questions. Focused answers also support arrows, Home, and End.
        </p>
      </div>

      {active.questionIds.length > 1 && (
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
      )}
    </div>
  );
}

function Chip({ children }: { children: string }) {
  return (
    <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs tracking-wide text-muted">
      {children}
    </span>
  );
}
