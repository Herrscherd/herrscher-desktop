<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  ArrowLeft,
  Bot,
  BotMessageSquare,
  Button,
  ChevronDown,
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
  NavList,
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
import { settingsLayoutFor, stacksSettingsNav } from "./settingsLayout";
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
let viewportWidth = $state(window.innerWidth);
const stacked = $derived(stacksSettingsNav(viewportWidth));
let navOpen = $state(false);
let navToggle = $state<HTMLButtonElement>();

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

const layout = $derived(settingsLayoutFor(section, stacked));

const needle = $derived(query.trim().toLocaleLowerCase(language));
const visibleGroups = $derived(
  registry.settings
    .map((group) => ({
      key: group.key,
      sections: group.sections.filter((item) => label(item.text).toLocaleLowerCase(language).includes(needle)),
    }))
    .filter((group) => group.sections.length > 0),
);
const currentItem = $derived(registry.settings.flatMap((group) => group.sections).find((item) => item.id === section));
</script>

<svelte:window bind:innerWidth={viewportWidth} />

{#snippet backButton()}
  <Stack direction="row" gap={2} align="center" justify="between" grow>
    <Button variant="ghost" size="sm" icon={ArrowLeft} tight loose insetStart onclick={onclose}>{t("settings.back")}</Button>
    <Kbd>{t("keys.escape")}</Kbd>
  </Stack>
{/snippet}

{#snippet sectionList()}
  <Stack paddingCss="0 8px 6px">
    <SearchField bind:value={query} label={t("settings.search")} placeholder={t("settings.search")} />
  </Stack>
  <Stack paddingCss="0 8px" gapCss="normal" grow scrollY fid="nav">
    {#each visibleGroups as group (group.key)}
      <Text size="xs" tone="di" weight={500} paddingCss="8px 14px 3px 8px" gapCss="5px">{t(group.key)}</Text>
      {#each group.sections as item (item.id)}
        <ListItem
          dense
          size="md"
          active={section === item.id}
          onclick={() => {
            registry.open(item.route);
            if (stacked) {
              navOpen = false;
              navToggle?.focus();
            }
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
{/snippet}

{#snippet footerLine()}
  {#if version !== ""}
    <Stack direction="row" gap={2} align="center">
      <Dot tone="ok" />
      <Text size="sm" tone="mu" truncate>{t("settings.footer.daemon", { version })}</Text>
    </Stack>
  {/if}
{/snippet}

{#snippet page()}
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
{/snippet}

{#if stacked}
  <Stack grow>
    <Stack sunk paddingCss="8px" gap={2}>
      {@render backButton()}
      <Button
        bind:element={navToggle}
        variant="ghost"
        size="sm"
        icon={sectionIcons[section]}
        iconEnd={ChevronDown}
        expanded={navOpen}
        controls={navOpen ? "settings-nav" : undefined}
        onclick={() => {
          navOpen = !navOpen;
        }}
      >
        {currentItem === undefined ? "" : label(currentItem.text)}
      </Button>
      {#if navOpen}
        <NavList id="settings-nav" label={t("settings.navLabel")}>
          <Stack gap={2}>
            {@render sectionList()}
            {@render footerLine()}
          </Stack>
        </NavList>
      {/if}
    </Stack>
    <Stack grow divided>
      {@render page()}
    </Stack>
  </Stack>
{:else}
  <Stack direction="row" align="stretch" grow>
    <Sidebar label={t("settings.navLabel")} width={248} footPadding="0 14px" fill>
      {#snippet header()}
        {@render backButton()}
      {/snippet}
      {@render sectionList()}
      {#snippet footer()}
        {@render footerLine()}
      {/snippet}
    </Sidebar>
    {@render page()}
  </Stack>
{/if}
