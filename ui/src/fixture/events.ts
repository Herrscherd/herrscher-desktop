import { PROTOCOL_VERSION } from "../model/eventFrame";

type FixtureFrame = { t: string } & Record<string, unknown>;

function human(who: string, text: string): FixtureFrame {
  return { t: "human", who, text, attachments: [] };
}

function chunk(text: string): FixtureFrame {
  return { t: "chunk", text };
}

function reply(text: string, cost: number): FixtureFrame {
  return { t: "reply", text, done: true, outcome: "", cost };
}

const fixtureTurns: Record<string, FixtureFrame[]> = {
  "protocole-client": [
    human(
      "Shan",
      "Fais l’inventaire de tout ce que le client lit du protocole et propose le schéma JSON neutre. Pas de code tant que je n’ai pas validé la liste.",
    ),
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

export function fixtureEventFrames(session: string): FixtureFrame[] {
  return fixtureTurns[session] ?? [];
}

export function fixtureEventLines(session: string): string[] {
  return fixtureEventFrames(session).map((frame, index) =>
    JSON.stringify({ protocol: PROTOCOL_VERSION, session, seq: index + 1, ...frame }),
  );
}
