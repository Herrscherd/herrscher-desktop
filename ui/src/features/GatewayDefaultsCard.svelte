<script lang="ts">
import { joinedNames } from "../i18n";
import { useLocale } from "../i18n/context";
import { Card, Icon, Monitor, Segmented, Select, SettingRow, Stack } from "../lib/ui";
import {
  type AskChoice,
  askChoices,
  type GatewayDefaults,
  type ListedGateway,
  sameSurfaces,
  surfaceSets,
} from "../model/gatewayBoard";
import { gatewayTitle } from "../model/gateways";
import BrandMark from "./BrandMark.svelte";
import SettingsRefusal from "./SettingsRefusal.svelte";

interface Props {
  defaults: GatewayDefaults;
  gateways: readonly ListedGateway[];
  frozen: boolean;
  refusal: string | null;
  onsurfaces: (surfaces: readonly string[]) => void;
  onask: (ask: AskChoice) => void;
}

let { defaults, gateways, frozen, refusal, onsurfaces, onask }: Props = $props();

const { language, t } = useLocale();
const names = $derived(gateways.map((gateway) => gateway.name));
const sets = $derived(surfaceSets(names, defaults.surfaces));
const chosen = $derived(sets.findIndex((set) => defaults.surfaces !== null && sameSurfaces(set, defaults.surfaces)));
const options = $derived([
  ...(chosen === -1 ? [{ value: "", label: t("gateways.defaults.unknown"), disabled: true }] : []),
  ...sets.map((set, index) => ({ value: String(index), label: surfacesLabel(set) })),
]);
const asks = $derived(askChoices.map((value) => ({ value, label: t(`gateways.ask.${value}`) })));

function surfacesLabel(set: readonly string[]): string {
  if (set.length === 0) {
    return t("gateways.defaults.appOnly");
  }
  return set.length > 1 && sameSurfaces(set, names)
    ? t("gateways.defaults.appAndAll")
    : t("gateways.defaults.appAnd", { names: joinedNames(set.map((name) => gatewayTitle(gateways, name, name)), language) });
}

function chooseSurfaces(index: string) {
  const set = sets[Number(index)];
  if (set !== undefined) {
    onsurfaces(set);
  }
}
</script>

{#snippet surfacesControl()}
  {#if defaults.surfaces !== null}
    <Stack direction="row" align="center" gapCss="var(--space-4)">
      {#each defaults.surfaces as name (name)}
        <BrandMark {name} size="mark" />
      {/each}
      <Icon glyph={Monitor} size={13} tone="mu" />
    </Stack>
  {/if}
  <Select
    framed
    width="var(--size-170)"
    label={t("gateways.defaults.surfaces")}
    groups={[{ label: null, options }]}
    disabled={frozen}
    bind:value={() => (chosen === -1 ? "" : String(chosen)), chooseSurfaces}
  />
{/snippet}

{#snippet askControl()}
  <Segmented wrap disabled={frozen} label={t("gateways.defaults.ask")} options={asks} value={defaults.ask ?? undefined} onselect={onask} />
{/snippet}

<Card bare fid="gateway-defaults">
  <SettingRow wrap title={t("gateways.defaults.surfaces")} description={t("gateways.defaults.surfacesHint")} control={surfacesControl} />
  <SettingRow wrap divided title={t("gateways.defaults.ask")} description={t("gateways.defaults.askHint")} control={askControl} />
  <SettingsRefusal {refusal} />
</Card>
