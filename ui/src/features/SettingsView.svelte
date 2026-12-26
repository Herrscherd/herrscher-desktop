<script lang="ts">
import { onMount } from "svelte";
import { useLocale } from "../i18n/context";
import {
  ArrowLeft,
  Button,
  Column,
  Dot,
  Icon,
  Kbd,
  ListItem,
  NavList,
  ScrollArea,
  SearchField,
  Sidebar,
  Spacer,
  Stack,
  Text,
} from "../lib/ui";
import type { HealthSource } from "../model/health.svelte";
import type { Registry } from "../model/registry.svelte";
import { settingsMark } from "../model/settingsMarks";
import BlockScreen from "./BlockScreen.svelte";
import PluginSettingsForm from "./PluginSettingsForm.svelte";
import SettingsPage from "./SettingsPage.svelte";
import { settingsLayoutFor, stacksSettingsNav } from "./settingsLayout";
import {
  focusNav,
  type NavSnapshot,
  navFocusTarget,
  placeNavFocusQuietly,
  reconcileNav,
  toggledNavOpen,
} from "./settingsNav";
import type { SettingsPageProps } from "./settingsPageProps";
import { settingsPresentationOf } from "./settingsSections";

interface Props {
  notices: SettingsPageProps["notices"];
  health: HealthSource;
  registry: Registry;
  version: string;
  daemonOnline: boolean;
  onclose: () => void;
  ondraft: SettingsPageProps["ondraft"];
  onterminal: SettingsPageProps["onterminal"];
  navOpen?: boolean;
}

let { notices, registry, version, daemonOnline, onclose, ondraft, onterminal, navOpen = $bindable(false), health }: Props = $props();

const { language, label, t } = useLocale();
const section = $derived(registry.route.params.section ?? "hosts");
const pluginPage = $derived(registry.settingsScreen(section));
let query = $state("");
let viewportWidth = $state(window.innerWidth);
const stacked = $derived(stacksSettingsNav(viewportWidth));
let navToggle = $state<HTMLButtonElement>();
let sidebar = $state<HTMLElement>();
let observedNav: NavSnapshot | undefined;

const presentation = $derived(settingsPresentationOf(section));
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

$effect(() => {
  if (stacked && !navOpen) {
    query = "";
  }
});

$effect(() => {
  const current = { open: navOpen, stacked };
  if (observedNav === undefined) {
    observedNav = current;
    return;
  }
  const focusLost = document.activeElement === null || document.activeElement === document.body;
  const next = reconcileNav(observedNav, current, focusLost);
  observedNav = { open: next.open, stacked };
  if (next.open !== navOpen) {
    navOpen = next.open;
  }
  if (next.focus !== null) {
    focusNav(next.focus, navElements());
  }
});

function navElements() {
  return {
    toggle: navToggle,
    activeItem: sidebar?.querySelector<HTMLElement>('[aria-current="true"]') ?? undefined,
  };
}

onMount(() => {
  placeNavFocusQuietly(navFocusTarget(stacked), navElements());
});
</script>

<svelte:window bind:innerWidth={viewportWidth} />

{#snippet backButton()}
  <Stack direction="row" gap={2} align="center" justify="between" grow>
    <Button variant="ghost" size="sm" icon={ArrowLeft} loose insetStart onclick={onclose}>{t("settings.back")}</Button>
    <Kbd>{t("keys.escape")}</Kbd>
  </Stack>
{/snippet}

{#snippet searchField()}
  <Stack paddingCss="0 var(--space-8) var(--space-6)">
    <SearchField bind:value={query} label={t("settings.search")} placeholder={t("settings.search")} />
  </Stack>
{/snippet}

{#snippet sectionList()}
  <Stack gapCss="normal">
    {#each visibleGroups as group (group.key)}
      <Text size="xs" tone="di" weight={500} paddingCss="var(--space-8) var(--space-14) var(--space-3) var(--space-8)" gapCss="var(--space-5)">{t(group.key)}</Text>
      {#each group.sections as item (item.id)}
        {@const itemPresentation = settingsPresentationOf(item.id)}
        <ListItem
          dense
          size="md"
          active={section === item.id}
          onclick={() => {
            registry.open(item.route);
            if (stacked) {
              navOpen = false;
            }
          }}
        >
          {#if itemPresentation !== null}
            <Icon glyph={itemPresentation.icon} size={15} tone={section === item.id ? "fg" : "mu"} />
          {/if}
          <Text size="md" tone="tx">{label(item.text)}</Text>
          {@const mark = settingsMark(item.id, health.snapshot)}
          {#if mark !== null}
            <Spacer />
            {#if mark.kind === "count"}
              <Text size="sm" tone="di" numeric>{mark.count}</Text>
            {:else}
              <Dot tone="warn" label={t("settings.nav.providers.alert")} />
            {/if}
          {/if}
        </ListItem>
      {/each}
    {/each}
  </Stack>
{/snippet}

{#snippet footerLine()}
  {#if version !== ""}
    <Stack direction="row" gap={2} align="center" height="100%">
      <Dot tone="ok" />
      <Text size="sm" tone="mu" truncate>{t("settings.footer.daemon", { version })}</Text>
    </Stack>
  {/if}
{/snippet}

{#snippet column()}
  <Column width={layout.width} paddingCss={layout.padding}>
    {#if presentation !== null}
      {@const Page = presentation.page}
      <Page {notices} {registry} {daemonOnline} {health} {ondraft} {onterminal} />
    {:else}
      <SettingsPage title={currentItem === undefined ? t("settings.label") : label(currentItem.text)}>
        <BlockScreen kind={pluginPage === null ? "" : pluginPage.kind} root={pluginPage === null ? null : pluginPage.root} params={{}} {registry} />
        {#if pluginPage !== null}
          {#key section}
            <PluginSettingsForm kind={pluginPage.kind} keys={pluginPage.settings} {daemonOnline} />
          {/key}
        {/if}
      </SettingsPage>
    {/if}
  </Column>
{/snippet}

{#snippet page()}
  <ScrollArea label={t("settings.label")}>
    {@render column()}
  </ScrollArea>
{/snippet}

{#if stacked}
  <Stack grow>
    <Stack sunk padding={2} gap={2}>
      {@render backButton()}
      <Button
        bind:element={navToggle}
        variant="ghost"
        size="sm"
        icon={presentation?.icon}
        disclosureOpen={navOpen}
        expanded={navOpen}
        controls={navOpen ? "settings-nav" : undefined}
        truncate
        title={currentItem === undefined ? undefined : label(currentItem.text)}
        onclick={() => {
          navOpen = toggledNavOpen(navOpen);
        }}
      >
        <Text size="base" tone="tx" truncate minWidth="0">{currentItem === undefined ? "" : label(currentItem.text)}</Text>
      </Button>
      {#if navOpen}
        <NavList id="settings-nav" label={t("settings.navLabel")}>
          <Stack gap={2}>
            {@render searchField()}
            <Stack paddingCss="0 var(--space-8)">{@render sectionList()}</Stack>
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
    <Sidebar bind:element={sidebar} label={t("settings.navLabel")} width={248} footPadding="0 14px" fill>
      {#snippet header()}
        {@render backButton()}
      {/snippet}
      {@render searchField()}
      <NavList label={t("settings.navLabel")} fill fid="nav">{@render sectionList()}</NavList>
      {#snippet footer()}
        {@render footerLine()}
      {/snippet}
    </Sidebar>
    {@render page()}
  </Stack>
{/if}
