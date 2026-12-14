<script lang="ts">
import { untrack } from "svelte";
import { useLocale } from "../i18n/context";
import { Button, Card, Dot, Notice, Preformatted, Spacer, Stack, Text } from "../lib/ui";
import { loadHealthSnapshot, loadModels, loadUsageLimits } from "../model/creation";
import { type Notice as HealthNotice, noticeLook, remedyCommand, stateLook } from "../model/health";
import { applyLatest, latestRequests } from "../model/latestRequests";
import {
  type AccountCard,
  addAccountCommand,
  limitsView,
  type ProviderCard,
  type ProviderPage,
  providerPage,
} from "../model/providers";
import type { Registry } from "../model/registry.svelte";
import { clockOfDay } from "../model/time";
import ObjectSurfaces from "./ObjectSurfaces.svelte";

interface Props {
  registry: Registry;
  daemonOnline: boolean;
}

let { registry, daemonOnline }: Props = $props();

const { language, t } = useLocale();
let page = $state<ProviderPage | null>(null);
let lastRead = $state<number | null>(null);
let addingTo = $state<string | null>(null);
const startLoad = latestRequests();

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void load();
    });
  }
});

async function load() {
  await applyLatest(
    startLoad,
    async () => {
      const [health, usage, models] = await Promise.all([
        loadHealthSnapshot(language),
        loadUsageLimits(language),
        loadModels(language),
      ]);
      return providerPage(health, usage, models);
    },
    (next) => {
      page = next;
      if (next.ok) {
        lastRead = Date.now();
      }
    },
  );
}

function toggleAdding(name: string) {
  addingTo = addingTo === name ? null : name;
}
</script>

{#snippet remedy(notice: HealthNotice)}
  {@const look = noticeLook(notice)}
  {@const command = remedyCommand(notice)}
  <Text size="sm" tone="mu">{t(look.key, look.params)}</Text>
  {#if command !== null}
    <Preformatted text={command} />
  {/if}
{/snippet}

{#snippet accountRow(account: AccountCard)}
  {@const look = stateLook(account.state)}
  <Stack direction="column" gap={1}>
    <Stack direction="row" gap={2} align="center">
      <Dot tone={look.tone} />
      <Text size="sm" tone="fg" weight={500} mono>
        {account.name === "" ? t("providers.account.implicit") : account.name}
      </Text>
      {#if account.isDefault}
        <Text size="xs" tone="di">{t("firstRun.default")}</Text>
      {/if}
      <Spacer />
      <Text size="sm" tone="mu">{t(look.key)}</Text>
    </Stack>
    {#if account.detail !== null}
      {@const detail = noticeLook(account.detail)}
      {#if t(detail.key, detail.params) !== t(look.key)}
        <Text size="sm" tone="mu">{t(detail.key, detail.params)}</Text>
      {/if}
    {/if}
    {#if account.remedy !== null}
      {@render remedy(account.remedy)}
    {/if}
    {@const view = limitsView(account.limits, language)}
    {#if view.kind === "unread"}
      <Text size="xs" tone="di">{t(view.key)}</Text>
    {:else if view.kind === "none"}
      <Text size="xs" tone="di">{t("providers.limits.none")}</Text>
    {:else}
      {#each view.lines as line}
        <Text size="xs" tone="di" numeric>
          {t("providers.limit.line", {
            window: line.scope === "" ? t(line.window) : `${t(line.window)} (${line.scope})`,
            percent: line.percent,
          })}
        </Text>
        {#if line.resets !== null}
          <Text size="xs" tone="di" numeric>{t("providers.limit.resets", { time: line.resets })}</Text>
        {/if}
      {/each}
    {/if}
    <ObjectSurfaces {registry} object="account" row={account} />
  </Stack>
{/snippet}

{#snippet providerCard(card: ProviderCard)}
  {@const look = stateLook(card.state)}
  <Card>
    <Stack direction="column" gap={3}>
      <Stack direction="row" gap={2} align="center">
        <Dot tone={look.tone} />
        <Text weight={500} mono>{card.name}</Text>
        <Spacer />
        <Text size="sm" tone="mu">{t(look.key)}</Text>
      </Stack>
      {#if card.detail !== null}
        {@const detail = noticeLook(card.detail)}
        {#if t(detail.key, detail.params) !== t(look.key)}
          <Text size="sm" tone="mu">{t(detail.key, detail.params)}</Text>
        {/if}
      {/if}
      {#if card.remedy !== null}
        {@render remedy(card.remedy)}
      {/if}
      {#if card.models.length > 0}
        <Text size="xs" tone="di">{t("providers.models")}</Text>
        <Text size="sm" tone="mu">{card.models.join(", ")}</Text>
      {/if}
      <Text size="xs" tone="di">{t("providers.accounts")}</Text>
      <Stack direction="column" gap={3}>
        {#each card.accounts as account (account.name)}
          {@render accountRow(account)}
        {/each}
      </Stack>
      {@const addCommand = addAccountCommand(card.name, t)}
      {#if addCommand === null}
        <Text size="xs" tone="di">{t("providers.account.unsupported")}</Text>
      {:else}
        <Stack direction="row" gap={2} align="center">
          <Button
            size="sm"
            pressed={addingTo === card.name}
            onclick={() => {
              toggleAdding(card.name);
            }}>{t("providers.addAccount")}</Button
          >
        </Stack>
        {#if addingTo === card.name}
          <Stack direction="column" gap={2}>
            <Text size="xs" tone="di">{t("providers.terminal.hint")}</Text>
            <Preformatted text={addCommand} />
          </Stack>
        {/if}
      {/if}
    </Stack>
  </Card>
{/snippet}

<Stack direction="column" gap={4}>
  <Stack direction="column" gap={1}>
    <Text as="h2" size="md" weight={600}>{t("providers.title")}</Text>
    <Text size="sm" tone="di">{t("providers.intro")}</Text>
  </Stack>
  {#if page === null}
    <Text tone="di">{daemonOnline ? t("providers.loading") : t("providers.offline")}</Text>
  {:else}
    {#if !daemonOnline}
      <Notice lead={t("providers.stale")} />
    {/if}
    {#if lastRead !== null}
      <Text size="xs" tone="di" numeric>{t("providers.lastRead", { time: clockOfDay(lastRead, language) })}</Text>
    {/if}
    {#if !page.ok}
      <Notice
        lead={t(`failure.${page.failure.code}`)}
        detail={page.failure.detail === "" ? t("daemon.noDetail") : page.failure.detail}
      />
    {:else}
      {#if page.limitsFailure !== null}
        <Notice
          lead={t("providers.limits.failed")}
          detail={page.limitsFailure.detail === "" ? t("daemon.noDetail") : page.limitsFailure.detail}
        />
      {/if}
      {#each page.cards as card (card.name)}
        {@render providerCard(card)}
      {/each}
      {#if page.cards.length === 0}
        <Text tone="di">{t("providers.none")}</Text>
      {/if}
    {/if}
  {/if}
</Stack>
