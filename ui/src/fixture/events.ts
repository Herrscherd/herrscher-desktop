import { PROTOCOL_VERSION } from "../protocol/constants";

export type FixtureFrame = { t: string } & Record<string, unknown>;

function human(who: string, text: string): FixtureFrame {
  return { t: "human", who, text, attachments: [] };
}

function chunk(text: string): FixtureFrame {
  return { t: "chunk", text };
}

function reply(text: string, cost: number): FixtureFrame {
  return { t: "reply", text, done: true, outcome: "", cost };
}

export const salonTurns: Record<string, FixtureFrame[]> = {
  "protocole-client": [
    {
      ...human(
        "Shan",
        "Fais l’inventaire de tout ce que le client lit du protocole et propose le schéma JSON neutre. Pas de code tant que je n’ai pas validé la liste.",
      ),
      at_ms: Date.UTC(2026, 11, 16, 14, 2),
      origin: "discord",
    },
    chunk(
      "Je découpe : @inventaire-tui lit les clients, @schema-draft prépare le schéma dès que la liste est figée. @revue-schema relira à la fin.",
    ),
    reply("", 0),
  ],
  "inventaire-tui": [
    human(
      "Claude",
      "lis le client TUI et liste chaque message du protocole qu’il consomme, avec le fichier et la ligne. Lecture seule, rends-moi un tableau.",
    ),
    chunk("Compris. Je pars de desktop/tui/, puis je remonte vers les contrats."),
    reply("", 0.31),
    human("Shan", "regarde aussi le client web, il lit peut-être des choses que le TUI ignore."),
    chunk("Bonne idée, j’ajoute web/. Il lit 2 messages de plus : artifact.update et cost.tick."),
    reply("", 0.31),
  ],
  "schema-draft": [
    human(
      "Shan",
      "@schema-draft garde legacy.status_v1 en déprécié pour une version, on le retire avec la migration.",
    ),
    chunk("J’attends la liste finale avant d’écrire le schéma."),
    reply("", 0),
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

export const salonDelivery: ReadonlyArray<readonly [string, number]> = [
  ["protocole-client", 0],
  ["protocole-client", 1],
  ["inventaire-tui", 0],
  ["inventaire-tui", 1],
  ["schema-draft", 0],
  ["schema-draft", 1],
  ["inventaire-tui", 2],
  ["inventaire-tui", 3],
  ["inventaire-tui", 4],
  ["inventaire-tui", 5],
  ["protocole-client", 2],
  ["schema-draft", 2],
];

export function interleavedLines(turns: Record<string, FixtureFrame[]>): Array<[string, string]> {
  const lines = new Map(
    Object.keys(turns).map((session) => [session, fixtureEventLines(turns, session)] as const),
  );
  const scheduled = salonDelivery.flatMap(([session, index]): Array<[string, string]> => {
    const line = lines.get(session)?.[index];
    return line === undefined ? [] : [[session, line]];
  });
  const planned = new Set(salonDelivery.map(([session, index]) => `${session}:${index}`));
  const unscheduled = [...lines].flatMap(([session, sessionLines]) =>
    sessionLines
      .filter((_, index) => !planned.has(`${session}:${index}`))
      .map((line): [string, string] => [session, line]),
  );
  return [...scheduled, ...unscheduled];
}
