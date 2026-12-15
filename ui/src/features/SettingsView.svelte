<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  ArrowLeft,
  Bot,
  BotMessageSquare,
  Button,
  CircleCheck,
  Column,
  Dot,
  FileText,
  GitBranch,
  Icon,
  type IconGlyph,
  Kbd,
  LayoutGrid,
  ListItem,
  Lock,
  nativeIcons,
  Plug,
  Radio,
  ScrollArea,
  SearchField,
  Server,
  Sidebar,
  Stack,
  Text,
  WandSparkles,
} from "../lib/ui";
import type { Registry } from "../model/registry.svelte";
import AppearanceSettings from "./AppearanceSettings.svelte";
import ApprovalsSettings from "./ApprovalsSettings.svelte";
import BlockScreen from "./BlockScreen.svelte";
import BotsSettings from "./BotsSettings.svelte";
import EditorsSettings from "./EditorsSettings.svelte";
import HealthSettings from "./HealthSettings.svelte";
import HostsSettings from "./HostsSettings.svelte";
import McpSettings from "./McpSettings.svelte";
import MemorySettings from "./MemorySettings.svelte";
import NotificationsSettings from "./NotificationsSettings.svelte";
import PasserellesSettings from "./PasserellesSettings.svelte";
import PluginSettingsForm from "./PluginSettingsForm.svelte";
import PrivacySettings from "./PrivacySettings.svelte";
import ProvidersSettings from "./ProvidersSettings.svelte";
import SkillsSettings from "./SkillsSettings.svelte";
import SurfacesSettings from "./SurfacesSettings.svelte";
import UserAppsSettings from "./UserAppsSettings.svelte";
import WorktreesSettings from "./WorktreesSettings.svelte";

interface Props {
  registry: Registry;
  version: string;
  daemonOnline: boolean;
  onclose: () => void;
}

let { registry, version, daemonOnline, onclose }: Props = $props();

const { language, label, t } = useLocale();
const section = $derived(registry.route.params.section ?? "hosts");
const pluginPage = $derived(registry.settingsScreen(section));
let query = $state("");

const sectionIcons: Record<string, IconGlyph> = {
  providers: Bot,
  skills: WandSparkles,
  mcp: Plug,
  memory: FileText,
  approvals: CircleCheck,
  hosts: Server,
  passerelles: Radio,
  bots: BotMessageSquare,
  worktrees: GitBranch,
  privacy: Lock,
  appearance: nativeIcons.palette,
  notifications: nativeIcons.bell,
  editors: nativeIcons["file-pen"],
  surfaces: nativeIcons.terminal,
  apps: LayoutGrid,
  health: nativeIcons.shield,
};

interface SectionLayout {
  padding: string;
  width: 840 | "full";
}

const sectionLayout: Record<string, SectionLayout> = {
  providers: { padding: "28px 40px 0", width: 840 },
  skills: { padding: "28px 32px 0", width: "full" },
  mcp: { padding: "28px 32px 0", width: "full" },
  memory: { padding: "28px 40px 0", width: 840 },
  approvals: { padding: "28px 40px 0", width: 840 },
  hosts: { padding: "28px 40px 0", width: 840 },
  worktrees: { padding: "28px 40px 0", width: 840 },
  passerelles: { padding: "28px 40px 0", width: 840 },
  bots: { padding: "28px 40px 0", width: 840 },
  privacy: { padding: "28px 40px 0", width: 840 },
  notifications: { padding: "28px 40px 0", width: 840 },
  editors: { padding: "28px 40px 0", width: 840 },
  surfaces: { padding: "28px 40px 0", width: 840 },
};

const defaultLayout: SectionLayout = { padding: "16px", width: 840 };

const layout = $derived(sectionLayout[section] ?? defaultLayout);

const needle = $derived(query.trim().toLocaleLowerCase(language));
const visibleGroups = $derived(
  registry.settings
    .map((group) => ({
      key: group.key,
      sections: group.sections.filter((item) => label(item.text).toLocaleLowerCase(language).includes(needle)),
    }))
    .filter((group) => group.sections.length > 0),
);
</script>

<Stack direction="row" align="stretch" grow>
  <Sidebar label={t("settings.navLabel")} width={236} footPadding="0 14px">
    {#snippet header()}
      <Stack direction="row" gap={2} align="center" justify="between" grow>
        <Button variant="ghost" size="sm" icon={ArrowLeft} tight loose insetStart onclick={onclose}>{t("settings.back")}</Button>
        <Kbd>{t("keys.escape")}</Kbd>
      </Stack>
    {/snippet}
    <Stack paddingCss="0 8px 6px">
      <SearchField bind:value={query} label={t("settings.search")} placeholder={t("settings.search")} />
    </Stack>
    <div data-fid="nav">
    <Stack paddingCss="0 8px">
      {#each visibleGroups as group (group.key)}
        <Text size="xs" tone="di" weight={500} paddingCss="8px 14px 3px 8px" gapCss="5px">{t(group.key)}</Text>
        {#each group.sections as item (item.id)}
          <ListItem
            dense
            size="md"
            active={section === item.id}
            onclick={() => {
              registry.open(item.route);
            }}
          >
            {#if sectionIcons[item.id] !== undefined}
              <Icon glyph={sectionIcons[item.id]} size={15} tone={section === item.id ? "fg" : "mu"} />
            {/if}
            <Text size="md" tone="tx">{label(item.text)}</Text>
          </ListItem>
        {/each}
      {/each}
    </Stack>
    </div>
    {#snippet footer()}
      {#if version !== ""}
        <Stack direction="row" gap={2} align="center">
          <Dot tone="ok" />
          <Text size="sm" tone="mu" truncate>{t("settings.footer.daemon", { version })}</Text>
        </Stack>
      {/if}
    {/snippet}
  </Sidebar>
  <ScrollArea label={t("settings.label")}>
    <Column width={layout.width} paddingCss={layout.padding}>
      {#if section === "providers"}
        <ProvidersSettings {registry} {daemonOnline} />
      {:else if section === "skills"}
        <SkillsSettings {daemonOnline} />
      {:else if section === "memory"}
        <MemorySettings {daemonOnline} />
      {:else if section === "mcp"}
        <McpSettings {daemonOnline} />
      {:else if section === "approvals"}
        <ApprovalsSettings />
      {:else if section === "hosts"}
        <HostsSettings {daemonOnline} />
      {:else if section === "worktrees"}
        <WorktreesSettings {daemonOnline} />
      {:else if section === "passerelles"}
        <PasserellesSettings {registry} {daemonOnline} />
      {:else if section === "bots"}
        <BotsSettings {daemonOnline} />
      {:else if section === "privacy"}
        <PrivacySettings {daemonOnline} />
      {:else if section === "health"}
        <HealthSettings {daemonOnline} />
      {:else if section === "appearance"}
        <AppearanceSettings {registry} />
      {:else if section === "notifications"}
        <NotificationsSettings {registry} />
      {:else if section === "editors"}
        <EditorsSettings />
      {:else if section === "surfaces"}
        <SurfacesSettings />
      {:else if section === "apps"}
        <UserAppsSettings {registry} {daemonOnline} />
      {:else}
        <BlockScreen kind={pluginPage === null ? "" : pluginPage.kind} root={pluginPage === null ? null : pluginPage.root} params={{}} {registry} />
        {#if pluginPage !== null}
          {#key section}
            <PluginSettingsForm kind={pluginPage.kind} keys={pluginPage.settings} />
          {/key}
        {/if}
      {/if}
    </Column>
  </ScrollArea>
</Stack>
