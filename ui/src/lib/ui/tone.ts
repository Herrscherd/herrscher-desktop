export type Tone =
  | "fg"
  | "tx"
  | "mu"
  | "di"
  | "ok"
  | "warn"
  | "err"
  | "info"
  | "agent"
  | "claude"
  | "sage"
  | "pri"
  | "title";

export type Gap = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 8;

export type Wash = "foot" | "warn-faint";

export const washTokens: Record<Wash, string> = {
  foot: "var(--foot)",
  "warn-faint": "var(--warn-faint)",
};
