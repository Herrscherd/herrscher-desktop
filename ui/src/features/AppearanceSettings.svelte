<script lang="ts">
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  ArrowDown,
  ArrowUp,
  Button,
  Card,
  Frozen,
  IconButton,
  Minus,
  Notice,
  Plus,
  Segmented,
  SettingRow,
  Stack,
  Switch,
  Text,
} from "../lib/ui";
import {
  type Accent,
  accents,
  type Density,
  densities,
  isAccent,
  isDensity,
} from "../model/profile";
import type { Registry } from "../model/registry.svelte";
import { type ThemeChoice, themeChoices } from "../model/theme";
import ProfileSettings from "./ProfileSettings.svelte";
import RailIconPicker from "./RailIconPicker.svelte";
import SettingsPage from "./SettingsPage.svelte";
import SettingsSection from "./SettingsSection.svelte";

interface Props {
  registry: Registry;
}

let { registry }: Props = $props();

const { t, label } = useLocale();
const themeLabels: Record<ThemeChoice, MessageKey> = {
  system: "theme.system",
  light: "theme.light",
  dark: "theme.dark",
};
const themeOptions = themeChoices.map((choice) => ({ value: choice, label: t(themeLabels[choice]) }));
const densityLabels: Record<Density, MessageKey> = {
  comfortable: "appearance.comfortable",
  compact: "appearance.compact",
};
const accentLabels: Record<Accent, MessageKey> = {
  indigo: "appearance.accent.indigo",
  teal: "appearance.accent.teal",
  amber: "appearance.accent.amber",
};
const densityOptions = densities.map((choice) => ({ value: choice, label: t(densityLabels[choice]) }));
const hideableEntries = $derived(registry.rail.filter((entry) => entry.hideable));
const accentOptions = accents.map((choice) => ({ value: choice, label: t(accentLabels[choice]) }));
</script>

<SettingsPage title={t("settings.nav.appearance")} description={t("appearance.description")}>
  {#if registry.profileConflict}
    <Notice lead={t("profile.conflict")} />
  {/if}
  {#if registry.profileStatus === "readonly"}
    <Notice lead={t("appearance.notPersistent")} />
  {:else if registry.profileStatus === "unreadable"}
    <Notice lead={t("appearance.unreadable")} />
    <Button variant="outline" size="sm" onclick={() => void registry.load()}>{t("appearance.retry")}</Button>
  {/if}
  <Frozen frozen={!registry.persistent}>
    <SettingsSection title={t("appearance.display")}>
      <Card bare>
        <SettingRow title={t("theme.label")}>
          {#snippet control()}
            <Segmented
              label={t("theme.label")}
              options={themeOptions}
              value={registry.theme}
              onselect={(choice) => void registry.setTheme(choice)}
            />
          {/snippet}
        </SettingRow>
        <SettingRow title={t("appearance.density")} divided>
          {#snippet control()}
            <Segmented
              label={t("appearance.density")}
              options={densityOptions}
              value={registry.profile.appearance.density}
              onselect={(choice) => {
                if (isDensity(choice)) {
                  void registry.setDensity(choice);
                }
              }}
            />
          {/snippet}
        </SettingRow>
        <SettingRow title={t("appearance.accent")} divided>
          {#snippet control()}
            <Segmented
              label={t("appearance.accent")}
              options={accentOptions}
              value={registry.profile.appearance.accent}
              onselect={(choice) => {
                if (isAccent(choice)) {
                  void registry.setAccent(choice);
                }
              }}
            />
          {/snippet}
        </SettingRow>
        <SettingRow title={t("appearance.zoom")} description={t("appearance.zoomDescription")} divided>
          {#snippet control()}
            <Stack direction="row" gap={2} align="center">
              <IconButton glyph={Minus} label={t("appearance.zoomOut")} onclick={() => void registry.changeZoom("out")} />
              <Text size="sm" tone="fg" weight={500}>{t("appearance.zoomLevel", { level: registry.zoom })}</Text>
              <IconButton glyph={Plus} label={t("appearance.zoomIn")} onclick={() => void registry.changeZoom("in")} />
              <Button variant="secondary" size="sm" onclick={() => void registry.changeZoom("reset")}>{t("appearance.zoomReset")}</Button>
            </Stack>
          {/snippet}
        </SettingRow>
      </Card>
    </SettingsSection>
    <SettingsSection title={t("appearance.railTitle")} description={t("appearance.railDescription")}>
      <Card bare>
        {#each hideableEntries as entry, index (entry.id)}
          <SettingRow title={label(entry.text)} divided={index > 0}>
            {#snippet control()}
              <RailIconPicker {registry} id={entry.id} label={t("icons.of", { name: label(entry.text) })} />
              <IconButton glyph={ArrowUp} label={t("arrange.up")} disabled={!registry.canMoveRail(entry.id, -1)} onclick={() => void registry.moveRail(entry.id, -1)} />
              <IconButton glyph={ArrowDown} label={t("arrange.down")} disabled={!registry.canMoveRail(entry.id, 1)} onclick={() => void registry.moveRail(entry.id, 1)} />
              <Switch
                checked={!entry.hidden}
                label={label(entry.text)}
                onchange={(shown) => void registry.setHidden(entry.id, !shown)}
              />
            {/snippet}
          </SettingRow>
        {/each}
      </Card>
    </SettingsSection>
  </Frozen>
  <ProfileSettings {registry} />
</SettingsPage>
