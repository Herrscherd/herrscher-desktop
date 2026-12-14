<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  BrandMark,
  Button,
  Card,
  type DataColumn,
  DataTable,
  Dot,
  isBrandMarkName,
  Plus,
  Separator,
  Stack,
  Tabs,
  Text,
} from "../lib/ui";
import { type Gateway, gatewayLabel } from "../model/agentProfile";
import GatewayAdd from "./GatewayAdd.svelte";

interface Props {
  reply: string;
  gateways: Gateway[];
  onadded: (name: string) => void;
}

let { reply, gateways, onadded }: Props = $props();

const { t } = useLocale();
let picked = $state<string | null>(null);
let adding = $state(false);
const current = $derived<Gateway | undefined>(gateways.find((gateway) => gateway.kind === picked) ?? gateways[0]);
const tabs = $derived(gateways.map((gateway) => ({ id: gateway.kind, label: gatewayLabel(gateway.kind) })));
const isLinked = (kind: string): boolean => gateways.some((gateway) => gateway.kind === kind && gateway.linked);
const columns = $derived<DataColumn[]>([
  { key: "channel", label: t("agents.bots.column.channel"), width: "50%" },
  { key: "reply", label: t("agents.bots.column.reply") },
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

{#if adding}
  <GatewayAdd
    onclose={(added) => {
      adding = false;
      if (added !== null) {
        onadded(added);
      }
    }}
  />
{/if}

<Stack direction="column" grow>
  <Stack direction="row" align="center" justify={current === undefined ? "end" : "between"} height={46} paddingCss="0 14px">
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
    <Button variant="ghost" size="sm" icon={Plus} onclick={() => { adding = true; }}>{t("agents.bots.add")}</Button>
  </Stack>
  <Separator />
  {#if current === undefined}
    <Stack direction="column" paddingCss="14px 16px">
      <Text tone="di">{t("agents.bots.none")}</Text>
    </Stack>
  {:else}
    <Stack direction="column" paddingCss="14px 16px" grow>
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
