<script lang="ts">
import { useLocale } from "../i18n/context";
import { ArrowLeft, Button, Dot, Kbd, ListItem, Pane, ScrollArea, Sidebar, Stack, Text } from "../lib/ui";
import type { Registry } from "../model/registry.svelte";
import AppearanceSettings from "./AppearanceSettings.svelte";
import ApprovalsSettings from "./ApprovalsSettings.svelte";
import BlockScreen from "./BlockScreen.svelte";
import HealthSettings from "./HealthSettings.svelte";
import HostsSettings from "./HostsSettings.svelte";
import McpSettings from "./McpSettings.svelte";
import MemorySettings from "./MemorySettings.svelte";
import PluginSettingsForm from "./PluginSettingsForm.svelte";
import PrivacySettings from "./PrivacySettings.svelte";
import ProvidersSettings from "./ProvidersSettings.svelte";
import SkillsSettings from "./SkillsSettings.svelte";
import UserAppsSettings from "./UserAppsSettings.svelte";
import WorktreesSettings from "./WorktreesSettings.svelte";

interface Props {
  registry: Registry;
  version: string;
  daemonOnline: boolean;
  onclose: () => void;
}

let { registry, version, daemonOnline, onclose }: Props = $props();

const { t, label } = useLocale();
const section = $derived(registry.route.params.section ?? "hosts");
const pluginPage = $derived(registry.settingsScreen(section));
</script>

<Stack direction="row" align="stretch" grow>
    <Sidebar label={t("settings.navLabel")} width={248} footPadding="0 14px">
      {#snippet header()}
        <Stack direction="row" gap={2} align="center" justify="between" grow>
          <Button variant="ghost" size="sm" icon={ArrowLeft} tight loose insetStart onclick={onclose}>{t("settings.back")}</Button>
          <Kbd>{t("keys.escape")}</Kbd>
        </Stack>
      {/snippet}
      {#each registry.settings as group (group.key)}
        <Text size="xs" tone="di">{t(group.key)}</Text>
        {#each group.sections as item (item.id)}
          <ListItem
            active={section === item.id}
            onclick={() => {
              registry.open(item.route);
            }}
          >
            <Text size="sm" tone="fg">{label(item.text)}</Text>
          </ListItem>
        {/each}
      {/each}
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
      <Column width={section === "mcp" ? "full" : 840} paddingCss={section === "mcp" ? "28px 32px" : "28px 40px 0"}>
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
        {:else if section === "privacy"}
          <PrivacySettings {daemonOnline} />
        {:else if section === "health"}
          <HealthSettings {daemonOnline} />
        {:else if section === "appearance"}
          <AppearanceSettings {registry} />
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
