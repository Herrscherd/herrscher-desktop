import type { Language } from "../i18n";
import type { ComposerMark } from "../lib/ui";
import {
  belongsToSession,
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
import { isPlainKey, TokenCompletion, type TokenSource } from "./tokenCompletion.svelte";

export interface MentionSource extends TokenSource {
  readonly session: Session;
  readonly projects: readonly ProjectRow[];
}

export function mentionOptionId(listId: string, { kind, item }: Mentionable): string {
  return `${listId}-${kind}-${item.number}`;
}

export class MentionCompletion extends TokenCompletion<MentionDraft, Mentionable> {
  readonly #source: MentionSource;
  readonly #items: MentionItems;

  readonly places = $derived.by(() =>
    mentionPlaces(this.#source.projects, this.#source.session.project),
  );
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

  constructor(listId: string, language: Language, source: MentionSource) {
    super(listId, source);
    this.#source = source;
    this.#items = new MentionItems(language);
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

  protected draftAt(text: string, caret: number): MentionDraft | null {
    return mentionDraftAt(text, caret, this.places, this.#source.session.project);
  }

  protected startAt(text: string, caret: number): number | null {
    return mentionStartAt(text, caret);
  }

  protected tokenFor({ item }: Mentionable, draft: MentionDraft): string {
    return mentionToken(draft.place, item.number, this.#source.session.project);
  }

  protected override referenceMarks(): readonly ComposerMark[] {
    return this.#references.flatMap(({ start, end, place, number }) => {
      const items = this.#items.of(place).items;
      const found = items === null ? null : mentionableNumbered(items, number);
      return found === null
        ? []
        : [{ kind: "reference" as const, start, end, ...mentionGlyph(found) }];
    });
  }

  override keydown(event: KeyboardEvent): boolean {
    const draft = this.draft;
    if (event.key === "Tab" && draft !== null && isPlainKey(event) && this.places.length > 1) {
      this.#moveToNextPlace(draft);
      return true;
    }
    return super.keydown(event);
  }

  #moveToNextPlace(draft: MentionDraft) {
    const token = mentionToken(
      placeAfter(this.places, draft.place),
      draft.query,
      this.#source.session.project,
    );
    this.write(replaceDraft(this.#source.text, draft, token));
  }
}
