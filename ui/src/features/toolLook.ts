import type { MessageKey } from "../i18n";
import { Bot, FilePen, FileText, type IconGlyph, Search, Terminal, Wrench } from "../lib/ui";
import type { Tone } from "../lib/ui/tone";

export interface ToolLook {
  glyph: IconGlyph;
  verb: MessageKey;
  runningVerb?: MessageKey;
  doneTone?: Tone;
}

const looks = new Map<string, ToolLook>([
  ["Grep", { glyph: Search, verb: "tool.search" }],
  ["Glob", { glyph: Search, verb: "tool.search" }],
  ["Read", { glyph: FileText, verb: "tool.read" }],
  ["Agent", { glyph: Bot, verb: "tool.agent" }],
  ["Write", { glyph: FilePen, verb: "tool.write", doneTone: "sage" }],
  ["Edit", { glyph: FilePen, verb: "tool.edit", doneTone: "sage" }],
  ["MultiEdit", { glyph: FilePen, verb: "tool.edit", doneTone: "sage" }],
  ["Bash", { glyph: Terminal, verb: "tool.bash", runningVerb: "tool.bashRunning" }],
]);

const fallback: ToolLook = { glyph: Wrench, verb: "tool.other" };

export function toolLook(tool: string): ToolLook {
  return looks.get(tool) ?? fallback;
}

export function toolDoneTone(tool: string): Tone {
  return toolLook(tool).doneTone ?? "mu";
}

export function toolVerb(tool: string, running: boolean): MessageKey {
  const look = toolLook(tool);
  return running ? (look.runningVerb ?? look.verb) : look.verb;
}
