import type { MessageKey } from "../i18n";
import {
  BookOpen,
  Bot,
  FileDiff,
  FileText,
  type IconGlyph,
  Pencil,
  Search,
  Split,
  Terminal,
  Wrench,
} from "../lib/ui";
import type { Tone } from "../lib/ui/tone";
import type { StepRun } from "../model/transcript";

export interface FoldedLook {
  key: MessageKey;
  glyph?: IconGlyph;
  tone?: Tone;
  threadsKey?: MessageKey;
  placesKey?: MessageKey;
  countOf: (run: StepRun) => number;
  names: boolean;
}

export interface ToolLook {
  glyph: IconGlyph;
  stepGlyph?: IconGlyph;
  verb: MessageKey;
  runningVerb?: MessageKey;
  doneTone?: Tone;
  subjectTone?: Tone;
  request?: MessageKey;
  folded?: FoldedLook;
}

function filesRead(run: StepRun): number {
  const counts = new Map(run.entries.map((entry) => [entry.detail, entry.files ?? 1]));
  return [...counts.values()].reduce((total, files) => total + files, 0);
}

const looks = new Map<string, ToolLook>([
  ["Grep", { glyph: Search, verb: "tool.search" }],
  ["Glob", { glyph: Search, verb: "tool.search" }],
  [
    "Read",
    {
      glyph: FileText,
      stepGlyph: BookOpen,
      verb: "tool.read",
      request: "approval.request.read",
      folded: {
        key: "tool.readMany",
        placesKey: "tool.readFiles",
        countOf: filesRead,
        names: true,
      },
    },
  ],
  [
    "Agent",
    {
      glyph: Bot,
      verb: "tool.agent",
      doneTone: "agent",
      subjectTone: "agent-soft",
      folded: {
        key: "tool.agentMany",
        glyph: Split,
        tone: "agent-soft",
        threadsKey: "tool.agentThreads",
        countOf: (run) => run.entries.length,
        names: false,
      },
    },
  ],
  [
    "Write",
    {
      glyph: Pencil,
      stepGlyph: FileDiff,
      verb: "tool.write",
      doneTone: "sage",
      request: "approval.request.write",
    },
  ],
  [
    "Edit",
    {
      glyph: Pencil,
      stepGlyph: FileDiff,
      verb: "tool.edit",
      doneTone: "sage",
      request: "approval.request.edit",
    },
  ],
  [
    "MultiEdit",
    {
      glyph: Pencil,
      stepGlyph: FileDiff,
      verb: "tool.edit",
      doneTone: "sage",
      request: "approval.request.edit",
    },
  ],
  [
    "Bash",
    {
      glyph: Terminal,
      verb: "tool.bash",
      runningVerb: "tool.bashRunning",
      request: "approval.request.command",
    },
  ],
]);

const fallback: ToolLook = { glyph: Wrench, verb: "tool.other" };

export function toolLook(tool: string): ToolLook {
  return looks.get(tool) ?? fallback;
}

export function stepGlyph(tool: string): IconGlyph {
  const look = toolLook(tool);
  return look.stepGlyph ?? look.glyph;
}

export function toolFolds(tool: string): boolean {
  return toolLook(tool).folded !== undefined;
}

export interface FoldedRun {
  look: FoldedLook;
  count: number;
}

export function foldedKey({ look, count }: FoldedRun, threads: number): MessageKey {
  return threads >= count ? (look.threadsKey ?? look.key) : look.key;
}

export function foldedCount(run: StepRun): FoldedRun | null {
  const look = toolLook(run.entries[0]?.tool ?? "").folded;
  const count = look?.countOf(run) ?? 0;
  return look === undefined || count < 2 ? null : { look, count };
}

export function runPlaces(run: StepRun): string[] {
  return [...new Set(run.entries.flatMap(({ paths }) => paths ?? []))];
}

export function toolSubjectTone(tool: string): Tone | null {
  return toolLook(tool).subjectTone ?? null;
}

export function toolDoneTone(tool: string): Tone {
  return toolLook(tool).doneTone ?? "mu";
}

export function toolVerb(tool: string, running: boolean): MessageKey {
  const look = toolLook(tool);
  return running ? (look.runningVerb ?? look.verb) : look.verb;
}
