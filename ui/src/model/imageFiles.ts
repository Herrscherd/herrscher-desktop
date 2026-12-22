import { invoke } from "@tauri-apps/api/core";

export type ImageFiles =
  | { ok: true; files: string[] }
  | { ok: false; code: RefusalCode; detail: string };

const refusalCodes = ["not_absolute", "unreadable", "empty", "too_many", "not_unicode"] as const;

type RefusalCode = (typeof refusalCodes)[number];

function refusalOf(error: unknown): ImageFiles {
  if (typeof error === "object" && error !== null && "code" in error && "detail" in error) {
    const { code, detail } = error;
    const known = refusalCodes.find((refusal) => refusal === code);
    if (known !== undefined) {
      return { ok: false, code: known, detail: String(detail) };
    }
  }
  return { ok: false, code: "unreadable", detail: String(error) };
}

export async function imageFiles(path: string): Promise<ImageFiles> {
  try {
    return { ok: true, files: await invoke<string[]>("image_files", { path }) };
  } catch (error) {
    return refusalOf(error);
  }
}
