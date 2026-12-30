import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { HomeView } from "@/components/home-view";
import { QuizView } from "@/components/quiz-view";
import { ResultsView } from "@/components/results-view";
import { Shell } from "@/components/shell";
import { useStudy } from "@/store/study";

export const Route = createFileRoute("/")({ component: Page });

function Page() {
  const view = useStudy((state) => state.view);

  useEffect(() => {
    void Promise.resolve(useStudy.persist.rehydrate());
  }, []);

  return (
    <Shell>
      {view === "quiz" ? <QuizView /> : view === "results" ? <ResultsView /> : <HomeView />}
    </Shell>
  );
}
