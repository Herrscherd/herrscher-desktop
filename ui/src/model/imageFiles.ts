import { commands, type ImageFilesCode } from "../bridge/commands";

export type ImageFiles =
  | { ok: true; files: string[] }
  | { ok: false; code: ImageFilesCode; detail: string };

const refusalCodes: Record<ImageFilesCode, true> = {
  not_absolute: true,
  unreadable: true,
  empty: true,
  too_many: true,
  not_unicode: true,
};

function isRefusal(code: unknown): code is ImageFilesCode {
  return typeof code === "string" && Object.hasOwn(refusalCodes, code);
}

function refusalOf(error: unknown): ImageFiles {
  if (typeof error === "object" && error !== null && "code" in error && "detail" in error) {
    const { code, detail } = error;
    if (isRefusal(code)) {
      return { ok: false, code, detail: String(detail) };
    }
  }
  return { ok: false, code: "unreadable", detail: String(error) };
}

export async function imageFiles(path: string): Promise<ImageFiles> {
  try {
    return { ok: true, files: await commands.imageFiles(path) };
  } catch (error) {
    return refusalOf(error);
  }
}
