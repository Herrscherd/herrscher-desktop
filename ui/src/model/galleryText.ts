import type { Language, Translate } from "../i18n";
import type { BankEntry, JournalRow, Verdict } from "./gallery";
import { clockOfDay } from "./time";

const agentPrefix = "agent:";

export function plainCount(count: number, language: Language): string {
  return new Intl.NumberFormat(language).format(count).replace(/[\u00a0\u202f]/g, " ");
}

export function imageCount(count: number, language: Language, t: Translate): string {
  const amount = plainCount(count, language);
  return t(count === 1 ? "gallery.images.one" : "gallery.images.many", { count: amount });
}

function capitalized(name: string): string {
  return name.charAt(0).toLocaleUpperCase() + name.slice(1);
}

export function isAgentActor(actor: string): boolean {
  return actor.startsWith(agentPrefix);
}

export function actorName(actor: string): string {
  return capitalized(isAgentActor(actor) ? actor.slice(agentPrefix.length) : actor);
}

export function agentActor(agent: string): string {
  return `${agentPrefix}${agent}`;
}

export function agentName(agent: string): string {
  return capitalized(agent);
}

export function shortHash(hash: string): string {
  return hash.length <= 10 ? hash : `${hash.slice(0, 6)}…${hash.slice(-4)}`;
}

const kibibyte = 1024;

export function imageWeight(bytes: number, language: Language, t: Translate): string {
  const kilobytes = bytes / kibibyte;
  const megabytes = kilobytes / kibibyte;
  const amount = (value: number) =>
    new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(value);
  if (kilobytes < 1) {
    return t("gallery.weight.bytes", { size: amount(bytes) });
  }
  return megabytes < 1
    ? t("gallery.weight.kilobytes", { size: amount(kilobytes) })
    : t("gallery.weight.megabytes", { size: amount(megabytes) });
}

export function imageFacts(entry: BankEntry, language: Language, t: Translate): string {
  const { format, width, height, bytes } = entry.image;
  return `${format}, ${width} × ${height}, ${imageWeight(bytes, language, t)}`;
}

export function entryDescription(
  name: string,
  verdict: Verdict,
  rating: number,
  t: Translate,
): string {
  const stars = rating === 0 ? [] : [ratingPhrase(String(rating), t)];
  return [name, t(`gallery.filter.${verdict}`), ...stars].join(", ");
}

export type JournalMark = "person" | "agent" | "generated" | "imported";

export interface JournalLine {
  key: string;
  mark: JournalMark;
  text: string;
  time: string;
}

interface JournalMoment {
  at: string;
  actor: string;
  rows: JournalRow[];
}

const minuteLength = "2026-12-16T10:00".length;

function momentsOf(journal: readonly JournalRow[]): JournalMoment[] {
  const moments: JournalMoment[] = [];
  for (const row of journal) {
    const last = moments.at(-1);
    const minute = row.at.slice(0, minuteLength);
    const follows =
      last !== undefined &&
      last.actor === row.actor &&
      last.at.slice(0, minuteLength) === minute &&
      row.field !== "added" &&
      last.rows.every((known) => known.field !== "added");
    if (follows) {
      last.rows.push(row);
    } else {
      moments.push({ at: row.at, actor: row.actor, rows: [row] });
    }
  }
  return moments;
}

function verdictPhrase(value: string, t: Translate): string {
  const phrases: Record<Verdict, string> = {
    unreviewed: t("gallery.journal.unreviewed"),
    keep: t("gallery.journal.keep"),
    maybe: t("gallery.journal.maybe"),
    reject: t("gallery.journal.reject"),
  };
  return value in phrases ? phrases[value as Verdict] : value;
}

function ratingPhrase(value: string, t: Translate): string {
  const stars = Number(value);
  if (stars === 0) {
    return t("gallery.journal.unrated");
  }
  return t(stars === 1 ? "gallery.star.one" : "gallery.star.many", { count: stars });
}

function namesOf(rows: readonly JournalRow[], side: "before" | "after"): string {
  return rows
    .filter((row) => row.field === "tag" && row[side] !== "")
    .map((row) => row[side])
    .join(", ");
}

function changePhrases(rows: readonly JournalRow[], t: Translate): string[] {
  const added = namesOf(rows, "after");
  const removed = namesOf(rows, "before");
  return [
    ...rows.filter((row) => row.field === "status").map((row) => verdictPhrase(row.after, t)),
    ...rows.filter((row) => row.field === "rating").map((row) => ratingPhrase(row.after, t)),
    ...(added === "" ? [] : [t("gallery.journal.tags", { tags: added })]),
    ...(removed === "" ? [] : [t("gallery.journal.untagged", { tags: removed })]),
  ];
}

function arrivalText(entry: BankEntry, actor: string, t: Translate): string {
  return entry.session === ""
    ? t("gallery.journal.addedBy", { actor: actorName(actor) })
    : t("gallery.journal.addedBySession", { session: entry.session });
}

export function journalLines(
  entry: BankEntry,
  journal: readonly JournalRow[],
  language: Language,
  t: Translate,
): JournalLine[] {
  return momentsOf(journal)
    .flatMap((moment, index): JournalLine[] => {
      const time = clockOfDay(Date.parse(moment.at), language);
      const key = `${moment.at}-${index}`;
      if (moment.rows.some((row) => row.field === "added")) {
        const mark = entry.generator === "" ? "imported" : "generated";
        return [{ key, mark, text: arrivalText(entry, moment.actor, t), time }];
      }
      const phrases = changePhrases(moment.rows, t);
      const mark = isAgentActor(moment.actor) ? "agent" : "person";
      return phrases.length === 0
        ? []
        : [{ key, mark, text: [actorName(moment.actor), ...phrases].join(", "), time }];
    })
    .reverse();
}

export interface NoteAuthor {
  name: string;
  agent: boolean;
  via: string;
}

export function noteAuthor(journal: readonly JournalRow[]): NoteAuthor | null {
  const last = journal.findLast((row) => row.field === "note");
  return last === undefined
    ? null
    : { name: actorName(last.actor), agent: isAgentActor(last.actor), via: last.via };
}
