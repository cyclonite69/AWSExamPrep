export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="12.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M16 5.25v4.2M16 22.55v4.2M5.25 16h4.2M22.55 16h4.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path d="M16 8.2 19.2 16 16 23.8 12.8 16Z" fill="currentColor" />
    </svg>
  );
}
