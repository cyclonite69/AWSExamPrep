import type { QuestionReference } from "@/data/types";

export function QuestionReferences({ references }: { references?: QuestionReference[] }) {
  if (!references?.length) return null;

  return (
    <section aria-label="Question references" className="mt-4 rounded-lg border border-line p-4">
      <h3 className="text-sm font-medium text-fg">Read more</h3>
      <ul className="mt-2 grid gap-2">
        {references.map((reference) => (
          <li key={reference.url}>
            <a
              href={reference.url}
              target="_blank"
              rel="noreferrer noopener"
              className="text-sm text-brass underline decoration-brass/50 underline-offset-4 hover:decoration-brass"
            >
              {reference.title}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
