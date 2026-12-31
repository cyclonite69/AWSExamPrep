import { useState } from "react";
import { PRACTICE_COUNT, domainStat, questionById, type LastMap, type Mode } from "@/data/engine";
import { DOMAINS, examModule, type DomainId, type ExamId, type Question } from "@/data/types";

type LaunchKey = (mode: Mode, domain?: DomainId, topic?: string, reviewIds?: string[]) => string;
type Launch = (mode: Mode, domain?: DomainId, topic?: string, reviewIds?: string[]) => void;

export function HomeDomainPanel({
  selectedExam,
  domainIds,
  questions,
  lastByQuestion,
  notesByQuestion,
  hold,
  launch,
  launchKey,
}: {
  selectedExam: ExamId;
  domainIds: readonly DomainId[];
  questions: Question[];
  lastByQuestion: LastMap;
  notesByQuestion: Record<string, string>;
  hold: string | null;
  launch: Launch;
  launchKey: LaunchKey;
}) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const domains = domainIds
    .map((id) => DOMAINS.find((domain) => domain.id === id))
    .filter((domain) => domain !== undefined);
  const results = domains
    .map((domain) => {
      const topics = [
        ...new Set(
          questions
            .filter((question) => question.domain === domain.id)
            .map((question) => question.topic),
        ),
      ];
      const matchingTopics = normalizedQuery
        ? topics.filter((topic) => topic.toLowerCase().includes(normalizedQuery))
        : [];
      const matchesDomain = [domain.name, domain.short, domain.exam, domain.blurb].some((value) =>
        value.toLowerCase().includes(normalizedQuery),
      );
      return {
        domain,
        matchingTopics,
        visible: !normalizedQuery || matchesDomain || matchingTopics.length > 0,
      };
    })
    .filter((item) => item.visible);
  const noteItems = Object.entries(notesByQuestion).flatMap(([id, note]) => {
    const question = questionById(id);
    return question && question.examId === selectedExam ? [{ id, note, question }] : [];
  });

  return (
    <>
      <label className="mt-4 block">
        <span className="sr-only">Search domains and topics</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder="Find a domain or topic…"
          className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm text-fg outline-none placeholder:text-muted focus:border-brass"
        />
      </label>
      {results.length === 0 ? (
        <p className="mt-4 rounded-lg border border-line bg-surface p-4 text-sm text-muted">
          No domains or topics match “{query.trim()}”.
        </p>
      ) : (
        <ul className="mt-4 grid gap-2">
          {results.map(({ domain, matchingTopics }) => {
            const stat = domainStat(domain.id, lastByQuestion, selectedExam);
            const width = Math.round(stat.credit * 100);
            return (
              <li key={domain.id}>
                <div className="rounded-lg border border-line bg-surface px-3 py-3">
                  <button
                    type="button"
                    onClick={() => launch("domain", domain.id)}
                    className="w-full text-left"
                  >
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="font-medium">{domain.name}</span>
                      <span className="shrink-0 text-xs tracking-wide text-muted">
                        {domain.exam}
                      </span>
                    </span>
                    <span className="mt-1 block text-sm leading-relaxed text-muted">
                      {domain.blurb}
                    </span>
                    <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-raised">
                      <span className="block h-full bg-brass" style={{ width: `${width}%` }} />
                    </span>
                    <span className="mt-2 block text-xs tabular-nums text-muted">
                      {stat.seen === 0
                        ? `${stat.total} questions · not started`
                        : `${stat.correct}/${stat.seen} correct · ${stat.total} in the bank`}
                      {` · ${Math.min(PRACTICE_COUNT, stat.total)}-question drill`}
                    </span>
                  </button>
                  {hold === launchKey("domain", domain.id) && (
                    <p role="alert" className="mt-2 text-xs leading-relaxed text-bad">
                      A timed exam is still running. Select this domain again to abandon it.
                    </p>
                  )}
                  {matchingTopics.length > 0 && (
                    <div className="mt-3 border-t border-line pt-2">
                      <p className="text-xs text-muted">Matching topics</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {matchingTopics.map((topic) => (
                          <button
                            key={topic}
                            type="button"
                            className="tap tap-ghost min-h-9 px-2 py-1 text-xs"
                            onClick={() => launch("topic", domain.id, topic)}
                          >
                            Practice {topic}
                          </button>
                        ))}
                      </div>
                      {matchingTopics.some(
                        (topic) => hold === launchKey("topic", domain.id, topic),
                      ) && (
                        <p role="alert" className="mt-2 text-xs leading-relaxed text-bad">
                          A timed exam is still running. Select the topic again to abandon it.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {noteItems.length > 0 && (
        <section aria-labelledby="saved-notes-heading" className="mt-8">
          <h2 id="saved-notes-heading" className="font-display text-xl">
            Saved question notes
          </h2>
          <ul className="mt-3 max-h-80 divide-y divide-line overflow-y-auto rounded-lg border border-line bg-surface px-3">
            {noteItems.map(({ id, note, question }) => (
              <li key={id}>
                <button
                  type="button"
                  className="min-h-11 w-full py-3 text-left"
                  onClick={() => launch("review", question.domain, undefined, [id])}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="block text-sm font-medium text-fg">{question.topic}</span>
                    <span className="text-xs text-muted">{examModule(question.examId).code}</span>
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-muted">
                    {note.length > 150 ? `${note.slice(0, 150)}…` : note}
                  </span>
                  <span className="mt-1 block text-xs text-brass">Open this question</span>
                </button>
                {hold === launchKey("review", question.domain, undefined, [id]) && (
                  <p role="alert" className="pb-3 text-xs leading-relaxed text-bad">
                    A timed exam is still running. Select this note again to abandon it.
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
