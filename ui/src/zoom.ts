import { getCurrentWebview } from "@tauri-apps/api/webview";
import type { ZoomLevel } from "./model/zoom";

export async function setWebviewZoom(level: ZoomLevel): Promise<boolean> {
  try {
    await getCurrentWebview().setZoom(level / 100);
    return true;
  } catch {
    return false;
  }
}
