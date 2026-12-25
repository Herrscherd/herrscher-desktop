import { commands, type ImageFilesCode } from "../bridge/commands";
import type { Failure } from "../daemon";
import { fixtureRequested } from "../fixture/gate";

export type ImageFiles = { ok: true; files: string[] } | ImageFilesRefusal;

type ImageFilesRefusal = { ok: false; code: ImageFilesCode; detail: string };

export type AvatarPick = { ok: true; file: string | null } | { ok: false; failure: Failure };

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

function refusalOf(error: unknown): ImageFilesRefusal {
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

export async function pickAvatarFile(title: string, kinds: string): Promise<AvatarPick> {
  if (fixtureRequested()) {
    return { ok: true, file: null };
  }
  try {
    return { ok: true, file: await commands.pickAvatarFile(title, kinds) };
  } catch (error) {
    const { code, detail } = refusalOf(error);
    return {
      ok: false,
      failure: {
        code: code === "not_unicode" ? "file_name_unreadable" : "bridge_rejected",
        detail,
      },
    };
  }
}
