<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Card,
  type DataColumn,
  DataTable,
  Dot,
  Field,
  Select,
  Separator,
  Stack,
  Tabs,
  Text,
} from "../lib/ui";
import { refusalMessage, saveAgentEdits } from "../model/agentFields";
import {
  type AgentProfile,
  type Gateway,
  gatewayLabel,
  replyLabel,
  replyRules,
} from "../model/agentProfile";
import { type GatewayCheck, gatewayTitle } from "../model/gateways";
import BrandMark from "./BrandMark.svelte";

interface Props {
  profile: AgentProfile;
  gateways: Gateway[];
  checks: GatewayCheck[];
  onsaved: () => void;
}

let { profile, gateways, checks, onsaved }: Props = $props();

const { language, t } = useLocale();
let saving = $state(false);
let refusal = $state<string | null>(null);
const reply = $derived(replyLabel(profile.reply, t));
const replies = $derived([
  { label: null, options: replyRules.map((rule) => ({ value: rule, label: replyLabel(rule, t) })) },
]);
let picked = $state<string | null>(null);
const current = $derived<Gateway | undefined>(gateways.find((gateway) => gateway.kind === picked) ?? gateways[0]);
const tabs = $derived(
  gateways.map((gateway) => ({
    id: gateway.kind,
    label: gatewayTitle(checks, gateway.kind, gatewayLabel(gateway.kind)),
  })),
);
const isLinked = (kind: string): boolean => gateways.some((gateway) => gateway.kind === kind && gateway.linked);
const columns = $derived<DataColumn[]>([
  { key: "channel", label: t("agents.bots.column.channel"), width: "50%" },
  { key: "reply", label: t("agents.bots.column.reply") },
]);

async function saveReply(rule: string) {
  saving = true;
  const outcome = await saveAgentEdits(profile.name, [{ kind: "reply", rule }], language);
  saving = false;
  refusal = outcome.ok ? null : refusalMessage(outcome, t);
  if (outcome.ok) {
    onsaved();
  }
}
</script>

{#snippet lead(kind: string)}
  <BrandMark name={kind} size="xs" />
{/snippet}

{#snippet trail(kind: string)}
  {#if isLinked(kind)}
    <Dot tone="ok" />
  {:else}
    <Text size="xs" tone="di" wrap="nowrap">{t("agents.bots.unlinked")}</Text>
  {/if}
{/snippet}

<Stack direction="column" grow>
  <Stack direction="row" align="center" height="var(--size-46)" paddingCss="0 var(--space-14)">
    {#if current !== undefined}
      <Tabs
        id="agent-bots"
        label={t("agents.bots.tabsLabel")}
        variant="pill"
        {tabs}
        active={current.kind}
        onselect={(next) => {
          picked = next;
        }}
        {lead}
        {trail}
      />
    {/if}
  </Stack>
  <Separator />
  {#if current === undefined}
    <Stack direction="column" paddingCss="var(--space-14) var(--space-16)">
      <Text tone="di">{t("agents.bots.none")}</Text>
    </Stack>
  {:else}
    <Stack direction="column" paddingCss="var(--space-14) var(--space-16)" grow>
      <Card>
        {#snippet header()}
          {t("agents.bots.channels")}
        {/snippet}
        <Field variant="row" tall term={t("agents.field.reply")}>
          <Select framed width="200px" bind:value={() => profile.reply, (rule) => void saveReply(rule)} label={t("agents.field.reply")} groups={replies} disabled={saving} />
          {#if refusal !== null}
            <Text size="xs" tone="err">{refusal}</Text>
          {/if}
        </Field>
        {#if current.conversations.length === 0}
          <Text tone="di">{t("agents.bots.noChannel")}</Text>
        {:else}
          <Stack direction="column" marginCss="var(--space-2) calc(var(--space-8) * -1) var(--space-4)">
            <DataTable
              label={t("agents.bots.channels")}
              columns={columns}
              rows={current.conversations}
              rowKey={(conversation) => conversation}
            >
              {#snippet cell(conversation: string, key: string)}
                {#if key === "channel"}
                  <Text tone="fg" size="sm" truncate>{conversation}</Text>
                {:else}
                  <Text tone="mu" size="sm" truncate>{reply}</Text>
                {/if}
              {/snippet}
            </DataTable>
          </Stack>
        {/if}
      </Card>
    </Stack>
  {/if}
</Stack>
