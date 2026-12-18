import type { Component } from "svelte";
import {
  Bot,
  BotMessageSquare,
  CircleCheck,
  FileText,
  GitBranch,
  type IconGlyph,
  LayoutGrid,
  Lock,
  nativeIcons,
  Plug,
  Radio,
  Server,
  WandSparkles,
} from "../lib/ui";
import { isNativeSettingId, type NativeSettingId } from "../model/registry";
import AppearanceSettings from "./AppearanceSettings.svelte";
import ApprovalsSettings from "./ApprovalsSettings.svelte";
import BotsSettings from "./BotsSettings.svelte";
import EditorsSettings from "./EditorsSettings.svelte";
import HealthSettings from "./HealthSettings.svelte";
import HostsSettings from "./HostsSettings.svelte";
import McpSettings from "./McpSettings.svelte";
import MemorySettings from "./MemorySettings.svelte";
import NotificationsSettings from "./NotificationsSettings.svelte";
import PasserellesSettings from "./PasserellesSettings.svelte";
import PrivacySettings from "./PrivacySettings.svelte";
import ProvidersSettings from "./ProvidersSettings.svelte";
import SkillsSettings from "./SkillsSettings.svelte";
import SurfacesSettings from "./SurfacesSettings.svelte";
import type { SettingsPageProps } from "./settingsPageProps";
import UserAppsSettings from "./UserAppsSettings.svelte";
import WorktreesSettings from "./WorktreesSettings.svelte";

export interface SettingsPresentation {
  icon: IconGlyph;
  page: Component<SettingsPageProps>;
}

const nativeSettingPresentations = {
  providers: { icon: Bot, page: ProvidersSettings },
  skills: { icon: WandSparkles, page: SkillsSettings },
  mcp: { icon: Plug, page: McpSettings },
  memory: { icon: FileText, page: MemorySettings },
  approvals: { icon: CircleCheck, page: ApprovalsSettings },
  hosts: { icon: Server, page: HostsSettings },
  worktrees: { icon: GitBranch, page: WorktreesSettings },
  surfaces: { icon: nativeIcons.terminal, page: SurfacesSettings },
  passerelles: { icon: Radio, page: PasserellesSettings },
  bots: { icon: BotMessageSquare, page: BotsSettings },
  editors: { icon: nativeIcons["file-pen"], page: EditorsSettings },
  privacy: { icon: Lock, page: PrivacySettings },
  notifications: { icon: nativeIcons.bell, page: NotificationsSettings },
  appearance: { icon: nativeIcons.palette, page: AppearanceSettings },
  apps: { icon: LayoutGrid, page: UserAppsSettings },
  health: { icon: nativeIcons.shield, page: HealthSettings },
} satisfies Record<NativeSettingId, SettingsPresentation>;

export function settingsPresentationOf(section: string): SettingsPresentation | null {
  return isNativeSettingId(section) ? nativeSettingPresentations[section] : null;
}
