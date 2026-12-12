export function openableLink(value: unknown): string | null {
  if (typeof value !== "string" || value === "") {
    return null;
  }
  const parsed = parseUrl(value);
  if (
    parsed === null ||
    parsed.protocol !== "https:" ||
    parsed.username !== "" ||
    parsed.password !== ""
  ) {
    return null;
  }
  return parsed.href;
}

function parseUrl(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}
