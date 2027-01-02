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

interface ChunkExtras {
  block?: FixtureTable;
  quote?: { who: string; text: string };
}

function chunk(text: string, sentAt: number, extras: ChunkExtras = {}): FixtureFrame {
  return { t: "chunk", text, at_ms: sentAt, ...extras };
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

interface FixtureMeasures {
  added?: number;
  removed?: number;
  paths?: string[];
  results?: number;
  files?: number;
  lines?: number;
  summary?: string;
  error?: string;
}

type FixtureCell = string | boolean | { text: string; tone: "ok" | "err" };

interface FixtureTable {
  type: "hx.table";
  title: string;
  columns: string[];
  rows: FixtureCell[][];
}

function toolFrame(
  t: "status" | "tool_done",
  state: ToolCallState,
  call: { id: string; tool: string; detail: string } & FixtureMeasures,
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
  measures: FixtureMeasures = {},
): FixtureFrame {
  return toolFrame("tool_done", "succeeded", { id, tool, detail, ...measures }, sentAt);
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

const kept: FixtureCell = { text: "garder", tone: "ok" };
const retired: FixtureCell = { text: "retirer", tone: "err" };

const inventoryText =
  "Le client lit **23 messages**, dont 6 seulement dans le TUI. Trois ne servent plus : je propose de les retirer avec le legacy.";

const inventoryTable: FixtureTable = {
  type: "hx.table",
  title: "Messages lus par les clients",
  columns: ["Message", "App", "TUI", "Discord", "Verdict"],
  rows: [
    ["`session.delta`", true, true, true, kept],
    ["`approval.request`", true, true, true, kept],
    ["`legacy.status_v1`", false, true, false, retired],
    ["`legacy.turn_v1`", false, true, false, retired],
    ["`legacy.approval_v1`", false, true, false, retired],
    ["`pane.focus`", false, true, false, kept],
    ["`history.page`", false, true, false, kept],
    ["`keymap.loaded`", false, true, false, kept],
    ["`session.snapshot`", true, true, true, kept],
    ["`session.renamed`", true, true, true, kept],
    ["`session.archived`", true, true, true, kept],
    ["`turn.started`", true, true, true, kept],
    ["`turn.ended`", true, true, true, kept],
    ["`tool.started`", true, true, true, kept],
    ["`tool.finished`", true, true, true, kept],
    ["`approval.resolved`", true, true, true, kept],
    ["`budget.reached`", true, true, true, kept],
    ["`notice.posted`", true, true, true, kept],
    ["`gateway.state`", true, true, false, kept],
    ["`project.list`", true, true, false, kept],
    ["`surface.changed`", true, false, false, kept],
    ["`artifact.update`", true, false, false, kept],
    ["`cost.tick`", true, false, false, kept],
  ],
};

interface FixtureTool extends FixtureMeasures {
  tool: string;
  detail: string;
  from: number;
  to: number;
}

function toolRuns(id: string, tools: readonly FixtureTool[]): FixtureFrame[] {
  return tools.flatMap(({ tool, detail, from, to, ...measures }, index) => [
    toolStarted(`${id}-${index}`, tool, detail, from),
    toolDone(`${id}-${index}`, tool, detail, to, measures),
  ]);
}

export const threadTurns: Record<string, FixtureFrame[]> = {
  [mainSession]: [
    inventoryRequest,
    ...toolRuns("inventaire", [
      {
        tool: "Grep",
        detail: "wire.",
        from: at(14, 2, 10),
        to: at(14, 2, 14),
        paths: ["desktop/", "gateways/"],
        results: 38,
      },
      {
        tool: "Read",
        detail: "gateways/discord/events.go",
        from: at(14, 2, 18),
        to: at(14, 2, 19),
        files: 10,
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
        added: 184,
      },
    ]),
    chunk(inventoryText, at(14, 7), { block: inventoryTable }),
    toolStarted("essais", "Bash", "go test ./core/contracts/... -run Schema", at(14, 8)),
  ],
  "inventaire-tui": [
    assignment(
      "@inventaire-tui lis le client TUI et liste chaque message du protocole qu’il consomme, avec le fichier et la ligne. Lecture seule, rends-moi un tableau.",
      at(14, 3, 10),
    ),
    chunk("Compris. Je pars de `desktop/tui/`, puis je remonte vers les contrats.", at(14, 3, 20)),
    ...toolRuns("lecture", [
      {
        tool: "Grep",
        detail: "wire.",
        from: at(14, 3, 30),
        to: at(14, 3, 32),
        paths: ["desktop/tui"],
        results: 17,
      },
      {
        tool: "Read",
        detail: "tui/model/session.go",
        from: at(14, 3, 40),
        to: at(14, 3, 41),
        lines: 412,
      },
      {
        tool: "Read",
        detail: "tui/model/approval.go",
        from: at(14, 3, 50),
        to: at(14, 3, 51),
        lines: 188,
      },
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
      { quote: { who: "Shan", text: "regarde aussi le client web, il lit peut-être…" } },
    ),
    reply("", 0.1, at(14, 5, 40)),
    chunk(
      "@Claude 6 messages dans le TUI, 8 dans le web. `legacy.status_v1` n’est lu que par le TUI, ligne 88.",
      at(14, 6),
    ),
  ],
};

const inventorySearches = [
  {
    tool: "Grep",
    detail: "wire.",
    from: at(14, 2, 10),
    to: at(14, 2, 14),
    paths: ["desktop/", "gateways/"],
    results: 38,
  },
  {
    tool: "Read",
    detail: "desktop/tui",
    from: at(14, 2, 20),
    to: at(14, 2, 32),
    files: 4,
  },
  {
    tool: "Read",
    detail: "desktop/app",
    from: at(14, 2, 34),
    to: at(14, 2, 46),
    files: 2,
  },
  {
    tool: "Read",
    detail: "gateways/discord",
    from: at(14, 2, 48),
    to: at(14, 3, 0),
    files: 3,
  },
  {
    tool: "Read",
    detail: "core/contracts",
    from: at(14, 3, 2),
    to: at(14, 3, 14),
    files: 2,
  },
  {
    tool: "Read",
    detail: "core/contracts/schema",
    from: at(14, 3, 15),
    to: at(14, 3, 20),
    files: 2,
  },
  {
    tool: "Read",
    detail: "core/contracts/session.go",
    from: at(14, 3, 21),
    to: at(14, 3, 26),
  },
];

const inventoryWriting = {
  tool: "Write",
  detail: "docs/protocol/inventory.md",
  from: at(14, 4, 40),
  to: at(14, 4, 51),
  added: 184,
};

const schemaTestCommand = "go test ./core/contracts/... -run Schema";

export const mainTurns: Record<string, FixtureFrame[]> = {
  [mainSession]: [
    inventoryRequest,
    ...toolRuns("inventaire", [
      ...inventorySearches,
      {
        tool: "Agent",
        detail: "inventaire-tui",
        from: at(14, 3, 28),
        to: at(14, 4, 40),
        summary: "a lu le client TUI",
      },
      inventoryWriting,
    ]),
    chunk(inventoryText, at(14, 7), { block: inventoryTable }),
    reply("", 0, at(14, 7), [
      { part: "skills", tokens: 40, items: 5 },
      { part: "memory", tokens: 2100, items: 12 },
    ]),
    toolStarted("essais", "Bash", schemaTestCommand, at(14, 8)),
  ],
};

const grantedApproval = "approbation-essais";

const startedInventory = [
  reply("", 0, at(13, 40), [{ part: "memory", tokens: 2100, items: 12 }]),
  inventoryRequest,
  ...toolRuns("inventaire", [...inventorySearches, inventoryWriting]),
];

export const interruptedTurns: Record<string, FixtureFrame[]> = {
  ...mainTurns,
  [mainSession]: startedInventory,
};

export const runningTurns: Record<string, FixtureFrame[]> = {
  ...mainTurns,
  [mainSession]: [
    ...startedInventory,
    {
      t: "approval_subject",
      value: grantedApproval,
      text: `Bash(${schemaTestCommand})`,
      at_ms: at(14, 8),
    },
    toolStarted("essais", "Bash", schemaTestCommand, at(14, 8, 2)),
    {
      t: "approval_answered",
      value: grantedApproval,
      text: "allow",
      who: "Shan",
      origin: "discord",
      at_ms: at(14, 8, 2),
    },
    chunk(
      "Les tests du schéma passent sur les 20 messages gardés. Je vérifie maintenant que le TUI ne lit plus `legacy.status_v1` avant de le marquer à retirer",
      at(14, 8, 30),
    ),
  ],
};

const readPlaces = [
  { detail: "core/contracts", files: 5 },
  { detail: "core/contracts/schema", files: 4 },
  { detail: "core/session", files: 4 },
  { detail: "core/protocol", files: 3 },
  { detail: "core/cost", files: 2 },
  { detail: "gateways/discord", files: 5 },
  { detail: "gateways/telegram", files: 4 },
  { detail: "gateways/slack", files: 2 },
  { detail: "gateways/bridge", files: 2 },
];

const providerOutage: FixtureFrame = {
  t: "status",
  text: "",
  outage: {
    provider: "Anthropic",
    code: 529,
    at: new Date(at(14, 17)).toISOString(),
    attempt: 2,
    lost_ms: 8000,
  },
  at_ms: at(14, 17, 8),
};

const failedSchemaTests = {
  id: "essais",
  tool: "Bash",
  detail: schemaTestCommand,
};

const stoppedSteps: FixtureFrame[] = [
  reply("", 0, at(13, 40), [{ part: "memory", tokens: 2100, items: 12 }]),
  inventoryRequest,
  ...toolRuns(
    "lecture",
    readPlaces.map(({ detail, files }, index) => ({
      tool: "Read",
      detail,
      files,
      from: at(14, 10, 57) + index * 12_000,
      to: at(14, 11, 5) + index * 12_000,
      paths: [`${detail.split("/")[0]}/`],
    })),
  ),
  ...toolRuns("sous-agent", [
    {
      tool: "Agent",
      detail: "inventaire-discord",
      from: at(14, 13),
      to: at(14, 15, 40),
      summary: "a lu la passerelle",
    },
  ]),
  toolStarted(
    failedSchemaTests.id,
    failedSchemaTests.tool,
    failedSchemaTests.detail,
    at(14, 16, 20),
  ),
  toolFrame(
    "tool_done",
    "failed",
    {
      ...failedSchemaTests,
      summary: "Tests du schéma, 2 échecs sur 20",
      error: "TestApprovalRoundTrip",
    },
    at(14, 17),
  ),
  providerOutage,
];

function stoppedBy(reason: string): Record<string, FixtureFrame[]> {
  return {
    ...mainTurns,
    [mainSession]: [...stoppedSteps, { t: "paused", reason, at_ms: at(14, 21) }],
  };
}

export const costCappedTurns = stoppedBy("cost");
export const tokenCappedTurns = stoppedBy("tokens");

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

function fleetNotice(
  code: number,
  text: string,
  args: Record<string, string>,
  frame: { seq: number; at_ms: number; session?: string },
): FixtureFrame {
  return {
    t: "notice",
    text,
    notice: {
      code,
      args: Object.entries(args).map(([name, value]) => ({ name, kind: 1, value })),
    },
    ...frame,
  };
}

const notifiedFrames: FixtureFrame[] = [
  fleetNotice(127, "", { Key: "worktree-pr", Sessions: "4" }, { seq: 1, at_ms: at(9, 30) }),
  fleetNotice(
    132,
    "",
    {
      Name: "clippy-vogt-interface",
      Command: "go test -race",
      Host: "build1",
      Limit: String(6 * 1024 ** 3),
    },
    { seq: 2, at_ms: at(10, 15), session: "clippy-vogt-interface" },
  ),
  fleetNotice(
    62,
    "",
    { Number: "284", Title: "Une session adoptée par sa passerelle y est annoncée" },
    { seq: 3, at_ms: at(11, 42), session: mainSession },
  ),
  {
    ...reply("", 0, at(13, 56, 40)),
    session: "migration-etat-daemon",
    seq: 4,
    summary: { files: 3, tests: "passed", duration_ms: 6 * 60 * 1000, ready_to_push: true },
  },
  fleetNotice(
    128,
    "",
    {
      Name: mainSession,
      Number: "286",
      Check: "TestSchemaLegacy",
      Failed: "1",
      Total: "212",
    },
    { seq: 5, at_ms: at(13, 59, 40) },
  ),
];

export const notifiedTurns: Record<string, FixtureFrame[]> = {
  ...mainTurns,
  "": notifiedFrames,
};
