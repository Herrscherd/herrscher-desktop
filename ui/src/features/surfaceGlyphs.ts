import {
  CodeXml,
  FileDiff,
  FolderTree,
  GitPullRequest,
  Globe,
  type IconGlyph,
  LinkGlyph,
  MessageSquareText,
  PhoneGlyph,
  SquareTerminal,
} from "../lib/ui";
import type { SurfaceId } from "../model/surfaceMenu";

export const surfaceGlyphs: Record<SurfaceId, IconGlyph> = {
  browser: Globe,
  terminal: SquareTerminal,
  files: FolderTree,
  diff: FileDiff,
  pullRequest: GitPullRequest,
  links: LinkGlyph,
  device: PhoneGlyph,
  aside: MessageSquareText,
  editor: CodeXml,
};
