<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import {
  BubbleGlyph,
  Button,
  Chip,
  Icon,
  Info,
  Monogram,
  PanelSection,
  SidePanel,
  Spacer,
  Stack,
  Text,
} from "../lib/ui";
import { type AgentValues, tagList } from "../model/agentFields";
import { slugAgentName } from "../model/agentName";
import { type AgentProfile, type Gateway, gatewayLabel } from "../model/agentProfile";
import { type AgentStudio, setAvatarLine } from "../model/agentStudio";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";
import { checkReady, stateLook } from "../model/health";
import AgentMonogram from "./AgentMonogram.svelte";
import BotIdentityRow from "./BotIdentityRow.svelte";
import BotPreviewMessage from "./BotPreviewMessage.svelte";
import BrandMark from "./BrandMark.svelte";
import CommandFoot from "./CommandFoot.svelte";

interface Props {
  profile: AgentProfile;
  values: AgentValues;
  gateways: readonly Gateway[];
  checks: readonly GatewayCheck[];
  studio: AgentStudio;
  stacked: boolean;
  onlink: () => void;
  disabled: boolean;
  onchange: (changes: Partial<AgentValues>) => void;
  children?: Snippet | undefined;
}

let { profile, values, gateways, checks, studio, stacked, onlink, disabled, onchange, children }: Props = $props();

const { t } = useLocale();
const avatar = $derived(values.avatar.trim());
const identities = $derived(studio.announced.has("botIdentity") ? profile.botIdentities : []);
const troubles = $derived(
  new Map(
    checks
      .filter((check) => !checkReady(check.state))
      .map((check) => [check.name, t(stateLook(check.state).key)]),
  ),
);
</script>

{#snippet command()}
  <CommandFoot command={setAvatarLine(studio, slugAgentName(profile.name), avatar)} />
{/snippet}

<SidePanel label={t("agents.side.title")} flush {stacked} fid="agent-side" footer={avatar === "" ? undefined : command}>
  {#snippet header()}
    <Text size="md" weight={500} tone="fg">{t("agents.side.title")}</Text>
    <Spacer />
    <Text size="xs" tone="di">{t("agents.side.hint")}</Text>
  {/snippet}
  {@render children?.()}
  <PanelSection title={t("agents.side.inHerrscher")} airy first={children === undefined}>
    <Stack direction="row" align="center" gap={2} highlight paddingCss="var(--space-7) var(--space-8)">
      <AgentMonogram name={values.name} color={values.color} avatar={avatar} frame={values.avatarFrame} />
      <Stack direction="column" grow>
        <Text size="md" tone="fg" lineHeight="1.3" truncate>{values.name}</Text>
        {#if values.description !== ""}
          <Text size="xs" tone="di" lineHeight="1.3" truncate>{values.description}</Text>
        {/if}
      </Stack>
    </Stack>
    <Stack direction="row" align="center" gap={2} height="var(--size-26)" paddingCss="0 var(--space-8)" marginCss="var(--space-8) 0 0">
      <AgentMonogram name={values.name} color={values.color} avatar={avatar} frame={values.avatarFrame} size={16} />
      <Text size="sm" tone="fg">{values.name}</Text>
      {#each tagList(values.tags) as role (role)}
        <Chip tone="agent" size="xs">{role}</Chip>
      {/each}
      <Text size="xs" tone="di">{t("agents.side.sessionHeader")}</Text>
    </Stack>
  </PanelSection>
  {#each gateways as gateway (gateway.kind)}
    {@const trouble = troubles.get(gateway.kind)}
    {#snippet mark()}<BrandMark name={gateway.kind} size="logo" />{/snippet}
    <PanelSection title={t("agents.side.onGateway", { gateway: gatewayTitle(checks, gateway.kind, gatewayLabel(gateway.kind)) })} airy {mark}>
      {#if trouble !== undefined}
        <Text size="xs" tone="di" paddingCss="0 0 var(--space-8)">{trouble}</Text>
      {/if}
      {#if gateway.linked}
        <BotPreviewMessage {values} />
      {:else}
        <Stack direction="row" align="center" gap={2}>
          <Icon glyph={Info} size={13} tone="di" />
          <Stack grow>
            <Text size="sm" tone="di">{t("agents.side.botNone", { name: values.name })}</Text>
          </Stack>
          <Button variant="ghost" size="sm" loose onclick={onlink}>{t("agents.side.link")}</Button>
        </Stack>
      {/if}
    </PanelSection>
  {/each}
  {#if identities.length > 0}
    <PanelSection title={t("agents.side.sendToBots")} airy>
      {#each identities as identity (identity.gateway)}
        <BotIdentityRow
          {identity}
          pushed={values.botPushes[identity.gateway] ?? identity.push}
          {disabled}
          onpush={(on) => onchange({ botPushes: { ...values.botPushes, [identity.gateway]: on } })}
        />
      {/each}
    </PanelSection>
  {/if}
  <PanelSection>
    <Stack direction="row" align="start" gap={2}>
      <Monogram glyph={BubbleGlyph} glyphSize={12} size="bar" tone="avatar" title={t("mcp.available.defaults")} />
      <Text size="caption" tone="di">{t("agents.side.agentless")}</Text>
    </Stack>
  </PanelSection>
</SidePanel>
