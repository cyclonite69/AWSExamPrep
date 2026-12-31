export function sessionIdFromPath(pathname: string): string | null {
  if (!pathname.startsWith("/results/")) return null;
  try {
    const id = decodeURIComponent(pathname.slice("/results/".length));
    return id.trim() ? id : null;
  } catch {
    return null;
  }
}
