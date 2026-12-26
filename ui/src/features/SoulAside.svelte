<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import { namedParts } from "../i18n/namedParts";
import {
  Card,
  Chip,
  Field,
  FileText,
  Icon,
  type IconGlyph,
  PanelSection,
  Plug,
  Server,
  ShieldCheck,
  SidePanel,
  SquareTerminal,
  Stack,
  Text,
} from "../lib/ui";
import { type AgentValues, engineVendorOf } from "../model/agentFields";
import { slugAgentName } from "../model/agentName";
import { type AgentProfile, type DeliveredFile, type Gateway, gatewayLabel } from "../model/agentProfile";
import { type AgentStudio, setSoulLine } from "../model/agentStudio";
import { daemonResource } from "../model/daemonResource.svelte";
import { formatDollars, parseCapInput } from "../model/format";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";
import type { HealthSource } from "../model/health.svelte";
import { modelOptions } from "../model/modelOptions.svelte";
import { modelLabelOf } from "../model/models";
import { shortVendorNames, vendorHealthGroup, vendorNames } from "../model/vendors";
import BotPresenceRow from "./BotPresenceRow.svelte";
import BrandMark from "./BrandMark.svelte";
import CommandFoot from "./CommandFoot.svelte";
import NamedSentence from "./NamedSentence.svelte";

interface Props {
  profile: AgentProfile;
  values: AgentValues;
  gateways: readonly Gateway[];
  checks: readonly GatewayCheck[];
  studio: AgentStudio;
  health: HealthSource;
  online: boolean;
  stacked: boolean;
  onlink: () => void;
  onchange: (changes: Partial<AgentValues>) => void;
}

let { profile, values, gateways, checks, studio, health, online, stacked, onlink, onchange }: Props = $props();

const { language, t } = useLocale();
const vendorName = vendorNames();
const shortVendorName = shortVendorNames();
const models = modelOptions(language, () => online);
const providers = daemonResource(() => health.readKinds(language, vendorHealthGroup), { online: () => online });

const vendor = $derived(engineVendorOf(profile, "model"));
const fallbackVendor = $derived(engineVendorOf(profile, "fallbackModel"));
const maker = $derived(providers.value?.find((provider) => provider.name === vendor)?.maker);
const model = $derived(modelLabelOf(models.items, vendor, values.model.trim()));
const fallback = $derived(modelLabelOf(models.items, fallbackVendor, values.fallbackModel.trim()));
const provider = $derived(
  [model, maker ?? (vendor === "" ? "" : vendorName(vendor))].filter((part) => part !== "").join(", "),
);
const budget = $derived(parseCapInput(values.sessionCost));
const identities = $derived(new Map(profile.botIdentities.map((identity) => [identity.gateway, identity])));

function glyphOf(file: DeliveredFile): IconGlyph {
  if (file.servers !== null) {
    return Plug;
  }
  return file.permission === "" ? FileText : ShieldCheck;
}
</script>

{#snippet command()}
  <CommandFoot glyph={SquareTerminal} command={setSoulLine(studio, slugAgentName(profile.name))} />
{/snippet}

{#snippet engineRow(term: string, value: string, mark: Snippet)}
  <Field {term} variant="compact" tall>
    <Stack direction="row" align="center" gap={2}>
      {@render mark()}
      <Text size="sm" tone="mu" truncate>{value}</Text>
    </Stack>
  </Field>
{/snippet}

{#snippet providerMark()}<BrandMark name={vendor} size="logo" />{/snippet}
{#snippet fallbackMark()}<BrandMark name={fallbackVendor} size="logo" />{/snippet}
{#snippet hostMark()}<Icon glyph={Server} size={12} tone="mu" />{/snippet}
{#snippet noMark()}{/snippet}

<SidePanel label={t("agents.soul.sideLabel")} flush {stacked} fid="agent-side" footer={command}>
  {#if profile.delivered.length > 0}
    <PanelSection title={t("agents.delivered.title")} first spaced>
      <Card paddingCss="var(--space-6) var(--space-12)" gapCss="0">
        {#each profile.delivered as file (file.path)}
          <Stack direction="row" align="center" gap={2} height="var(--size-30)">
            <Icon glyph={glyphOf(file)} size={13} tone="mu" />
            <Stack grow>
              <Text mono size="caption" tone="fg" truncate>{file.path}</Text>
            </Stack>
            {#if file.source !== ""}
              <Text size="xs" tone="di">{file.source}</Text>
            {/if}
            {#each file.includes as included (included)}
              <Chip size="xs">{included}</Chip>
            {/each}
            {#if file.readers.length > 0}
              <Chip size="xs">{file.readers.map(shortVendorName).join(", ")}</Chip>
            {/if}
            {#if file.servers !== null}
              <Text size="xs" tone="di">{t(file.servers === 1 ? "agents.delivered.servers.one" : "agents.delivered.servers.many", { count: file.servers })}</Text>
            {/if}
            {#if file.permission !== ""}
              <Text size="xs" tone="di">{file.permission}</Text>
            {/if}
          </Stack>
        {/each}
      </Card>
      <Text as="p" size="caption" tone="di" lineHeight="1.5" paddingCss="var(--space-8) 0 0">{t("agents.delivered.note")}</Text>
    </PanelSection>
  {/if}
  <PanelSection title={t("agents.engine.title")} spaced first={profile.delivered.length === 0}>
    {@render engineRow(t("agents.engine.provider"), provider === "" ? t("agents.create.backendDefault") : provider, providerMark)}
    {@render engineRow(
      t("agents.engine.fallback"),
      fallback === ""
        ? t("agents.notSet")
        : vendor === ""
          ? fallback
          : t("agents.engine.fallbackHint", { fallback, model: shortVendorName(vendor) }),
      fallbackMark,
    )}
    {@render engineRow(t("agents.field.host"), values.host.trim() === "" ? t("agents.create.hostDefault") : values.host.trim(), hostMark)}
    {@render engineRow(
      t("agents.engine.budget"),
      budget === null || budget === 0 ? t("agents.notSet") : t("agents.engine.budgetHint", { amount: formatDollars(budget) }),
      noMark,
    )}
  </PanelSection>
  {#if gateways.length > 0}
    <PanelSection title={t("agents.presence.title")} spaced>
      {#each gateways as gateway (gateway.kind)}
        <BotPresenceRow
          name={profile.name}
          {gateway}
          label={gatewayTitle(checks, gateway.kind, gatewayLabel(gateway.kind))}
          identity={identities.get(gateway.kind) ?? null}
          reply={values.reply}
          savedReply={profile.reply}
          {onlink}
          onreply={(reply) => onchange({ reply })}
        />
      {/each}
    </PanelSection>
  {/if}
  {#if profile.reviews.length > 0}
    <PanelSection title={t("agents.duo.title")} spaced>
      <Text as="p" size="sm" tone="mu" lineHeight="1.5">
        <NamedSentence parts={namedParts(profile.reviews, language, (names) => t("agents.duo.reviews", { names }), (_, name) => t("agents.duo.reviewed", { name }))}>
          {#snippet named(name)}<Text size="sm" tone="fg" lineHeight="inherit">{name}</Text>{/snippet}
        </NamedSentence>
      </Text>
    </PanelSection>
  {/if}
</SidePanel>
