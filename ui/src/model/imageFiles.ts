import { invoke } from "@tauri-apps/api/core";

export type ImageFiles =
  | { ok: true; files: string[] }
  | { ok: false; code: "not_absolute" | "unreadable" | "empty"; detail: string };

function refusalOf(error: unknown): ImageFiles {
  if (typeof error === "object" && error !== null && "code" in error && "detail" in error) {
    const { code, detail } = error;
    if (code === "not_absolute" || code === "unreadable" || code === "empty") {
      return { ok: false, code, detail: String(detail) };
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
