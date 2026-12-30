import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Download, Upload } from "lucide-react";
import {
  climbFocus,
  domainStat,
  dueQuestionIds,
  formatClock,
  missedQuestionIds,
  modeLabel,
  readiness,
  saaPool,
  type Mode,
} from "@/data/engine";
import { DOMAINS, PASS_BENCHMARK, type DomainId } from "@/data/types";
import { QUESTIONS } from "@/data/questions";
import { MAX_PROGRESS_IMPORT_BYTES, useStudy, type SessionResult } from "@/store/study";

const STEPS = [
  "Cloud Practitioner foundations (CLF-C02)",
  "EC2, S3, EBS, VPC, security groups, IAM",
  "RDS, DynamoDB, high availability, and cost",
  "Timed mini exam, then a 65-question mock drawn from the SAA bank",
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
  const [armed, setArmed] = useState<null | "mini" | "full">(null);
  const [resetArmed, setResetArmed] = useState(false);
  const [hold, setHold] = useState<string | null>(null);
  const [domainQuery, setDomainQuery] = useState("");
  const [now, setNow] = useState<number | null>(null);
  const [transferMsg, setTransferMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNow(Date.now());
    if (active?.limitMs == null) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active?.id, active?.limitMs]);

  function launch(mode: Mode, domain?: DomainId) {
    const key = `${mode}:${domain ?? ""}`;
    if (active?.limitMs != null && hold !== key) {
      setHold(key);
      return;
    }
    setHold(null);
    start(mode, domain);
  }

  function handleExport() {
    const json = exportProgress();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const stamp = new Date().toISOString().slice(0, 10);
    const link = document.createElement("a");
    link.href = url;
    link.download = `meridian-progress-${stamp}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setTransferMsg({ ok: true, text: "Exported progress JSON." });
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
      const outcome = importProgress(await file.text());
      if (outcome.ok) {
        setTransferMsg({
          ok: true,
          text: `Imported ${outcome.questions} questions and ${outcome.sessions} sittings.`,
        });
      } else {
        setTransferMsg({ ok: false, text: outcome.error });
      }
    } catch {
      setTransferMsg({ ok: false, text: "Could not read this progress file." });
    }
  }

  const focus = climbFocus(lastByQuestion);
  const ready = readiness(lastByQuestion);
  const answered = Object.keys(lastByQuestion).length;
  const correct = Object.values(lastByQuestion).filter((item) => item.correct).length;
  const missedCount = missedQuestionIds(lastByQuestion).length;
  const dueCount = now == null ? 0 : dueQuestionIds(lastByQuestion, now).length;
  const saaCount = saaPool().length;
  const accuracy = answered ? Math.round((correct / answered) * 100) : null;
  const resumeLeft =
    active?.limitMs != null && now != null
      ? Math.max(0, active.startedAt + active.limitMs - now)
      : null;
  const normalizedDomainQuery = domainQuery.trim().toLowerCase();
  const domainResults = DOMAINS.map((domain) => {
    const topics = [
      ...new Set(
        QUESTIONS.filter((question) => question.domain === domain.id).map(
          (question) => question.topic,
        ),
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
  }).filter((item) => item.visible);

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
      <div>
        <p className="text-sm font-medium tracking-wide text-brass">
          Solutions Architect – Associate
        </p>
        <h1 className="mt-2 font-display text-4xl leading-tight text-fg md:text-5xl">
          From practitioner to architect.
        </h1>
        <p className="mt-3 max-w-xl text-pretty leading-relaxed text-muted">
          Climb from Cloud Practitioner foundations into SAA-C03 scenarios. Each answer explains why
          the other choices lose.
        </p>

        <ol className="mt-6 grid gap-2">
          {STEPS.map((step, index) => (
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
                ? `Resume exam · ${formatClock(resumeLeft)} left`
                : "Resume sitting"}
            </button>
          )}
          <button
            type="button"
            className={active ? "tap tap-ghost w-full" : "tap tap-primary w-full"}
            onClick={() => launch("climb")}
          >
            {active ? "New climb" : answered === 0 ? "Start the climb" : "Next 10 questions"}
          </button>
          <p className="text-sm leading-relaxed text-muted">
            {focus.reason}
            {dueCount > 0 ? ` ${dueCount} due for review.` : ""}
          </p>
          {hold && (
            <p className="text-sm leading-relaxed text-bad">
              A timed exam is still running. Choose the same set again to abandon it.
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className="tap tap-ghost" onClick={() => launch("foundation")}>
              Foundations
            </button>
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
              className="tap tap-ghost col-span-2"
              onClick={() => setArmed(armed === "full" ? null : "full")}
              aria-expanded={armed === "full"}
            >
              Full mock · 65 of {saaCount} questions
            </button>
            <button
              type="button"
              className="tap tap-ghost col-span-2"
              onClick={() => launch("all-saa")}
            >
              All SAA · {saaCount} questions
            </button>
            {missedCount > 0 && (
              <button
                type="button"
                className="tap tap-ghost col-span-2"
                onClick={() => launch("missed")}
              >
                Missed bank · {missedCount} {missedCount === 1 ? "question" : "questions"}
              </button>
            )}
          </div>
          {armed && (
            <section
              aria-label={`${armed === "mini" ? "Mini exam" : "Full mock"} start options`}
              className="rounded-lg border border-line bg-surface p-4"
            >
              <p className="leading-relaxed">
                {armed === "mini"
                  ? "20 questions, 40 minutes, weighted toward the four SAA-C03 domains. No answers until you submit. The clock keeps running if you leave."
                  : `65 questions drawn from the ${saaCount}-question SAA-C03 bank, weighted to the exam domains. 130 minutes; answers appear after you submit. The clock keeps running if you leave.`}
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

        {sessions.length > 0 && (
          <section className="mt-6 rounded-lg border border-line bg-surface p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-medium text-fg">Recent sittings</h2>
              <span className="text-xs tabular-nums text-muted">{sessions.length} saved</span>
            </div>
            {sessions.length >= 2 && <ScoreTrend sessions={sessions} />}
            <ul className="mt-3 max-h-64 divide-y divide-line overflow-y-auto">
              {sessions.map((session) => {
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
                          {modeLabel(session.mode, session.domain)}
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
            <h2 className="font-display text-2xl">Readiness</h2>
            <p className="mt-1 text-sm text-muted">Associate domains, not the foundation set.</p>
          </div>
          <ReadinessRing value={ready} />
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
              const stat = domainStat(domain.id, lastByQuestion);
              const width = Math.round(stat.credit * 100);
              return (
                <li key={domain.id}>
                  <button
                    type="button"
                    onClick={() => launch("domain", domain.id)}
                    className="w-full rounded-lg border border-line bg-surface px-3 py-3 text-left"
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
                    {matchingTopics.length > 0 && (
                      <span className="mt-2 block text-xs leading-relaxed text-brass">
                        Matching topics: {matchingTopics.join(", ")}
                      </span>
                    )}
                    <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-raised">
                      <span className="block h-full bg-brass" style={{ width: `${width}%` }} />
                    </span>
                    <span className="mt-2 block text-xs tabular-nums text-muted">
                      {stat.seen === 0
                        ? `${stat.total} questions · not started`
                        : `${stat.correct}/${stat.seen} correct · ${stat.total} in the bank`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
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
      </div>

      <footer className="text-sm leading-relaxed text-muted lg:col-span-2">
        <p>
          Original study questions. Not an AWS exam, and not affiliated with Amazon Web Services.
          The published SAA-C03 passing score is a scaled 720 out of 1000.{" "}
          {Math.round(PASS_BENCHMARK * 100)}% in Meridian is only a study benchmark.
        </p>
        <details
          className="mt-4"
          onToggle={() => {
            setResetArmed(false);
            setTransferMsg(null);
          }}
        >
          <summary className="min-h-11 text-fg">Manage browser data</summary>
          <p className="mt-2">
            Back up or move your progress across browsers, or erase data stored on this device.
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

function ScoreTrend({ sessions }: { sessions: SessionResult[] }) {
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
        aria-label={`Score trend across last ${ordered.length} sittings`}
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
        Oldest → newest · dashed line marks {Math.round(PASS_BENCHMARK * 100)}% benchmark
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

function ReadinessRing({ value }: { value: number | null }) {
  const turns = value ?? 0;
  const label = value == null ? "—" : `${Math.round(value * 100)}`;
  return (
    <div
      className="grid size-20 shrink-0 place-items-center rounded-full"
      style={{
        background: `conic-gradient(var(--color-brass) ${turns}turn, var(--color-raised) 0turn)`,
      }}
      aria-label={
        value == null ? "Associate readiness not started" : `Associate readiness ${label} percent`
      }
    >
      <div className="grid size-16 place-items-center rounded-full bg-ink">
        <span className="font-display text-xl tabular-nums">{label}</span>
      </div>
    </div>
  );
}
