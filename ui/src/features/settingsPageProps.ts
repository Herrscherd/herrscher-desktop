import type { HealthSource } from "../model/health.svelte";
import type { SessionForm } from "../model/newSession";
import type { Registry } from "../model/registry.svelte";
import type { Workspace } from "../model/workspace.svelte";

export type NoticeControls = Pick<Workspace, "quiet" | "sendTestNotice" | "playSound">;

export interface SettingsPageProps {
  notices: NoticeControls;
  registry: Registry;
  daemonOnline: boolean;
  health: HealthSource;
  ondraft: (form: SessionForm) => void;
  onterminal: (session: string) => void;
}
