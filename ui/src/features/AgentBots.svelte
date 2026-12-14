<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  BrandMark,
  Card,
  type DataColumn,
  DataTable,
  Dot,
  Field,
  isBrandMarkName,
  Separator,
  Stack,
  Tabs,
  Text,
} from "../lib/ui";
import { type AgentProfile, type Gateway, gatewayLabel, gatewaysOf } from "../model/agentProfile";

interface Props {
  profile: AgentProfile;
  trigger: string;
}

let { profile, trigger }: Props = $props();

const { t } = useLocale();
let picked = $state<string | null>(null);
const gateways = $derived(gatewaysOf(profile));
const current = $derived<Gateway | undefined>(gateways.find((gateway) => gateway.kind === picked) ?? gateways[0]);
const tabs = $derived(gateways.map((gateway) => ({ id: gateway.kind, label: gatewayLabel(gateway.kind) })));
const isLinked = (kind: string): boolean => gateways.some((gateway) => gateway.kind === kind && gateway.linked);
const columns = $derived<DataColumn[]>([
  { key: "channel", label: t("agents.bots.column.channel"), width: "50%" },
  { key: "trigger", label: t("agents.bots.column.trigger") },
]);
</script>

{#snippet lead(kind: string)}
  {#if isBrandMarkName(kind)}
    <BrandMark mark={kind} size={14} decorative />
  {/if}
{/snippet}

{#snippet trail(kind: string)}
  {#if isLinked(kind)}
    <Dot tone="ok" />
  {:else}
    <Text size="xs" tone="di" wrap="nowrap">{t("agents.bots.unlinked")}</Text>
  {/if}
{/snippet}

{#if current === undefined}
  <Text tone="di">{t("agents.bots.none")}</Text>
{:else}
  <Stack direction="column" grow>
    <Stack direction="row" align="center" height={46} paddingCss="0 14px">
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
    </Stack>
    <Separator />
    <Stack direction="row" align="start" wrap gapCss="14px" paddingCss="14px 16px" grow>
      <Stack direction="column" gapCss="14px" grow basisCss="260px">
        <Card flush>
          {#snippet header()}
            {t("agents.bots.connection")}
          {/snippet}
          <Field variant="row" termWidth="72px" term={t("agents.bots.field.bot")}>
            <Text tone="tx">
              {current.linked ? t("agents.side.botLinked") : t("agents.side.botNone", { name: profile.name })}
            </Text>
          </Field>
          <Field variant="row" termWidth="72px" term={t("agents.field.reply")}>
            <Text tone="tx">{trigger}</Text>
          </Field>
        </Card>
      </Stack>
      <Stack direction="column" gapCss="14px" grow basisCss="260px">
        <Card>
          {#snippet header()}
            {t("agents.bots.channels")}
          {/snippet}
          {#if current.conversations.length === 0}
            <Text tone="di">{t("agents.bots.noChannel")}</Text>
          {:else}
            <Stack direction="column" marginCss="2px -8px 4px">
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
                    <Text tone="mu" size="sm" truncate>{trigger}</Text>
                  {/if}
                {/snippet}
              </DataTable>
            </Stack>
          {/if}
        </Card>
      </Stack>
    </Stack>
  </Stack>
{/if}
