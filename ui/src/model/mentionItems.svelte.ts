import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { list } from "../verbs/call";
import { forgeIssuesVerb, forgePullsVerb } from "./forge";
import type { MentionPlace, PlaceItems } from "./mention";

interface PlaceRead {
  items: PlaceItems | null;
  failure: Failure | null;
  pending: boolean;
  readAt: number;
}

const unread: PlaceRead = { items: null, failure: null, pending: false, readAt: 0 };
const keptMilliseconds = 30_000;

export class MentionItems {
  #reads = $state.raw<ReadonlyMap<string, PlaceRead>>(new Map());
  readonly #language: Language;
  readonly #now: () => number;

  constructor(language: Language, now: () => number = Date.now) {
    this.#language = language;
    this.#now = now;
  }

  of(place: MentionPlace): PlaceRead {
    return this.#reads.get(place.name) ?? unread;
  }

  async load(place: MentionPlace): Promise<void> {
    const known = this.of(place);
    if (known.pending || (known.readAt > 0 && this.#now() - known.readAt < keptMilliseconds)) {
      return;
    }
    this.#keep(place, { ...known, pending: true });
    const asked = { project: place.project, ...(place.oneOfSeveral ? { repo: place.repo } : {}) };
    const [pulls, issues] = await Promise.all([
      list(forgePullsVerb, asked, this.#language),
      list(forgeIssuesVerb, asked, this.#language),
    ]);
    const failure =
      [pulls, issues].flatMap((read) => (read.ok ? [] : [read.failure])).at(0) ?? null;
    const items = {
      pulls: pulls.ok ? pulls.items : (known.items?.pulls ?? []),
      issues: issues.ok ? issues.items : (known.items?.issues ?? []),
    };
    this.#keep(place, { items, failure, pending: false, readAt: this.#now() });
  }

  #keep(place: MentionPlace, read: PlaceRead) {
    this.#reads = new Map([...this.#reads, [place.name, read]]);
  }
}
