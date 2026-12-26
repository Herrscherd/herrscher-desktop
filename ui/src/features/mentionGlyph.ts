import {
  CircleCheckBig,
  CircleDot,
  GitMerge,
  GitPullRequest,
  GitPullRequestClosed,
  GitPullRequestDraft,
  type IconGlyph,
  type Tone,
} from "../lib/ui";
import { type Mentionable, type MentionStanding, mentionStanding } from "../model/mention";

interface MentionGlyph {
  glyph: IconGlyph;
  tone: Tone;
}

const pullGlyphs: Record<MentionStanding, MentionGlyph> = {
  open: { glyph: GitPullRequest, tone: "sage" },
  draft: { glyph: GitPullRequestDraft, tone: "di" },
  merged: { glyph: GitMerge, tone: "agent" },
  closed: { glyph: GitPullRequestClosed, tone: "ci-failed" },
};

const issueGlyphs: Record<MentionStanding, MentionGlyph> = {
  ...pullGlyphs,
  open: { glyph: CircleDot, tone: "sage" },
  closed: { glyph: CircleCheckBig, tone: "agent" },
};

export function mentionGlyph(mentionable: Mentionable): MentionGlyph {
  const glyphs = mentionable.kind === "pull" ? pullGlyphs : issueGlyphs;
  return glyphs[mentionStanding(mentionable)];
}
