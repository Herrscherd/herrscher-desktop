import type { VerdictTone } from "../lib/ui/tone";
import { decodeJson, isRow, positiveNumber, type Row, text, textList } from "./wire";

export type Verdict = VerdictTone;
export type Decision = Exclude<Verdict, "unreviewed">;

export const verdicts: readonly Verdict[] = ["unreviewed", "keep", "maybe", "reject"];
export const decisions: readonly Decision[] = ["keep", "maybe", "reject"];

export interface BankInstance {
  name: string;
  kind: string;
  opensToAll: boolean;
  access: ReadonlyMap<string, boolean>;
}

export interface BankCollection {
  name: string;
  count: number;
  cover: string;
}

export interface BankProject {
  name: string;
  count: number;
  collections: BankCollection[];
}

export interface BankGenerator {
  name: string;
  count: number;
}

export interface BankOverview {
  version: string;
  total: number;
  counts: Record<Verdict, number>;
  projects: BankProject[];
  generators: BankGenerator[];
}

export interface BankImage {
  hash: string;
  format: string;
  width: number;
  height: number;
  bytes: number;
}

export interface BankEntry {
  id: number;
  project: string;
  collection: string;
  name: string;
  createdAt: string;
  image: BankImage;
  generator: string;
  model: string;
  prompt: string;
  seed: number | null;
  size: number;
  session: string;
  verdict: Verdict;
  rating: number;
  note: string;
  tags: string[];
}

export interface EntryPage {
  entries: BankEntry[];
  total: number;
  next: string | null;
}

export type JournalField = "added" | "status" | "rating" | "note" | "tag";

export interface JournalRow {
  at: string;
  actor: string;
  field: JournalField;
  before: string;
  after: string;
  via: string;
}

export interface EntryDetail {
  entry: BankEntry;
  journal: JournalRow[];
  near: BankEntry[];
}

function rowsOf(row: Row, key: string): Row[] {
  const value = row[key];
  return Array.isArray(value) ? value.filter(isRow) : [];
}

function nestedRow(row: Row, key: string): Row {
  const value = row[key];
  return isRow(value) ? value : {};
}

export function isVerdict(value: string): value is Verdict {
  return (verdicts as readonly string[]).includes(value);
}

export function toggledVerdict(current: Verdict, picked: Decision): Verdict {
  return current === picked ? "unreviewed" : picked;
}

export function isDecision(value: string): value is Decision {
  return (decisions as readonly string[]).includes(value);
}

const closedAccess = "none";

function opens(access: unknown): boolean {
  return typeof access === "string" && access !== "" && access !== closedAccess;
}

export function agentsWithAccess(instance: BankInstance): string[] {
  return [...instance.access].flatMap(([agent, open]) => (open ? [agent] : []));
}

export function opensToAgent(instance: BankInstance, agent: string): boolean {
  return instance.access.get(agent) ?? instance.opensToAll;
}

export function opensToAgents(instance: BankInstance): boolean {
  return instance.opensToAll || agentsWithAccess(instance).length > 0;
}

export function parseInstances(json: string): BankInstance[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  return decoded.filter(isRow).map((row) => ({
    name: text(row, "name"),
    kind: text(row, "kind"),
    opensToAll: opens(row.default),
    access: new Map(
      Object.entries(nestedRow(row, "agents")).map(([agent, access]) => [agent, opens(access)]),
    ),
  }));
}

export function parseOverview(json: string): BankOverview | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.projects)) {
    return null;
  }
  const counts = nestedRow(decoded, "counts");
  return {
    version: text(decoded, "version"),
    total: positiveNumber(decoded, "total"),
    counts: {
      unreviewed: positiveNumber(counts, "unreviewed"),
      keep: positiveNumber(counts, "keep"),
      maybe: positiveNumber(counts, "maybe"),
      reject: positiveNumber(counts, "reject"),
    },
    projects: rowsOf(decoded, "projects").map((project) => ({
      name: text(project, "name"),
      count: positiveNumber(project, "count"),
      collections: rowsOf(project, "collections").map((collection) => ({
        name: text(collection, "name"),
        count: positiveNumber(collection, "count"),
        cover: text(collection, "cover"),
      })),
    })),
    generators: rowsOf(decoded, "generators").map((generator) => ({
      name: text(generator, "name"),
      count: positiveNumber(generator, "count"),
    })),
  };
}

function parseEntry(row: Row): BankEntry | null {
  const id = positiveNumber(row, "id");
  const image = nestedRow(row, "image");
  const hash = text(image, "hash");
  if (id === 0 || hash === "") {
    return null;
  }
  const generation = nestedRow(row, "generation");
  const annotation = nestedRow(row, "annotation");
  const status = text(annotation, "status");
  return {
    id,
    project: text(row, "project"),
    collection: text(row, "collection"),
    name: text(row, "name"),
    createdAt: text(row, "created_at"),
    image: {
      hash,
      format: text(image, "format"),
      width: positiveNumber(image, "width"),
      height: positiveNumber(image, "height"),
      bytes: positiveNumber(image, "bytes"),
    },
    generator: text(generation, "generator"),
    model: text(generation, "model"),
    prompt: text(generation, "prompt"),
    seed: typeof generation.seed === "number" ? generation.seed : null,
    size: positiveNumber(generation, "size"),
    session: text(nestedRow(generation, "options"), "session"),
    verdict: isVerdict(status) ? status : "unreviewed",
    rating: positiveNumber(annotation, "rating"),
    note: text(annotation, "note"),
    tags: textList(annotation, "tags"),
  };
}

function entriesOf(row: Row, key: string): BankEntry[] {
  return rowsOf(row, key).flatMap((item) => parseEntry(item) ?? []);
}

export function parsePage(json: string): EntryPage | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.entries)) {
    return null;
  }
  return {
    entries: entriesOf(decoded, "entries"),
    total: positiveNumber(decoded, "total"),
    next: typeof decoded.next === "string" ? decoded.next : null,
  };
}

const journalFields: readonly string[] = ["added", "status", "rating", "note", "tag"];

function isJournalField(value: string): value is JournalField {
  return journalFields.includes(value);
}

function parseJournalRow(row: Row): JournalRow | null {
  const field = text(row, "field");
  return isJournalField(field)
    ? {
        at: text(row, "at"),
        actor: text(row, "actor"),
        field,
        before: text(row, "before"),
        after: text(row, "after"),
        via: text(row, "via"),
      }
    : null;
}

export function parseDetail(json: string): EntryDetail | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const entry = parseEntry(nestedRow(decoded, "entry"));
  return entry === null
    ? null
    : {
        entry,
        journal: rowsOf(decoded, "journal").flatMap((item) => parseJournalRow(item) ?? []),
        near: entriesOf(decoded, "near"),
      };
}

const imageFormats: readonly string[] = ["png", "jpeg", "webp", "gif"];

export function parseContent(json: string): string | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const format = text(decoded, "format");
  const data = text(decoded, "data");
  return imageFormats.includes(format) && data !== ""
    ? `data:image/${format};base64,${data}`
    : null;
}
