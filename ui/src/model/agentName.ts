export type NameProblem = "empty" | "invalid" | "taken";

const maxNameLength = 64;
const edgeSeparators = /^[-_]+|[-_]+$/g;

function lowerCaseLikeDaemon(raw: string): string {
  return Array.from(raw, (char) => Array.from(char.toLowerCase())[0] ?? "").join("");
}

export function slugAgentName(raw: string): string {
  const slug = lowerCaseLikeDaemon(raw.trim())
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(edgeSeparators, "");
  return slug.slice(0, maxNameLength).replace(edgeSeparators, "");
}

export function agentNameProblem(raw: string, taken: readonly string[]): NameProblem | null {
  if (raw.trim() === "") {
    return "empty";
  }
  const slug = slugAgentName(raw);
  if (slug === "") {
    return "invalid";
  }
  return taken.includes(slug) ? "taken" : null;
}
