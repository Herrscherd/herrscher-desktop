import { type Hue, hues } from "../lib/ui/hue";
import type { Voice } from "./channelFeed";
import type { Entry, Transcript } from "./events";
import { byLaunch, type Session } from "./sessions";
import { subagentTree } from "./subagents";

export interface ChannelRow {
  name: string;
  entry: Entry;
  order: number;
}

export type Arrivals = Record<string, Record<string, number> | undefined>;

function instantOf(entry: Entry): number | null {
  return entry.kind === "tool" ? (entry.since ?? entry.endedAt) : entry.at;
}

interface DatedRow extends ChannelRow {
  instant: number;
}

export function channelRows(
  names: readonly string[],
  transcripts: Record<string, Transcript | undefined>,
  arrivals: Arrivals,
): ChannelRow[] {
  const rows: DatedRow[] = [];
  for (const name of names) {
    const transcript = transcripts[name];
    if (transcript === undefined) {
      continue;
    }
    const known = arrivals[name] ?? {};
    let instant = 0;
    for (const entry of transcript.entries) {
      instant = Math.max(instant, instantOf(entry) ?? 0);
      rows.push({ name, entry, order: known[entry.key] ?? Number.MAX_SAFE_INTEGER, instant });
    }
  }
  return rows
    .sort((left, right) => left.instant - right.instant || left.order - right.order)
    .map(({ name, entry, order }) => ({ name, entry, order }));
}

export interface AgentPaint {
  color: string;
  ink: string;
  tint: string;
}

export type AgentPaints = ReadonlyMap<string, AgentPaint>;

function paintOf(hue: Hue): AgentPaint {
  return {
    color: `var(--hue-${hue})`,
    ink: `var(--hue-${hue}-soft)`,
    tint: `var(--hue-${hue}-tint)`,
  };
}

export const principalPaint: AgentPaint = {
  color: "var(--fg)",
  ink: "var(--fg)",
  tint: "var(--principal-tint)",
};

export const humanPaint: AgentPaint = {
  color: "var(--account-tint-1)",
  ink: "var(--tx)",
  tint: "var(--principal-tint)",
};

export function paintFor(paints: AgentPaints, voice: Voice): AgentPaint {
  if (voice.speaker === "principal") {
    return principalPaint;
  }
  return (voice.speaker === "agent" ? paints.get(voice.name) : undefined) ?? humanPaint;
}

export function agentPaints(sessions: Session[], root: string): AgentPaints {
  const agents = subagentTree(sessions, root)
    .map((row) => row.session)
    .sort(byLaunch);
  return new Map(
    agents.map((agent, index) => [agent.name, paintOf(hues[index % hues.length] ?? hues[0])]),
  );
}
