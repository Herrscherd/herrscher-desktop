import { PROTOCOL_VERSION } from "../protocol/constants";
import type { ToolCallState } from "../protocol/types";

export type FixtureFrame = { t: string } & Record<string, unknown>;

export const mainSession = "hr-286";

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

interface InjectedPart {
  part: string;
  tokens: number;
  items: number;
}

function reply(
  text: string,
  cost: number,
  sentAt: number,
  injected: InjectedPart[] = [],
): FixtureFrame {
  return {
    t: "reply",
    text,
    done: true,
    outcome: "",
    cost,
    at_ms: sentAt,
    ...(injected.length === 0 ? {} : { injected }),
  };
}

interface ToolResult {
  added?: number;
  removed?: number;
  paths?: string[];
  matches?: number;
  summary?: string;
}

function toolFrame(
  t: "status" | "tool_done",
  state: ToolCallState,
  call: { id: string; tool: string; detail: string } & ToolResult,
  sentAt: number,
): FixtureFrame {
  return {
    t,
    text: "",
    tool_call: { ...call, state, at: new Date(sentAt).toISOString() },
    at_ms: sentAt,
  };
}

function toolStarted(id: string, tool: string, detail: string, sentAt: number): FixtureFrame {
  return toolFrame("status", "started", { id, tool, detail }, sentAt);
}

function toolDone(
  id: string,
  tool: string,
  detail: string,
  sentAt: number,
  result: ToolResult = {},
): FixtureFrame {
  return toolFrame("tool_done", "succeeded", { id, tool, detail, ...result }, sentAt);
}

const inventoryRequest = human(
  "Shan",
  "Fais l’inventaire de tout ce que le client lit du protocole et propose le schéma JSON neutre. Pas de code tant que je n’ai pas validé la liste.",
  at(14, 2),
  "discord",
);

