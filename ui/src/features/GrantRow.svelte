<script lang="ts">
import { useLocale } from "../i18n/context";
import { namedParts } from "../i18n/namedParts";
import { Button, GrantLine, Text, Undo2 } from "../lib/ui";
import { brandRegistry } from "../model/brandRegistry";
import type { GatewayCheck } from "../model/gateways";
import { grantedCommand } from "../model/grantRules.svelte";
import { clockOfDay } from "../model/time";
import type { GrantEntry } from "../model/transcript";
import GatewayMark from "./GatewayMark.svelte";
import { gatewayPlace } from "./gatewayPlace";
import NamedSentence from "./NamedSentence.svelte";

interface Props {
  entry: GrantEntry;
  checks: GatewayCheck[];
  revocable: boolean;
  revoking: boolean;
  blocked?: string | undefined;
  onrevoke: () => void;
}

let { entry, checks, revocable, revoking, blocked = undefined, onrevoke }: Props = $props();
const { language, t } = useLocale();
const brands = brandRegistry();
const allowed = $derived(
  namedParts([grantedCommand(entry.subject)], language, (command) => t("grant.allowed", { command })),
);
const source = $derived.by(() => {
  const { who, origin, at } = entry;
  if (at === null) {
    return [];
  }
  const time = clockOfDay(at, language);
  if (origin === null || origin === "") {
    return [{ text: who === null || who === "" ? time : t("grant.by", { who, time }), named: false }];
  }
  const gateway = gatewayPlace(checks, origin).surface;
  return namedParts([gateway], language, (place) =>
    who === null || who === ""
      ? t("grant.from", { gateway: place, time })
      : t("grant.byFrom", { who, gateway: place, time }),
  );
});
</script>

{#snippet origin()}
  <NamedSentence parts={source}>
    {#snippet named(gateway)}<GatewayMark svg={brands?.brandMark(entry.origin ?? "") ?? null} size={11} /> {gateway}{/snippet}
  </NamedSentence>
{/snippet}

{#snippet revoke()}
  <Button variant="ghost" size="sm" icon={Undo2} iconSize={12} disabled={revoking} {blocked} onclick={onrevoke}>{t("grant.revoke")}</Button>
{/snippet}

<GrantLine source={source.length === 0 ? undefined : origin} actions={revocable ? revoke : undefined}>
  {#each allowed as { text, named }, index (index)}
    {#if named}
      <Text mono fontSize="var(--fs-11-5)" tone="title">{text}</Text>
    {:else}
      {@const words = text.trimEnd()}
      <Text size="md" weight={500} tone="fg">{words}</Text>{text.slice(words.length)}
    {/if}
  {/each}
</GrantLine>
