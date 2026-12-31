import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Download, Upload } from "lucide-react";
import {
  PRACTICE_COUNT,
  climbFocus,
  domainStat,
  dueQuestionIds,
  formatClock,
  missedQuestionIds,
  modeLabel,
  questionsForExam,
  questionById,
  readiness,
  saaPool,
  type Mode,
} from "@/data/engine";
import { DOMAINS, EXAM_MODULES, PASS_BENCHMARK, examModule, type DomainId } from "@/data/types";
import {
  MAX_PROGRESS_IMPORT_BYTES,
  sessionExamId,
  useStudy,
  type SessionResult,
} from "@/store/study";

const STEPS = [
  "CLF-C02 warm-up across all four Cloud Practitioner domains",
  "EC2, S3, EBS, VPC, security groups, IAM",
  "RDS, DynamoDB, high availability, and cost",
  "Timed mini exam, then a 65-question mock drawn from the SAA bank",
];

const CLF_STEPS = [
  "Cloud concepts and shared responsibility",
  "Core AWS services and global infrastructure",
  "Security, pricing, billing, and support",
  "Timed practice, then a 65-question mock drawn from the CLF-C02 bank",
];

const SCS_STEPS = [
  "Threat detection, incident response, and security logging",
  "VPC boundaries, Network Firewall, WAF, Shield, and compute hardening",
  "IAM policy logic, federation, KMS, CloudHSM, and data protection",
  "Timed practice, then a 65-question mock drawn from the SCS-C02 bank",
];

const STUDY_VIDEOS = [
  {
    title: "AWS Solutions Architect Associate (SAA-C03) full course",
    creator: "Andrew Brown · freeCodeCamp",
    detail: "A long-form course covering core AWS services and architecture topics.",
    url: "https://www.youtube.com/watch?v=c3Cn4xYfxJY",
  },
  {
    title: "50 SAA-C03 certification questions, solved",
    creator: "KnowledgeCatch · 2025",
    detail: "A shorter scenario walkthrough. Pause before each answer and reason it out.",
    url: "https://www.youtube.com/watch?v=NryqdLtfGWg",
  },
];