export const salonTurns: Record<string, FixtureFrame[]> = {
  [mainSession]: [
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

const checked = "✓";
const absent = "non";
const kept = "🟢 garder";
const dropped = "🔴 retirer";

const readMessages: Array<[string, string, string, string, string]> = [
  ["session.delta", checked, checked, checked, kept],
  ["approval.request", checked, checked, checked, kept],
  ["legacy.status_v1", absent, checked, absent, dropped],
  ["session.started", checked, checked, checked, kept],
  ["session.closed", checked, checked, checked, kept],
  ["session.renamed", checked, checked, checked, kept],
  ["turn.started", checked, checked, checked, kept],
  ["turn.finished", checked, checked, checked, kept],
  ["turn.interrupted", checked, checked, checked, kept],
  ["tool.started", checked, checked, checked, kept],
  ["tool.finished", checked, checked, checked, kept],
  ["approval.answered", checked, checked, checked, kept],
  ["approval.expired", checked, checked, checked, kept],
  ["subagent.started", checked, checked, checked, kept],
  ["subagent.finished", checked, checked, checked, kept],
  ["context.usage", checked, checked, absent, kept],
  ["cost.tick", checked, absent, checked, kept],
  ["artifact.update", checked, absent, checked, kept],
  ["legacy.status_v0", absent, checked, absent, dropped],
  ["legacy.heartbeat", absent, checked, absent, dropped],
  ["terminal.resize", absent, checked, absent, kept],
  ["terminal.focus", absent, checked, absent, kept],
  ["terminal.scroll", absent, checked, absent, kept],
];

const inventoryReply = [
  "Le client lit **23 messages**, dont 6 seulement dans le TUI. Trois ne servent plus : je propose de les retirer avec le legacy.",
  "",
  "### Messages lus par les clients",
  "",
  "| Message | App | TUI | Discord | Verdict |",
  "| --- | --- | --- | --- | --- |",
  ...readMessages.map(([message, ...answers]) => `| \`${message}\` | ${answers.join(" | ")} |`),
].join("\n");

interface FixtureTool {
  tool: string;
  detail: string;
  from: number;
  to: number;
  result?: ToolResult;
}

function toolRuns(id: string, tools: readonly FixtureTool[]): FixtureFrame[] {
  return tools.flatMap(({ tool, detail, from, to, result }, index) => [
    toolStarted(`${id}-${index}`, tool, detail, from),
    toolDone(`${id}-${index}`, tool, detail, to, result),
  ]);
}

export const threadTurns: Record<string, FixtureFrame[]> = {
  [mainSession]: [
    inventoryRequest,
    ...toolRuns("inventaire", [
      { tool: "Grep", detail: "wire.", from: at(14, 2, 10), to: at(14, 2, 14) },
      {
        tool: "Read",
        detail: "gateways/discord/events.go",
        from: at(14, 2, 18),
        to: at(14, 2, 19),
      },
      { tool: "Read", detail: "desktop/tui/client.go", from: at(14, 2, 24), to: at(14, 2, 25) },
      { tool: "Read", detail: "core/contracts/events.go", from: at(14, 2, 32), to: at(14, 2, 33) },
      {
        tool: "Read",
        detail: "core/contracts/approval.go",
        from: at(14, 2, 41),
        to: at(14, 2, 42),
      },
      { tool: "Read", detail: "core/contracts/session.go", from: at(14, 2, 50), to: at(14, 2, 51) },
      { tool: "Agent", detail: "inventaire-tui", from: at(14, 3, 10), to: at(14, 3, 11) },
      { tool: "Agent", detail: "schema-draft", from: at(14, 3, 40), to: at(14, 3, 41) },
      {
        tool: "Write",
        detail: "docs/protocol/inventory.md",
        from: at(14, 4, 40),
        to: at(14, 4, 51),
      },
    ]),
    chunk(inventoryReply, at(14, 7)),
    toolStarted("essais", "Bash", "go test ./core/contracts/... -run Schema", at(14, 8)),
  ],
  "inventaire-tui": [
    human(
      "Claude",
      "@inventaire-tui lis le client TUI et liste chaque message du protocole qu’il consomme, avec le fichier et la ligne. Lecture seule, rends-moi un tableau.",
      at(14, 3, 10),
    ),
    chunk("Compris. Je pars de `desktop/tui/`, puis je remonte vers les contrats.", at(14, 3, 20)),
    ...toolRuns("lecture", [
      { tool: "Grep", detail: "wire.", from: at(14, 3, 30), to: at(14, 3, 32) },
      { tool: "Read", detail: "tui/model/session.go", from: at(14, 3, 40), to: at(14, 3, 41) },
      { tool: "Read", detail: "tui/model/approval.go", from: at(14, 3, 50), to: at(14, 3, 51) },
    ]),
    reply("", 0.12, at(14, 4)),
    human(
      "Shan",
      "@inventaire-tui regarde aussi le client web, il lit peut-être des choses que le TUI ignore.",
      at(14, 5),
      "discord",
    ),
    chunk(
      "Bonne idée, j’ajoute `web/`. Il lit 2 messages de plus : `artifact.update` et `cost.tick`.",
      at(14, 5, 30),
    ),
    reply("", 0.1, at(14, 5, 40)),
    chunk(
      "@Claude 6 messages dans le TUI, 8 dans le web. `legacy.status_v1` n’est lu que par le TUI, ligne 88.",
      at(14, 6),
    ),
  ],
};

export const mainTurns: Record<string, FixtureFrame[]> = {
  [mainSession]: [
    inventoryRequest,
    ...toolRuns("inventaire", [
      {
        tool: "Grep",
        detail: "wire.",
        from: at(14, 2, 10),
        to: at(14, 2, 14),
        result: { paths: ["desktop/", "gateways/"], matches: 38 },
      },
      {
        tool: "Read",
        detail: "desktop/tui",
        from: at(14, 2, 20),
        to: at(14, 2, 32),
        result: {
          paths: [
            "desktop/tui/client.go",
            "desktop/tui/session.go",
            "desktop/tui/approval.go",
            "desktop/tui/terminal.go",
          ],
        },
      },
      {
        tool: "Read",
        detail: "desktop/app",
        from: at(14, 2, 34),
        to: at(14, 2, 46),
        result: { paths: ["desktop/app/client.go", "desktop/app/events.go"] },
      },
      {
        tool: "Read",
        detail: "gateways/discord",
        from: at(14, 2, 48),
        to: at(14, 3, 0),
        result: {
          paths: [
            "gateways/discord/events.go",
            "gateways/discord/approval.go",
            "gateways/discord/thread.go",
          ],
        },
      },
      {
        tool: "Read",
        detail: "core/contracts",
        from: at(14, 3, 2),
        to: at(14, 3, 14),
        result: { paths: ["core/contracts/events.go", "core/contracts/approval.go"] },
      },
      {
        tool: "Read",
        detail: "core/contracts",
        from: at(14, 3, 16),
        to: at(14, 3, 29),
        result: { paths: ["core/contracts/tool.go", "core/contracts/turn.go"] },
      },
      {
        tool: "Read",
        detail: "core/contracts/session.go",
        from: at(14, 3, 31),
        to: at(14, 3, 44),
      },
      {
        tool: "Agent",
        detail: "inventaire-tui",
        from: at(14, 3, 50),
        to: at(14, 5, 2),
        result: { summary: "a lu le client TUI" },
      },
      {
        tool: "Write",
        detail: "docs/protocol/inventory.md",
        from: at(14, 5, 10),
        to: at(14, 5, 21),
        result: { added: 184 },
      },
    ]),
    chunk(inventoryReply, at(14, 7)),
    reply("", 0, at(14, 7), [
      { part: "skills", tokens: 40, items: 5 },
      { part: "memory", tokens: 2100, items: 12 },
    ]),
    toolStarted("essais", "Bash", "go test ./core/contracts/... -run Schema", at(14, 8)),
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
