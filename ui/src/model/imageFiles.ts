import { commands, type ImageFilesCode } from "../bridge/commands";
import { type Refusal, refusalOf, type unexpected } from "./refusal";

export type ImageFiles =
  | { ok: true; files: string[] }
  | ({ ok: false } & Refusal<ImageFilesCode | typeof unexpected>);

const refusalCodes: Record<ImageFilesCode, true> = {
  not_absolute: true,
  unreadable: true,
  empty: true,
  too_many: true,
  not_unicode: true,
};

export async function imageFiles(path: string): Promise<ImageFiles> {
  try {
    return { ok: true, files: await commands.imageFiles(path) };
  } catch (error) {
    return { ok: false, ...refusalOf(error, refusalCodes) };
  }
}
