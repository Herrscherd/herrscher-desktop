import {
  type BankAddress,
  contentCall,
  type GalleryScope,
  instancesCall,
  lotSize,
  overviewCall,
  pageSize,
  proposalsCall,
  searchCall,
  showCall,
  wholeBank,
} from "../model/galleryArgv";
import { pluginArgv } from "../verbs/argv";
import type { PluginCall } from "../verbs/call";
import bank from "./gallery.json";

const address: BankAddress = { family: "images", bank: "default" };
const lot = { project: "enderbot", collection: "dice" };

const browseScope: GalleryScope = {
  ...wholeBank,
  ...lot,
  rating: "3",
  generator: "pixellab",
  tag: "casino",
};
const lotScope: GalleryScope = { ...wholeBank, ...lot };
const restOfLot = "1765893060000.1269";

export const galleryView = "imagebank";
export const galleryBundles = bank.bundles;

export const browseParams = {
  ...lot,
  rating: browseScope.rating,
  generator: browseScope.generator,
  tag: browseScope.tag,
  entry: String(bank.selected),
};
export const triageParams = { ...lot, triage: "open" };

function lineOf(call: PluginCall): string {
  return pluginArgv(call.path, call.params, call.json).join(" ");
}

function replyTo(call: PluginCall, value: unknown): Record<string, string> {
  return { [lineOf(call)]: JSON.stringify(value) };
}

export const unreadMailReply: Record<string, string> = {
  "mail unread --json": JSON.stringify(bank.unread),
};

const bankReplies: Record<string, string> = {
  ...replyTo(instancesCall(address.family), bank.instances),
  ...replyTo(overviewCall(address), bank.overview),
  ...unreadMailReply,
  ...Object.fromEntries(
    Object.entries(bank.images).map(([hash, image]) => [
      lineOf(contentCall(address, hash)),
      JSON.stringify(image),
    ]),
  ),
};

export const browseReplies: Record<string, string> = {
  ...bankReplies,
  ...replyTo(proposalsCall(address.family), []),
  ...replyTo(searchCall(address, browseScope, pageSize, ""), bank.browse),
  ...replyTo(showCall(address, bank.selected), bank.detail),
};

export const triageReplies: Record<string, string> = {
  ...bankReplies,
  ...replyTo(proposalsCall(address.family), bank.proposals),
  ...replyTo(searchCall(address, lotScope, pageSize, ""), bank.lot),
  ...replyTo(searchCall(address, lotScope, lotSize, ""), { ...bank.lot, next: restOfLot }),
};

export const triageUnanswered = [lineOf(searchCall(address, lotScope, lotSize, restOfLot))];
