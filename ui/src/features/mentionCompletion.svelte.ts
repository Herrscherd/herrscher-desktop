import type { Language } from "../i18n";
import { type ComposerCompletion, type ComposerMark, ListboxState } from "../lib/ui";
import { listboxKeyAction } from "../model/listbox";
import {
  belongsToSession,
  closeMention,
  type Mentionable,
  type MentionDraft,
  type MentionPlace,
  mentionableNumbered,
  mentionDraftAt,
  mentionMatches,
  mentionPlaces,
  mentionReferences,
  mentionStartAt,
  mentionToken,
  placeAfter,
  replaceDraft,
} from "../model/mention";
import { MentionItems } from "../model/mentionItems.svelte";
import type { ProjectRow } from "../model/projects";
import type { Session } from "../model/sessions";
import { mentionGlyph } from "./mentionGlyph";

export interface MentionSource {
  readonly text: string;
  readonly session: Session;
  readonly projects: readonly ProjectRow[];
  write(text: string, caret: number): void;
}

export function mentionOptionId(listId: string, { kind, item }: Mentionable): string {
  return `${listId}-${kind}-${item.number}`;
}

export class MentionCompletion implements ComposerCompletion {
  readonly list = new ListboxState();
  readonly listId: string;
  readonly #source: MentionSource;
  readonly #items: MentionItems;
  #caret = $state(0);
  #openAt = $state<number | null>(null);
  #dismissedAt: number | null = null;

  readonly places = $derived.by(() =>
    mentionPlaces(this.#source.projects, this.#source.session.project),
  );
  readonly draft: MentionDraft | null = $derived.by(() => {
    if (this.#openAt === null) {
      return null;
    }
    const { text, session } = this.#source;
    const draft = mentionDraftAt(text, this.#caret, this.places, session.project);
    return draft?.start === this.#openAt ? draft : null;
  });
  readonly #references = $derived.by(() =>
    mentionReferences(this.#source.text, this.places, this.#source.session.project).filter(
      ({ start }) => start !== this.draft?.start,
    ),
  );
  readonly read = $derived.by(() =>
    this.draft === null ? null : this.#items.of(this.draft.place),
  );
  readonly choices: readonly Mentionable[] = $derived.by(() =>
    this.draft === null || !this.read?.items
      ? []
      : mentionMatches(this.read.items, this.draft.query),
  );
  readonly active: Mentionable | null = $derived.by(
    () => this.choices.find((choice) => this.optionId(choice) === this.list.activeId) ?? null,
  );
  readonly marks: readonly ComposerMark[] = $derived.by(() => {
    const references = this.#references.flatMap(({ start, end, place, number }) => {
      const items = this.#items.of(place).items;
      const found = items === null ? null : mentionableNumbered(items, number);
      return found === null
        ? []
        : [{ kind: "reference" as const, start, end, ...mentionGlyph(found) }];
    });
    return this.draft === null
      ? references
      : [...references, { kind: "draft", start: this.draft.start, end: this.draft.end }];
  });

  constructor(listId: string, language: Language, source: MentionSource) {
    this.listId = listId;
    this.#source = source;
    this.#items = new MentionItems(language);
  }

  get open(): boolean {
    return this.draft !== null;
  }

  get activeId(): string | undefined {
    return this.active === null ? undefined : this.list.activeId;
  }

  get neededPlaces(): readonly MentionPlace[] {
    const needed = this.#references.map(({ place }) => place);
    return this.draft === null ? needed : [...needed, this.draft.place];
  }

  load(places: readonly MentionPlace[]) {
    for (const place of places) {
      void this.#items.load(place);
    }
  }

  optionId(mentionable: Mentionable): string {
    return mentionOptionId(this.listId, mentionable);
  }

  isOwn(mentionable: Mentionable): boolean {
    return (
      this.draft !== null && belongsToSession(mentionable, this.draft.place, this.#source.session)
    );
  }

  written(caret: number) {
    this.#caret = caret;
    const start = mentionStartAt(this.#source.text, caret);
    if (start === null || start !== this.#dismissedAt) {
      this.#dismissedAt = null;
      this.#openAt = start;
    }
  }

  moved(caret: number) {
    this.#caret = caret;
    if (mentionStartAt(this.#source.text, caret) !== this.#openAt) {
      this.#openAt = null;
    }
  }

  leave() {
    this.#openAt = null;
    this.#dismissedAt = null;
  }

  dismiss() {
    this.#dismissedAt = this.#openAt;
    this.#openAt = null;
  }

  choose({ item }: Mentionable) {
    if (this.draft === null) {
      return;
    }
    const { text, session } = this.#source;
    const token = mentionToken(this.draft.place, item.number, session.project);
    const written = closeMention(replaceDraft(text, this.draft, token));
    this.#openAt = null;
    this.#write(written);
  }

  keydown(event: KeyboardEvent): boolean {
    if (this.draft === null || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return false;
    }
    if (event.key === "Escape") {
      this.dismiss();
      return true;
    }
    if (event.key === "Tab" && this.places.length > 1) {
      this.#moveToNextPlace(this.draft);
      return true;
    }
    const press = {
      key: event.key,
      isComposing: false,
      inField: true,
      modified: false,
      launch: false,
    };
    if (this.choices.length === 0 || listboxKeyAction(press) === null) {
      return false;
    }
    this.list.keydown(event);
    return true;
  }

  #moveToNextPlace(draft: MentionDraft) {
    const { text, session } = this.#source;
    const token = mentionToken(placeAfter(this.places, draft.place), draft.query, session.project);
    this.#write(replaceDraft(text, draft, token));
  }

  #write({ text, caret }: { text: string; caret: number }) {
    this.#source.write(text, caret);
    this.#caret = caret;
  }
}
