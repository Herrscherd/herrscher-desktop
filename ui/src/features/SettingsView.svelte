<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  ArrowLeft,
  Bot,
  Button,
  CircleCheck,
  Column,
  Dot,
  FileText,
  GitBranch,
  Icon,
  type IconGlyph,
  Kbd,
  ListItem,
  Lock,
  Plug,
  ScrollArea,
  SearchField,
  Server,
  Sidebar,
  Stack,
  Text,
  WandSparkles,
} from "../lib/ui";
import { defaultSettingsSection, type SettingsSection } from "../model/settings";
import ApprovalsSettings from "./ApprovalsSettings.svelte";
import HostsSettings from "./HostsSettings.svelte";
import McpSettings from "./McpSettings.svelte";
import MemorySettings from "./MemorySettings.svelte";
import PrivacySettings from "./PrivacySettings.svelte";
import ProvidersSettings from "./ProvidersSettings.svelte";
import SkillsSettings from "./SkillsSettings.svelte";
import WorktreesSettings from "./WorktreesSettings.svelte";

interface Props {
  version: string;
  daemonOnline: boolean;
  initialSection?: SettingsSection;
  onclose: () => void;
}

let {
  version,
  daemonOnline,
  initialSection = defaultSettingsSection,
  onclose,
}: Props = $props();

interface NavEntry {
  section: SettingsSection;
  label: string;
  icon: IconGlyph;
}

interface NavGroup {
  label: string;
  entries: NavEntry[];
}

const { language, t } = useLocale();
let section = $state<SettingsSection>(initialSection);
let query = $state("");

$effect(() => {
  section = initialSection;
});

const navGroups = $derived<NavGroup[]>([
  {
    label: t("settings.group.agents"),
    entries: [
      { section: "providers", label: t("settings.nav.providers"), icon: Bot },
      { section: "skills", label: t("settings.nav.skills"), icon: WandSparkles },
      { section: "mcp", label: t("settings.nav.mcp"), icon: Plug },
      { section: "memory", label: t("settings.nav.memory"), icon: FileText },
    ],
  },
  {
    label: t("settings.group.execution"),
    entries: [
      { section: "approvals", label: t("settings.nav.approvals"), icon: CircleCheck },
      { section: "hosts", label: t("settings.nav.hosts"), icon: Server },
      { section: "worktrees", label: t("settings.nav.worktrees"), icon: GitBranch },
    ],
  },
  {
    label: t("settings.group.sharing"),
    entries: [{ section: "privacy", label: t("settings.nav.privacy"), icon: Lock }],
  },
]);

const sectionPadding: Record<SettingsSection, string> = {
  providers: "28px 40px 0",
  skills: "28px 32px 0",
  mcp: "28px 32px 0",
  memory: "28px 40px 0",
  approvals: "28px 40px 0",
  hosts: "28px 40px 0",
  worktrees: "28px 40px 0",
  privacy: "28px 40px 0",
};

const needle = $derived(query.trim().toLocaleLowerCase(language));
const visibleGroups = $derived<NavGroup[]>(
  navGroups
    .map((group) => ({
      label: group.label,
      entries: group.entries.filter((entry) => entry.label.toLocaleLowerCase(language).includes(needle)),
    }))
    .filter((group) => group.entries.length > 0),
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
      <Stack paddingCss="0 8px">
        {#each visibleGroups as group (group.label)}
          <Text size="xs" tone="di" weight={500} paddingCss="8px 14px 3px 8px" gapCss="5px">{group.label}</Text>
          {#each group.entries as entry (entry.section)}
            <ListItem
              dense
              size="md"
              active={section === entry.section}
              onclick={() => {
                section = entry.section;
              }}
            >
              <Icon glyph={entry.icon} size={15} tone={section === entry.section ? "fg" : "mu"} />
              <Text size="md" tone="tx">{entry.label}</Text>
            </ListItem>
          {/each}
        {/each}
      </Stack>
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
      <Column width={section === "mcp" ? "full" : 840} paddingCss={sectionPadding[section]}>
        {#if section === "providers"}
          <ProvidersSettings {daemonOnline} />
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
        {:else if section === "privacy"}
          <PrivacySettings {daemonOnline} />
        {/if}
      </Column>
    </ScrollArea>
  </Stack>
