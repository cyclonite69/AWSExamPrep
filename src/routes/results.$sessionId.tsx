import { createFileRoute } from "@tanstack/react-router";
import { ResultsView } from "@/components/results-view";

export const Route = createFileRoute("/results/$sessionId")({ component: ResultsPage });

function ResultsPage() {
  const { sessionId } = Route.useParams();
  return <ResultsView sessionId={sessionId} />;
}
