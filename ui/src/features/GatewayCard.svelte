<script lang="ts">
import { useLocale } from "../i18n/context";
import { ActionMenu, Card, Chip, Lock, LogoTile, type MenuAction, Stack, Switch, Text } from "../lib/ui";
import { gatewayEnabled, gatewayIdentity, type ListedGateway, type PlaceFlow } from "../model/gatewayBoard";
import { identityLabel, noticeLook, stateChipTone, stateLook } from "../model/health";
import type { ProjectMark } from "../model/projects";
import BrandMark from "./BrandMark.svelte";
import GatewayChats from "./GatewayChats.svelte";
import GatewayFact from "./GatewayFact.svelte";
import GatewayPlaceTable from "./GatewayPlaceTable.svelte";
import SettingsRefusal from "./SettingsRefusal.svelte";

interface Props {
  gateway: ListedGateway;
  projects: readonly ProjectMark[];
  actions: MenuAction[];
  frozen: boolean;
  refusal: string | null;
  onenabled: (enabled: boolean) => void;
  onflow: (project: string, flow: PlaceFlow, on: boolean) => void;
  onallow: (chat: string) => Promise<boolean>;
}

let { gateway, projects, actions, frozen, refusal, onenabled, onflow, onallow }: Props = $props();

const maskedTail = "••••••••";
const flowNames = ["messages", "approvals", "turns", "ci"] as const;
const { t } = useLocale();
const title = $derived(identityLabel(gateway));
const facts = $derived(gateway.facts);
const identity = $derived(gatewayIdentity(gateway));
const tone = $derived(stateChipTone(stateLook(gateway.state).tone));
const detail = $derived.by(() => {
  if (gateway.state === "ok" || gateway.detail === null) {
    return null;
  }
  const look = noticeLook(gateway.detail);
  return t(look.key, look.params);
});
const receives = $derived(
  facts?.receives?.map((flow) => {
    const known = flowNames.find((name) => name === flow);
    return known === undefined ? flow : t(`gateways.receives.${known}`);
  }) ?? null,
);
const tokenStore = $derived(facts?.token?.store === "keyring" ? t("gateways.token.keyring") : (facts?.token?.store ?? ""));
</script>

<Card bare clip label={title} fid={`gateway-${gateway.name}`}>
  <Stack direction="row" align="center" gapCss="var(--space-12)" paddingCss="var(--space-12) var(--space-14)">
    <LogoTile size={30}><BrandMark name={gateway.name} size="sm" /></LogoTile>
    <Stack direction="column" grow basisCss="0" minWidthCss="0">
      <Stack direction="row" align="center" gapCss="0 var(--space-8)" wrap>
        <Text weight={500} tone="fg">{title}</Text>
        <Chip {tone}>{t(`gateways.state.${gateway.state}`)}</Chip>
        {#if identity !== ""}
          <Text size="xs" tone="di" wrap="anywhere">{identity}</Text>
        {/if}
      </Stack>
      {#if detail !== null}
        <Text size="xs" tone={tone === "neutral" ? "di" : tone} wrap="anywhere">{detail}</Text>
      {/if}
    </Stack>
    <Switch label={title} disabled={frozen} bind:checked={() => gatewayEnabled(gateway), onenabled} />
    <ActionMenu label={t("gateways.more")} {actions} size="sm" glyphSize={14} fixed />
  </Stack>
  {#if facts !== null}
    {#if facts.places !== null}
      <GatewayPlaceTable {title} places={facts.places} {projects} {frozen} {onflow} />
    {/if}
    {#if facts.chats !== null}
      <GatewayChats chats={facts.chats} {frozen} {onallow} />
    {/if}
    {#if receives !== null}
      <GatewayFact label={t("gateways.receives")}>
        <Text size="md" tone="mu">{receives.join(", ") || t("gateways.receives.nothing")}</Text>
      </GatewayFact>
    {/if}
    {#if facts.token !== null}
      <GatewayFact label={t("gateways.token")}>
        {#if facts.token.hint === ""}
          <Text size="md" tone="mu">{t("gateways.token.missing")}</Text>
        {:else}
          <Text mono fontSize="var(--fs-11-5)" tone="mu">{facts.token.hint}{maskedTail}</Text>
        {/if}
        {#if tokenStore !== ""}
          <Chip icon={Lock} iconSize={10}>{tokenStore}</Chip>
        {/if}
      </GatewayFact>
    {/if}
  {/if}
  <SettingsRefusal {refusal} />
</Card>
