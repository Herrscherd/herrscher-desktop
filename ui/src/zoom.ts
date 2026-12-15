import { getCurrentWebview } from "@tauri-apps/api/webview";
import type { ZoomLevel } from "./model/zoom";

export function setWebviewZoom(level: ZoomLevel): Promise<void> {
  return getCurrentWebview().setZoom(level / 100);
}
