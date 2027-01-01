import type { Component } from "svelte";
import {
  Activity,
  Bell,
  Blocks,
  Bot,
  BotMessageSquare,
  CodeXml,
  FolderGit2,
  GitFork,
  Globe,
  HardDrive,
  type IconGlyph,
  Info,
  Keyboard,
  KeyRound,
  LockGlyph,
  MessageSquareText,
  nativeIcons,
  Radio,
  Server,
  Settings2,
  ShieldCheck,
  ShieldGlyph,
  SidebarBookGlyph,
  SidebarBrainGlyph,
  SidebarBuildingGlyph,
  SidebarCalendarGlyph,
  SidebarCardGlyph,
  SidebarChainGlyph,
  SidebarLaptopGlyph,
  SidebarMailGlyph,
  SidebarPeopleGlyph,
  Sparkles,
  UserRound,
  Wrench,
} from "../lib/ui";
import { isNativeSettingId, type NativeSettingId } from "../model/registry";
import AboutSettings from "./AboutSettings.svelte";
import AgentsSettings from "./AgentsSettings.svelte";
import AppearanceSettings from "./AppearanceSettings.svelte";
import ApprovalsSettings from "./ApprovalsSettings.svelte";
import BotsSettings from "./BotsSettings.svelte";
import ConnectionsSettings from "./ConnectionsSettings.svelte";
import ConversationSettings from "./ConversationSettings.svelte";
import DaemonSettings from "./DaemonSettings.svelte";
import DrivesSettings from "./DrivesSettings.svelte";
import EditorsSettings from "./EditorsSettings.svelte";
import ForgesSettings from "./ForgesSettings.svelte";
import GeneralSettings from "./GeneralSettings.svelte";
import HealthSettings from "./HealthSettings.svelte";
import HostsSettings from "./HostsSettings.svelte";
import MailsSettings from "./MailsSettings.svelte";
import McpSettings from "./McpSettings.svelte";
import MemorySettings from "./MemorySettings.svelte";
import ModelsSettings from "./ModelsSettings.svelte";
import NotificationsSettings from "./NotificationsSettings.svelte";
import OrganisationSettings from "./OrganisationSettings.svelte";
import PasserellesSettings from "./PasserellesSettings.svelte";
import PcAccessSettings from "./PcAccessSettings.svelte";
import PlansSettings from "./PlansSettings.svelte";
import PrivacySettings from "./PrivacySettings.svelte";
import ProjectSharingSettings from "./ProjectSharingSettings.svelte";
import ProvidersSettings from "./ProvidersSettings.svelte";
import SchedulesSettings from "./SchedulesSettings.svelte";
import SecretsSettings from "./SecretsSettings.svelte";
import ShortcutsSettings from "./ShortcutsSettings.svelte";
import SkillsSettings from "./SkillsSettings.svelte";
import StorageSettings from "./StorageSettings.svelte";
import SuperAdminSettings from "./SuperAdminSettings.svelte";
import SurfacesSettings from "./SurfacesSettings.svelte";
import type { SettingsPageProps } from "./settingsPageProps";
import UserAppsSettings from "./UserAppsSettings.svelte";
import WorktreesSettings from "./WorktreesSettings.svelte";

export interface SettingsPresentation {
  icon: IconGlyph;
  page: Component<SettingsPageProps>;
}

const nativeSettingPresentations = {
  general: { icon: Settings2, page: GeneralSettings },
  notifications: { icon: Bell, page: NotificationsSettings },
  appearance: { icon: nativeIcons.palette, page: AppearanceSettings },
  conversation: { icon: MessageSquareText, page: ConversationSettings },
  shortcuts: { icon: Keyboard, page: ShortcutsSettings },
  agents: { icon: UserRound, page: AgentsSettings },
  providers: { icon: Bot, page: ProvidersSettings },
  models: { icon: Sparkles, page: ModelsSettings },
  skills: { icon: SidebarBookGlyph, page: SkillsSettings },
  mcp: { icon: SidebarBookGlyph, page: McpSettings },
  memory: { icon: SidebarBrainGlyph, page: MemorySettings },
  components: { icon: Blocks, page: UserAppsSettings },
  approvals: { icon: ShieldCheck, page: ApprovalsSettings },
  hosts: { icon: Server, page: HostsSettings },
  worktrees: { icon: FolderGit2, page: WorktreesSettings },
  surfaces: { icon: Globe, page: SurfacesSettings },
  schedules: { icon: SidebarCalendarGlyph, page: SchedulesSettings },
  passerelles: { icon: Radio, page: PasserellesSettings },
  bots: { icon: BotMessageSquare, page: BotsSettings },
  editors: { icon: CodeXml, page: EditorsSettings },
  forges: { icon: GitFork, page: ForgesSettings },
  drives: { icon: HardDrive, page: DrivesSettings },
  mails: { icon: SidebarMailGlyph, page: MailsSettings },
  secrets: { icon: KeyRound, page: SecretsSettings },
  connections: { icon: SidebarChainGlyph, page: ConnectionsSettings },
  organisation: { icon: SidebarBuildingGlyph, page: OrganisationSettings },
  "project-sharing": { icon: SidebarPeopleGlyph, page: ProjectSharingSettings },
  privacy: { icon: LockGlyph, page: PrivacySettings },
  plans: { icon: SidebarCardGlyph, page: PlansSettings },
  "pc-access": { icon: SidebarLaptopGlyph, page: PcAccessSettings },
  "super-admin": { icon: ShieldGlyph, page: SuperAdminSettings },
  daemon: { icon: Activity, page: DaemonSettings },
  diagnostic: { icon: Wrench, page: HealthSettings },
  storage: { icon: HardDrive, page: StorageSettings },
  about: { icon: Info, page: AboutSettings },
} satisfies Record<NativeSettingId, SettingsPresentation>;

export function settingsPresentationOf(section: string): SettingsPresentation | null {
  return isNativeSettingId(section) ? nativeSettingPresentations[section] : null;
}
