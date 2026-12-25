import { PROTOCOL_VERSION } from "../protocol/constants";

export type FixtureFrame = { t: string } & Record<string, unknown>;

function at(hour: number, minute: number, second = 0): number {
  return Date.UTC(2026, 11, 16, hour, minute, second);
}

function human(who: string, text: string, sentAt: number, origin?: string): FixtureFrame {
  return {
    t: "human",
    who,
    text,
    attachments: [],
    at_ms: sentAt,
    ...(origin === undefined ? {} : { origin }),
  };
}

function assignment(text: string, sentAt: number): FixtureFrame {
  return { ...human("handoff", text, sentAt), delegated: true };
}

function chunk(text: string, sentAt: number): FixtureFrame {
  return { t: "chunk", text, at_ms: sentAt };
}

function reply(text: string, cost: number, sentAt: number): FixtureFrame {
  return { t: "reply", text, done: true, outcome: "", cost, at_ms: sentAt };
}

function toolStarted(id: string, tool: string, detail: string, sentAt: number): FixtureFrame {
  return {
    t: "status",
    text: "",
    tool_call: { id, tool, detail, state: "started", at: new Date(sentAt).toISOString() },
    at_ms: sentAt,
  };
}

function toolDone(
  id: string,
  tool: string,
  detail: string,
  sentAt: number,
  lines: { added?: number; removed?: number } = {},
): FixtureFrame {
  return {
    t: "tool_done",
    tool_call: {
      id,
      tool,
      detail,
      state: "succeeded",
      at: new Date(sentAt).toISOString(),
      ...lines,
    },
    at_ms: sentAt,
  };
}

const inventoryRequest = human(
  "Shan",
  "Fais l’inventaire de tout ce que le client lit du protocole et propose le schéma JSON neutre. Pas de code tant que je n’ai pas validé la liste.",
  at(14, 2),
  "discord",
);

export const salonTurns: Record<string, FixtureFrame[]> = {
  "protocole-client": [
    inventoryRequest,
    chunk(
      "Je découpe : @inventaire-tui lit les clients, @schema-draft prépare le schéma dès que la liste est figée. @revue-schema relira à la fin.",
      at(14, 3),
    ),
    reply("", 0, at(14, 3)),
    human(
      "Shan",
      "@schema-draft garde `legacy.status_v1` en déprécié pour une version, on le retire avec la migration.",
      at(14, 8, 10),
      "discord",
    ),
    chunk(
      "Noté pour tous les fils. @revue-schema tu peux commencer sur ce qui est écrit.",
      at(14, 8, 20),
    ),
    reply("", 0, at(14, 8, 20)),
  ],
  "inventaire-tui": [
    assignment(
      "lis le client TUI et liste chaque message du protocole qu’il consomme, avec le fichier et la ligne. Lecture seule, rends-moi un tableau.",
      at(14, 3, 10),
    ),
    chunk(
      "@Claude liste prête : 23 messages lus par au moins un client, 3 orphelins. Détail dans `#inventaire-tui`.",
      at(14, 6),
    ),
    reply("", 0.31, at(14, 6)),
    human(
      "schema-draft",
      "@inventaire-tui `approval.request` porte un champ `expires_at` côté TUI, mais pas côté Discord. Lequel fait foi ?",
      at(14, 6, 40),
    ),
    chunk(
      "Le TUI. Discord recalcule l’expiration à partir du jalon, il n’a pas besoin du champ.",
      at(14, 7),
    ),
    reply("", 0.31, at(14, 7)),
  ],
  "schema-draft": [
    assignment(
      "La liste est figée, écris le schéma JSON neutre des messages que les clients lisent.",
      at(14, 6, 10),
    ),
    toolStarted("ecriture", "Write", "core/contracts/schema.go", at(14, 7, 30)),
    toolDone("ecriture", "Write", "core/contracts/schema.go", at(14, 7, 40), { added: 96 }),
    toolStarted("essais", "Bash", "go test ./core/contracts/...", at(14, 8)),
  ],
  "revue-schema": [
    assignment("Relis le schéma proposé et signale les champs ambigus.", at(14, 8, 30)),
  ],
};

export function fixtureEventLines(
  turns: Record<string, FixtureFrame[]>,
  session: string,
): string[] {
  return (turns[session] ?? []).map((frame, index) =>
    JSON.stringify({ protocol: PROTOCOL_VERSION, session, seq: index + 1, ...frame }),
  );
}

interface TimedLine {
  session: string;
  line: string;
  sentAt: number;
}

function sentAtOf(frame: FixtureFrame): number {
  return typeof frame.at_ms === "number" ? frame.at_ms : 0;
}

function timedLines(turns: Record<string, FixtureFrame[]>, session: string): TimedLine[] {
  const frames = turns[session] ?? [];
  return fixtureEventLines(turns, session).map((line, index) => ({
    session,
    line,
    sentAt: Math.max(...frames.slice(0, index + 1).map(sentAtOf)),
  }));
}

export function interleavedLines(turns: Record<string, FixtureFrame[]>): Array<[string, string]> {
  return Object.keys(turns)
    .flatMap((session) => timedLines(turns, session))
    .sort((left, right) => left.sentAt - right.sentAt)
    .map(({ session, line }) => [session, line]);
}
