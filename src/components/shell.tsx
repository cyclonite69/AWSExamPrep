import type { ReactNode } from "react";
import { examModule } from "@/data/types";
import { sessionExamId } from "@/store/study";
import { Mark } from "@/components/mark";
import { useStudy } from "@/store/study";

export function Shell({ children }: { children: ReactNode }) {
  const openHome = useStudy((state) => state.openHome);
  const view = useStudy((state) => state.view);
  const hydrated = useStudy((state) => state.hydrated);
  const selectedExam = useStudy((state) => state.selectedExam);
  const active = useStudy((state) => state.active);
  const sessions = useStudy((state) => state.sessions);
  const resultId = useStudy((state) => state.resultId);
  const currentResult = sessions.find((session) => session.id === resultId) ?? sessions[0];
  const currentExam =
    view === "quiz" && active?.examId
      ? active.examId
      : view === "results" && currentResult
        ? sessionExamId(currentResult)
        : selectedExam;

  return (
    <div className="min-h-screen overflow-x-hidden bg-ink text-fg">
      <header className="sticky top-0 z-10 border-b border-line bg-ink/95">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3 md:px-8">
          <button
            type="button"
            onClick={openHome}
            className="flex min-h-11 items-center gap-2 rounded-md pr-2"
            aria-current={view === "home" ? "page" : undefined}
          >
            <Mark className="size-8 text-brass" />
            <span className="font-display text-xl leading-none tracking-tight">AWS Exam Prep</span>
          </button>
          <p className="text-xs font-medium tracking-widest text-brass">
            {examModule(currentExam).code}
          </p>
        </div>
      </header>
      <main aria-busy={!hydrated} className="mx-auto w-full max-w-5xl px-4 py-6 md:px-8 md:py-10">
        {children}
      </main>
    </div>
  );
}
