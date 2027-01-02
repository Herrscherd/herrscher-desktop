export type Tone =
  | "fg"
  | "tx"
  | "mu"
  | "di"
  | "faint"
  | "ok"
  | "warn"
  | "err"
  | "ci-failed"
  | "info"
  | "agent"
  | "sage"
  | "pri"
  | "pri-soft"
  | "merged"
  | "title"
  | "title-active"
  | "warn-soft"
  | "agent-soft"
  | "info-soft"
  | "err-soft";

export type VerdictTone = "unreviewed" | "keep" | "maybe" | "reject";

export type Gap = 0 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8;

export type Wash = "foot" | "line" | "picked" | "warn-faint" | "info-faint";

export const washTokens: Record<Wash, string> = {
  foot: "var(--foot)",
  line: "var(--line)",
  picked: "var(--row-picked)",
  "warn-faint": "var(--warn-faint)",
  "info-faint": "var(--info-faint)",
};
