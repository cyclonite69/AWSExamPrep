import type { ErrorComponentProps } from "@tanstack/react-router";
import { TriangleAlert } from "lucide-react";

const FALLBACK_MESSAGE = "An unexpected error occurred. Try reloading the page.";

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  return FALLBACK_MESSAGE;
}

export function AppErrorComponent({ error, reset }: ErrorComponentProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-ink px-6 text-center text-fg">
      <span className="text-bad" aria-hidden="true">
        <TriangleAlert className="size-10" strokeWidth={2} />
      </span>
      <h1 className="font-display text-2xl font-medium">Something went wrong</h1>
      <p className="max-w-md text-sm leading-relaxed break-words text-muted">
        {errorMessage(error)}
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <button type="button" className="tap tap-primary" onClick={reset}>
          Try again
        </button>
        <a href="/" className="tap tap-ghost">
          Back to exam modules
        </a>
      </div>
    </main>
  );
}
