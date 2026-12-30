import { createFileRoute } from "@tanstack/react-router";
import { QuizView } from "@/components/quiz-view";

export const Route = createFileRoute("/quiz")({ component: QuizView });
