import { getCurrentWebview } from "@tauri-apps/api/webview";
import type { ZoomLevel } from "./model/zoom";

export async function setWebviewZoom(level: ZoomLevel): Promise<void> {
  try {
    await getCurrentWebview().setZoom(level / 100);
  } catch {
    return;
  }
}
