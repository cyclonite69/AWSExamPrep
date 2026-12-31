import { useRef, useState, type ChangeEvent } from "react";
import { Download, Upload } from "lucide-react";
import { EXAM_MODULES, type ExamId } from "@/data/types";
import { questionsForExam } from "@/data/engine";
import { MAX_PROGRESS_IMPORT_BYTES, type ActiveSession, type ImportOutcome } from "@/store/study";

const STUDY_VIDEOS = [
  {
    examId: "saa-c03",
    title: "AWS Solutions Architect Associate (SAA-C03) full course",
    creator: "Andrew Brown · freeCodeCamp",
    detail: "A long-form course covering core AWS services and architecture topics.",
    url: "https://www.youtube.com/watch?v=c3Cn4xYfxJY",
  },
  {
    examId: "saa-c03",
    title: "50 SAA-C03 certification questions, solved",
    creator: "KnowledgeCatch · 2025",
    detail: "A shorter scenario walkthrough. Pause before each answer and reason it out.",
    url: "https://www.youtube.com/watch?v=NryqdLtfGWg",
  },
  {
    examId: "clf-c02",
    title: "AWS Certified Cloud Practitioner Certification Course (CLF-C02)",
    creator: "Andrew Brown · freeCodeCamp",
    detail:
      "A long-form CLF-C02 course. Cross-check service details against the current exam guide.",
    url: "https://www.youtube.com/watch?v=NhDYbskXRgc",
  },
  {
    examId: "clf-c02",
    title: "AWS Certified Cloud Practitioner Certification Course 2026 (CLF-C02)",
    creator: "Andrew Brown · freeCodeCamp",
    detail:
      "A newer CLF-C02 course covering the exam objectives. Check the current exam guide for changes.",
    url: "https://www.youtube.com/watch?v=7HKot-brXFE",
  },
  {
    examId: "scs-c02",
    title: "How to Prepare for AWS Certified Security Specialty (Part 1)",
    creator: "AWS Events · re:Inforce 2024",
    detail:
      "An AWS-led exam-prep session covering the certification, preparation resources, and a security concept.",
    url: "https://www.youtube.com/watch?v=wWg2qILZkhk",
  },
  {
    examId: "scs-c02",
    title: "AWS re:Inforce | AWS On Air: Security Specialty Exam Prep",
    creator: "AWS Events · re:Inforce 2023",
    detail: "An AWS-led exam-prep session with free training resources and certification guidance.",
    url: "https://www.youtube.com/watch?v=y_xPk5Z1xXs",
  },
] as const;

export function ExamModulePicker({
  selectedExam,
  onSelect,
}: {
  selectedExam: ExamId;
  onSelect: (examId: ExamId) => void;
}) {
  return (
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
              onClick={() => onSelect(item.id)}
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
                {count} questions · {item.timedExams ? "timed mocks available" : "practice bank"}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function StudyVideos({ selectedExam }: { selectedExam: ExamId }) {
  return (
    <section
      aria-labelledby="study-videos-heading"
      className="mt-8 rounded-lg border border-line bg-surface p-4"
    >
      <h2 id="study-videos-heading" className="font-display text-xl">
        Study videos
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        Optional YouTube lessons to pair with practice. Videos can age; use the question references
        and current AWS docs to check service details.
      </p>
      <ul className="mt-3 grid gap-3">
        {STUDY_VIDEOS.filter((video) => video.examId === selectedExam).map((video) => (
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
  );
}

export function ProgressTools({
  active,
  exportProgress,
  importProgress,
  resetProgress,
}: {
  active: ActiveSession | null;
  exportProgress: () => string;
  importProgress: (raw: string) => ImportOutcome;
  resetProgress: () => void;
}) {
  const [resetArmed, setResetArmed] = useState(false);
  const [transferMsg, setTransferMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingImport, setPendingImport] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  return (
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
        Back up or move your progress across browsers, or erase data stored on this device. Export
        includes completed history, notes, and saved sittings. An unfinished sitting is not
        included.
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
            <button type="button" className="tap tap-ghost" onClick={() => setPendingImport(null)}>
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
  );
}
