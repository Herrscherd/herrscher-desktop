import { commandArgv } from "./blockArgv";
import type { BlockNode } from "./blockTree";
import type { Verdict } from "./gallery";

export type SortOrder = "newest" | "oldest";
export type RatingFloor = "0" | "1" | "2" | "3" | "4" | "5";

export const handMade = "hand-made";
export const anyGenerator = "";

export interface GalleryScope {
  project: string;
  collection: string;
  verdict: Verdict | "";
  rating: RatingFloor;
  generator: string;
  tag: string;
  find: string;
  order: SortOrder;
}

export interface BankAddress {
  family: string;
  bank: string;
}

export const wholeBank: GalleryScope = {
  project: "",
  collection: "",
  verdict: "",
  rating: "0",
  generator: anyGenerator,
  tag: "",
  find: "",
  order: "newest",
};

export const pageSize = 100;
export const lotSize = 500;

export type GalleryWrite = "annotate" | "store" | "triage";

export interface GallerySource {
  family: string;
  writes: readonly string[];
}

export function gallerySourceOf(root: BlockNode | null): GallerySource | null {
  const family = root?.type === "gallery" ? root.bind?.verb[0] : undefined;
  return root === null || family === undefined ? null : { family, writes: root.writes };
}

function operationArgv(
  address: BankAddress,
  operation: string,
  params: Record<string, string>,
): string[] {
  return commandArgv([address.family, operation], { bank: address.bank, ...params }, true);
}

function operatorArgv(
  address: BankAddress,
  operation: string,
  params: Record<string, string>,
): string[] {
  return commandArgv([address.family, operation], { bank: address.bank, ...params }, false);
}

function withoutBlanks(params: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== ""));
}

export function instancesArgv(family: string): string[] {
  return [family, "list", "--json"];
}

export function overviewArgv(address: BankAddress): string[] {
  return operationArgv(address, "overview", {});
}

function generatorParams(generator: string): Record<string, string> {
  return generator === handMade ? { source: handMade } : { generator };
}

export function searchArgv(
  address: BankAddress,
  scope: GalleryScope,
  limit: number,
  after: string,
): string[] {
  return operationArgv(
    address,
    "search",
    withoutBlanks({
      project: scope.project,
      collection: scope.collection,
      status: scope.verdict,
      rating: scope.rating === "0" ? "" : scope.rating,
      ...generatorParams(scope.generator),
      tag: scope.tag,
      find: scope.find.trim(),
      order: scope.order,
      limit: String(limit),
      after,
    }),
  );
}

export function showArgv(address: BankAddress, entry: number): string[] {
  return operationArgv(address, "show", { entry: String(entry) });
}

export function contentArgv(address: BankAddress, hash: string): string[] {
  return operationArgv(address, "content", { hash });
}

export function lotOf(place: { project: string; collection: string }): string {
  return `${place.project}/${place.collection}`;
}

export interface EntryChange {
  status?: Verdict;
  rating?: number;
  tag?: string;
  untag?: string;
}

export function annotateArgv(
  address: BankAddress,
  lot: string,
  entry: number,
  change: EntryChange,
): string[] {
  return operationArgv(
    address,
    "annotate",
    withoutBlanks({
      lot,
      entry: String(entry),
      status: change.status ?? "",
      rating: change.rating === undefined ? "" : String(change.rating),
      tag: change.tag ?? "",
      untag: change.untag ?? "",
    }),
  );
}

export function fileNameOf(file: string): string {
  return file.split(/[\\/]/).at(-1) ?? "";
}

function imageNameOf(file: string): string {
  const base = fileNameOf(file);
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(0, dot) : base;
}

export function storeArgv(address: BankAddress, lot: string, file: string): string[] {
  return operationArgv(address, "store", withoutBlanks({ lot, file, name: imageNameOf(file) }));
}

export function proposalsArgv(family: string): string[] {
  return [family, "proposals", "--json"];
}

export function ignoreArgv(family: string, proposal: string): string[] {
  return commandArgv([family, "ignore"], { proposal }, false);
}

export function triageArgv(
  address: BankAddress,
  lot: string,
  changes: string,
  summary: string,
  author: string,
): string[] {
  return operatorArgv(address, "triage", withoutBlanks({ lot, changes, summary, author }));
}
