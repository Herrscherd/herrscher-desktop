import { getVersion } from "@tauri-apps/api/app";

export async function loadVersion(): Promise<string> {
  try {
    return await getVersion();
  } catch {
    return "";
  }
}