function formatShortDate(ts: number) {
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function HomeView() {
  const hydrated = useStudy((state) => state.hydrated);
  const selectedExam = useStudy((state) => state.selectedExam);
  const notesByQuestion = useStudy((state) => state.notesByQuestion);
  const setExam = useStudy((state) => state.setExam);
  const lastByQuestion = useStudy((state) => state.lastByQuestion);
  const sessions = useStudy((state) => state.sessions);
  const streak = useStudy((state) => state.streak);
  const active = useStudy((state) => state.active);
  const start = useStudy((state) => state.start);
  const resume = useStudy((state) => state.resume);
  const openResult = useStudy((state) => state.openResult);
  const exportProgress = useStudy((state) => state.exportProgress);
  const importProgress = useStudy((state) => state.importProgress);
  const resetProgress = useStudy((state) => state.resetProgress);
  const [armed, setArmed] = useState<null | "mini" | "full" | "timed">(null);
  const [resetArmed, setResetArmed] = useState(false);
  const [hold, setHold] = useState<string | null>(null);
  const [domainQuery, setDomainQuery] = useState("");
  const [now, setNow] = useState<number | null>(null);
  const [transferMsg, setTransferMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingImport, setPendingImport] = useState<string | null>(null);
  const [trendChoice, setTrendChoice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNow(Date.now());
    if (active?.limitMs == null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active?.id, active?.limitMs]);

  function launchKey(mode: Mode, domain?: DomainId, topic?: string, reviewIds?: string[]) {
    return `${mode}:${domain ?? ""}:${topic ?? ""}:${reviewIds?.join(",") ?? ""}`;
  }

  function launch(mode: Mode, domain?: DomainId, topic?: string, reviewIds?: string[]) {
    const key = launchKey(mode, domain, topic, reviewIds);
    if (active?.limitMs != null && hold !== key) {
      setHold(key);
      return;
    }
    setHold(null);
    start(mode, domain, reviewIds, undefined, topic);
  }

  function handleExport() {
    const json = exportProgress();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 10);
    const link = document.createElement("a");
    link.href = url;
    link.download = `aws-exam-prep-progress-${stamp}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setTransferMsg({
      ok: true,
      text: active
        ? "Exported progress JSON. The unfinished sitting was not included."
        : "Exported progress JSON.",
    });
  }

  async function handleImportFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > MAX_PROGRESS_IMPORT_BYTES) {
      setTransferMsg({ ok: false, text: "Progress files must be 2 MB or smaller." });
      return;
    }
    try {
      setPendingImport(await file.text());
      setTransferMsg(null);
      setResetArmed(false);
    } catch {
      setPendingImport(null);
      setTransferMsg({ ok: false, text: "Could not read this progress file." });
    }
  }

  function confirmImport() {
    if (pendingImport == null) return;
    const outcome = importProgress(pendingImport);
    setPendingImport(null);
    if (outcome.ok) {
      setTransferMsg({
        ok: true,
        text: `Imported ${outcome.questions} questions and ${outcome.sessions} sittings.`,
      });
    } else {
      setTransferMsg({ ok: false, text: outcome.error });
    }
  }

  const module = examModule(selectedExam);
  const examQuestions = questionsForExam(selectedExam);
  const isSaa = selectedExam === "saa-c03";
  const isScs = selectedExam === "scs-c02";
  const primaryPracticeMode: Mode = isScs ? "practice" : "foundation";
  const steps = isSaa ? STEPS : isScs ? SCS_STEPS : CLF_STEPS;
  const heroTitle = isSaa
    ? "From practitioner to architect."
    : isScs
      ? "Defend workloads at scale."
      : "Build your cloud foundations.";
  const heroBody = isSaa
    ? "Climb from Cloud Practitioner foundations into SAA-C03 scenarios. Each answer explains why the other choices lose."
    : isScs
      ? "Practice specialty-level AWS security scenarios across all six SCS-C02 domains with explanations and AWS docs. Timed practice and a 65-question study mock are available."
      : "Practice AWS cloud concepts and core services with explanations for every answer. Timed practice and a 65-question study mock are available.";
  const focus = isSaa ? climbFocus(lastByQuestion) : null;
  const ready = readiness(lastByQuestion, selectedExam);
  const answered = examQuestions.filter((question) => lastByQuestion[question.id]).length;
  const correct = examQuestions.filter((question) => lastByQuestion[question.id]?.correct).length;
  const missedCount = missedQuestionIds(lastByQuestion, selectedExam).length;
  const dueCount = now == null ? 0 : dueQuestionIds(lastByQuestion, now, selectedExam).length;
  const saaCount = saaPool().length;
  const accuracy = answered ? Math.round((correct / answered) * 100) : null;
  const resumeLeft =
    active?.limitMs != null && now != null
      ? Math.max(0, active.startedAt + active.limitMs - now)
      : null;
  const normalizedDomainQuery = domainQuery.trim().toLowerCase();
  const moduleDomains = module.domainIds
    .map((id) => DOMAINS.find((domain) => domain.id === id))
    .filter((domain) => domain !== undefined);
  const domainResults = moduleDomains
    .map((domain) => {
      const topics = [
        ...new Set(
          examQuestions
            .filter((question) => question.domain === domain.id)
            .map((question) => question.topic),
        ),
      ];
      const matchingTopics = normalizedDomainQuery
        ? topics.filter((topic) => topic.toLowerCase().includes(normalizedDomainQuery))
        : [];
      const matchesDomain = [domain.name, domain.short, domain.exam, domain.blurb].some((value) =>
        value.toLowerCase().includes(normalizedDomainQuery),
      );
      return {
        domain,
        matchingTopics,
        visible: !normalizedDomainQuery || matchesDomain || matchingTopics.length > 0,
      };
    })
    .filter((item) => item.visible);
  const examSessions = sessions.filter((session) => sessionExamId(session) === selectedExam);
  const trendKeys = [...new Set(examSessions.map((session) => trendKey(session)))];
  const trendSelected =
    trendChoice && trendKeys.includes(trendChoice)
      ? trendChoice
      : examSessions[0]
        ? trendKey(examSessions[0])
        : null;
  const trendSessions = trendSelected
    ? examSessions.filter((session) => trendKey(session) === trendSelected)
    : [];
  const trendSession = trendSessions[0];
  const resumeExamId = active?.examId ?? selectedExam;
  const resumeLabel = active
    ? modeLabel(active.mode, active.domain, resumeExamId, active.topic)
    : null;
  const noteItems = Object.entries(notesByQuestion).flatMap(([id, note]) => {
    const question = questionById(id);
    return question && question.examId === selectedExam ? [{ id, note, question }] : [];
  });

  if (!hydrated) {
    return <p>Loading your study progress…</p>;
  }

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
      <div>
        <p className="text-sm font-medium tracking-wide text-brass">
          {module.name} · {module.code}
        </p>
        <h1 className="mt-2 font-display text-4xl leading-tight text-fg md:text-5xl">
          {heroTitle}
        </h1>
        <p className="mt-3 max-w-xl text-pretty leading-relaxed text-muted">{heroBody}</p>

        <section aria-labelledby="exam-modules-heading" className="mt-6">
          <h2 id="exam-modules-heading" className="text-sm font-medium text-fg">
            Exam modules
          </h2>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {EXAM_MODULES.map((item) => {
              const count = questionsForExam(item.id).length;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={selectedExam === item.id}
                  onClick={() => {
                    setExam(item.id);
                    setArmed(null);
                    setHold(null);
                    setTrendChoice(null);
                    setDomainQuery("");
                  }}
                  className={`rounded-lg border px-3 py-3 text-left last:odd:sm:col-span-2 ${selectedExam === item.id ? "border-brass bg-brass-soft" : "border-line bg-surface"}`}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-medium text-fg">{item.name}</span>
                    <span className="text-xs text-muted">{item.code}</span>
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-muted">
                    {item.description}
                  </span>
                  <span className="mt-2 block text-xs text-brass">
                    {count} questions ·{" "}
                    {item.timedExams ? "timed mocks available" : "practice bank"}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <ol className="mt-6 grid gap-2">
          {steps.map((step, index) => (
            <li key={step} className="flex items-start gap-3 text-sm leading-relaxed">
              <span className="mt-0.5 w-5 shrink-0 font-medium tabular-nums text-brass">
                {index + 1}
              </span>
              <span>{step}</span>
            </li>
          ))}
        </ol>

        <div className="mt-8 grid gap-3">
          {active && (
            <button type="button" className="tap tap-primary w-full" onClick={resume}>
              {resumeLeft != null
                ? `Resume ${examModule(resumeExamId).code} · ${resumeLabel} · ${formatClock(resumeLeft)} left`
                : `Resume ${examModule(resumeExamId).code} · ${resumeLabel}`}
            </button>
          )}
          {isSaa ? (
            <>
              <button
                type="button"
                className={active ? "tap tap-ghost w-full" : "tap tap-primary w-full"}
                onClick={() => launch("climb")}
              >
                {active ? "New climb" : answered === 0 ? "Start the climb" : "Next 10 questions"}
              </button>
              <p className="text-sm leading-relaxed text-muted">
                {focus?.reason}
                {dueCount > 0 ? ` ${dueCount} due for review.` : ""}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  className="tap tap-ghost"
                  onClick={() => setArmed(armed === "mini" ? null : "mini")}
                  aria-expanded={armed === "mini"}
                >
                  Mini exam
                </button>
                <button
                  type="button"
                  className="tap tap-ghost"
                  onClick={() => setArmed(armed === "full" ? null : "full")}
                  aria-expanded={armed === "full"}
                >
                  Full mock
                </button>
                <button
                  type="button"
                  className="tap tap-ghost col-span-2"
                  onClick={() => launch("all-saa")}
                >
                  All SAA · {saaCount} questions
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                className={active ? "tap tap-ghost w-full" : "tap tap-primary w-full"}
                onClick={() => launch(primaryPracticeMode)}
              >
                {active
                  ? "New practice set"
                  : answered === 0
                    ? `Start with ${PRACTICE_COUNT} questions`
                    : `Next ${PRACTICE_COUNT} questions`}
              </button>
              <p className="text-sm leading-relaxed text-muted">
                {PRACTICE_COUNT} questions at a time, with missed and unseen items first.
                {dueCount > 0 ? ` ${dueCount} due for review.` : ""}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  className="tap tap-ghost"
                  onClick={() => setArmed(armed === "timed" ? null : "timed")}
                  aria-expanded={armed === "timed"}
                >
                  Timed practice
                </button>
                <button
                  type="button"
                  className="tap tap-ghost"
                  onClick={() => setArmed(armed === "full" ? null : "full")}
                  aria-expanded={armed === "full"}
                >
                  Full mock
                </button>
              </div>
            </>
          )}
          {hold && !/^(?:domain|topic|review):/.test(hold) && (
            <p role="alert" className="text-sm leading-relaxed text-bad">
              A timed exam is still running. Choose the same set again to abandon it.
            </p>
          )}
          {dueCount > 0 && (
            <button type="button" className="tap tap-ghost w-full" onClick={() => launch("due")}>
              {dueCount > PRACTICE_COUNT
                ? `Review next ${PRACTICE_COUNT} due`
                : `Review due · ${dueCount}`}
            </button>
          )}
          {missedCount > 0 && (
            <button type="button" className="tap tap-ghost w-full" onClick={() => launch("missed")}>
              {missedCount > PRACTICE_COUNT
                ? `Review next ${PRACTICE_COUNT} missed`
                : `Missed ${module.name} questions · ${missedCount}`}
            </button>
          )}
          {armed && (
            <section
              aria-label={`${
                armed === "mini" ? "Mini exam" : armed === "full" ? "Full mock" : "Timed practice"
              } start options`}
              className="rounded-lg border border-line bg-surface p-4"
            >
              <p className="leading-relaxed">
                {armed === "mini"
                  ? "20 questions, 40 minutes, weighted toward the four SAA-C03 domains. No answers until you submit. The clock keeps running if you leave."
                  : armed === "full"
                    ? isSaa
                      ? `65 questions drawn from the ${saaCount}-question SAA-C03 bank, weighted to the exam domains. 130 minutes; answers appear after you submit. The clock keeps running if you leave.`
                      : isScs
                        ? `65 questions drawn from the ${examQuestions.length}-question SCS-C02 bank, weighted to the official domains. 170 minutes; answers appear after you submit. The clock keeps running if you leave. Original study questions, not an AWS exam.`
                        : `65 questions drawn from the ${examQuestions.length}-question CLF-C02 bank, weighted to the official domains. 90 minutes; answers appear after you submit. The clock keeps running if you leave. Original study questions, not an AWS exam.`
                    : isScs
                      ? "20 questions, 50 minutes, weighted toward the six SCS-C02 domains. This is timed practice, not a full mock. No answers until you submit. The clock keeps running if you leave."
                      : "20 questions, 30 minutes, weighted toward the four CLF-C02 domains. This is timed practice, not a full mock. No answers until you submit. The clock keeps running if you leave."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="tap tap-primary"
                  onClick={() => {
                    setHold(null);
                    start(armed);
                  }}
                >
                  {active?.limitMs != null ? "Abandon and start" : "Start the clock"}
                </button>
                <button type="button" className="tap tap-ghost" onClick={() => setArmed(null)}>
                  Not now
                </button>
              </div>
            </section>
          )}
        </div>

        <dl className="mt-8 grid grid-cols-4 gap-2">
          <Stat label="Answered" value={answered ? String(answered) : "—"} />
          <Stat label="Accuracy" value={accuracy == null ? "—" : `${accuracy}%`} />
          <Stat label="Due" value={answered ? String(dueCount) : "—"} />
          <Stat label="Streak" value={streak.count ? `${streak.count}d` : "—"} />
        </dl>

        {examSessions.length > 0 && (
          <section className="mt-6 rounded-lg border border-line bg-surface p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-medium text-fg">Recent sittings</h2>
              <span className="text-xs tabular-nums text-muted">{examSessions.length} saved</span>
            </div>
            {trendKeys.length > 1 && (
              <label className="mt-3 block">
                <span className="text-xs text-muted">Score trend</span>
                <select
                  value={trendSelected ?? ""}
                  onChange={(event) => setTrendChoice(event.currentTarget.value)}
                  className="mt-1 min-h-11 w-full rounded-lg border border-line bg-ink px-3 text-sm text-fg outline-none focus:border-brass"
                >
                  {trendKeys.map((key) => {
                    const sample = examSessions.find((session) => trendKey(session) === key);
                    return (
                      <option key={key} value={key}>
                        {sample ? trendModeLabel(sample) : key}
                      </option>
                    );
                  })}
                </select>
              </label>
            )}
            {trendSession && trendSessions.length >= 2 && (
              <ScoreTrend sessions={trendSessions} label={trendModeLabel(trendSession)} />
            )}
            <ul className="mt-3 max-h-64 divide-y divide-line overflow-y-auto">
              {examSessions.map((session) => {
                const pct = session.total ? Math.round((session.correct / session.total) * 100) : 0;
                const pass = session.total > 0 && session.correct / session.total >= PASS_BENCHMARK;
                const flagCount = session.flaggedIds?.length ?? 0;
                return (
                  <li key={session.id}>
                    <button
                      type="button"
                      onClick={() => openResult(session.id)}
                      className="flex min-h-11 w-full items-center justify-between gap-3 py-2 text-left text-sm hover:text-brass"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-fg">
                          {modeLabel(
                            session.mode,
                            session.domain,
                            sessionExamId(session),
                            session.topic,
                          )}
                        </span>
                        <span className="block text-xs tabular-nums text-muted">
                          {now != null ? formatShortDate(session.at) : "—"} ·{" "}
                          {formatClock(session.durationMs)}
                          {flagCount > 0 ? ` · ${flagCount} flagged` : ""}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 text-right tabular-nums ${
                          pass ? "text-brass" : "text-muted"
                        }`}
                      >
                        <span className="block font-medium">{pct}%</span>
                        <span className="block text-xs">
                          {session.correct}/{session.total}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>

      <div>
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl">{isSaa ? "Readiness" : "Practice progress"}</h2>
            <p className="mt-1 text-sm text-muted">
              {isSaa
                ? "Associate domains, not the foundation set."
                : "Based on this module's question bank."}
            </p>
          </div>
          <ReadinessRing
            value={ready}
            label={isSaa ? "SAA-C03 readiness" : `${module.name} practice progress`}
          />
        </div>
        <label className="mt-4 block">
          <span className="sr-only">Search domains and topics</span>
          <input
            type="search"
            value={domainQuery}
            onChange={(event) => setDomainQuery(event.currentTarget.value)}
            placeholder="Find a domain or topic…"
            className="min-h-11 w-full rounded-lg border border-line bg-surface px-3 text-sm text-fg outline-none placeholder:text-muted focus:border-brass"
          />
        </label>
        {domainResults.length === 0 ? (
          <p className="mt-4 rounded-lg border border-line bg-surface p-4 text-sm text-muted">
            No domains or topics match “{domainQuery.trim()}”.
          </p>
        ) : (
          <ul className="mt-4 grid gap-2">
            {domainResults.map(({ domain, matchingTopics }) => {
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
        {isSaa && (
          <section
            aria-labelledby="study-videos-heading"
            className="mt-8 rounded-lg border border-line bg-surface p-4"
          >
            <h2 id="study-videos-heading" className="font-display text-xl">
              Study videos
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Optional YouTube lessons to pair with practice. Videos can age; use the question
              references and current AWS docs to check service details.
            </p>
            <ul className="mt-3 grid gap-3">
              {STUDY_VIDEOS.map((video) => (
                <li key={video.url} className="border-t border-line pt-3 first:border-0 first:pt-0">
                  <a
                    href={video.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="min-h-11 font-medium text-brass underline decoration-brass/50 underline-offset-4 hover:decoration-brass"
                  >
                    {video.title}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  <p className="mt-1 text-xs text-muted">{video.creator}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{video.detail}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <footer className="text-sm leading-relaxed text-muted lg:col-span-2">
        <p>
          Original study questions. Not an AWS exam, and not affiliated with Amazon Web Services.
          The published SAA-C03 passing score is a scaled 720 out of 1000.{" "}
          {Math.round(PASS_BENCHMARK * 100)}% in AWS Exam Prep is only a study benchmark.
        </p>
        <details
          className="mt-4"
          onToggle={() => {
            setResetArmed(false);
            setPendingImport(null);
            setTransferMsg(null);
          }}
        >
          <summary className="min-h-11 text-fg">Manage browser data</summary>
          <p className="mt-2">
            Back up or move your progress across browsers, or erase data stored on this device.
            Export includes completed history, notes, and saved sittings. An unfinished sitting is
            not included.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="tap tap-ghost" onClick={handleExport}>
              <Download className="size-4" aria-hidden="true" />
              Export JSON
            </button>
            <button
              type="button"
              className="tap tap-ghost"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="size-4" aria-hidden="true" />
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportFile}
            />
            {resetArmed ? (
              <button type="button" className="tap tap-ghost" onClick={resetProgress}>
                Erase progress
              </button>
            ) : (
              <button type="button" className="tap tap-ghost" onClick={() => setResetArmed(true)}>
                Reset progress
              </button>
            )}
          </div>
          {pendingImport != null && (
            <section
              aria-label="Confirm progress import"
              className="mt-3 rounded-lg border border-line bg-surface p-4"
            >
              <p className="leading-relaxed">
                Importing replaces saved progress on this device and clears any unfinished sitting.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="tap tap-primary" onClick={confirmImport}>
                  Replace progress
                </button>
                <button
                  type="button"
                  className="tap tap-ghost"
                  onClick={() => setPendingImport(null)}
                >
                  Cancel
                </button>
              </div>
            </section>
          )}
          {transferMsg && (
            <p
              role={transferMsg.ok ? "status" : "alert"}
              className={`mt-2 text-sm ${transferMsg.ok ? "text-brass" : "text-bad"}`}
            >
              {transferMsg.text}
            </p>
          )}
        </details>
      </footer>
    </div>
  );
}

function trendKey(session: SessionResult) {
  if (session.mode === "domain") return `domain:${session.domain ?? "unknown"}`;
  if (session.mode === "topic") {
    return `topic:${session.domain ?? ""}:${session.topic ?? "unknown"}`;
  }
  return session.mode;
}

function trendModeLabel(session: SessionResult) {
  return modeLabel(session.mode, session.domain, sessionExamId(session), session.topic);
}

function ScoreTrend({ sessions, label }: { sessions: SessionResult[]; label: string }) {
  const ordered = [...sessions].reverse();
  const width = 320;
  const height = 64;
  const pad = 6;
  const usableW = width - pad * 2;
  const usableH = height - pad * 2;
  const benchY = pad + usableH * (1 - PASS_BENCHMARK);
  const points = ordered.map((session, index) => {
    const score = session.total ? session.correct / session.total : 0;
    const x = ordered.length === 1 ? width / 2 : pad + (index / (ordered.length - 1)) * usableW;
    const y = pad + usableH * (1 - score);
    return { x, y, pass: score >= PASS_BENCHMARK, id: session.id };
  });
  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  return (
    <div className="mt-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-16 w-full overflow-visible"
        role="img"
        aria-label={`${label} score trend across last ${ordered.length} sittings`}
      >
        <line
          x1={pad}
          y1={benchY}
          x2={width - pad}
          y2={benchY}
          stroke="var(--color-line)"
          strokeDasharray="4 4"
        />
        <polyline
          fill="none"
          stroke="var(--color-brass)"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />
        {points.map((point) => (
          <circle
            key={point.id}
            cx={point.x}
            cy={point.y}
            r="3"
            fill={point.pass ? "var(--color-brass)" : "var(--color-muted)"}
          />
        ))}
      </svg>
      <p className="mt-1 text-xs text-muted">
        {label} · oldest → newest · dashed line marks {Math.round(PASS_BENCHMARK * 100)}%
      </p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-2.5 py-3">
      <dt className="text-xs tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 font-display text-2xl tabular-nums">{value}</dd>
    </div>
  );
}

function ReadinessRing({ value, label }: { value: number | null; label: string }) {
  const turns = value ?? 0;
  const valueLabel = value == null ? "—" : `${Math.round(value * 100)}`;
  return (
    <div
      className="grid size-20 shrink-0 place-items-center rounded-full"
      style={{
        background: `conic-gradient(var(--color-brass) ${turns}turn, var(--color-raised) 0turn)`,
      }}
      aria-label={value == null ? `${label} not started` : `${label} ${valueLabel} percent`}
    >
      <div className="grid size-16 place-items-center rounded-full bg-ink">
        <span className="font-display text-xl tabular-nums">{valueLabel}</span>
      </div>
    </div>
  );
}
