import {
  CircleDashed,
  Feather,
  FileText,
  GitPullRequest,
  type IconGlyph,
  ImageGlyph,
  type Tone,
} from "../lib/ui";

export interface SoulTemplateLook {
  glyph: IconGlyph;
  tone: Tone;
}

const looks: ReadonlyMap<string, SoulTemplateLook> = new Map<string, SoulTemplateLook>([
  ["feather", { glyph: Feather, tone: "tx" }],
  ["git-pull-request", { glyph: GitPullRequest, tone: "agent-soft" }],
  ["image", { glyph: ImageGlyph, tone: "warn-soft" }],
  ["circle-dashed", { glyph: CircleDashed, tone: "di" }],
]);

export function soulTemplateLook(icon: string): SoulTemplateLook {
  return looks.get(icon) ?? { glyph: FileText, tone: "mu" };
}
