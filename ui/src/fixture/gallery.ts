import {
  type BankAddress,
  contentArgv,
  type GalleryScope,
  instancesArgv,
  lotSize,
  overviewArgv,
  pageSize,
  proposalsArgv,
  searchArgv,
  showArgv,
  wholeBank,
} from "../model/galleryArgv";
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

function replyTo(argv: string[], value: unknown): Record<string, string> {
  return { [argv.join(" ")]: JSON.stringify(value) };
}

const bankReplies: Record<string, string> = {
  ...replyTo(instancesArgv(address.family), bank.instances),
  ...replyTo(overviewArgv(address), bank.overview),
  "mail unread --json": JSON.stringify(bank.unread),
  ...Object.fromEntries(
    Object.entries(bank.images).map(([hash, image]) => [
      contentArgv(address, hash).join(" "),
      JSON.stringify(image),
    ]),
  ),
};

export const browseReplies: Record<string, string> = {
  ...bankReplies,
  ...replyTo(proposalsArgv(address.family), []),
  ...replyTo(searchArgv(address, browseScope, pageSize, ""), bank.browse),
  ...replyTo(showArgv(address, bank.selected), bank.detail),
};

export const triageReplies: Record<string, string> = {
  ...bankReplies,
  ...replyTo(proposalsArgv(address.family), bank.proposals),
  ...replyTo(searchArgv(address, lotScope, pageSize, ""), bank.lot),
  ...replyTo(searchArgv(address, lotScope, lotSize, ""), { ...bank.lot, next: restOfLot }),
};

export const triageUnanswered = [searchArgv(address, lotScope, lotSize, restOfLot).join(" ")];
