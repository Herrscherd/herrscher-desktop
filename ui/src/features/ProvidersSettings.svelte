<script lang="ts">
import { untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  Check,
  Chip,
  type DataColumn,
  DataTable,
  Monogram,
  Notice,
  Plus,
  Preformatted,
  Progress,
  RotateCw,
  Select,
  Spacer,
  Stack,
  Text,
} from "../lib/ui";
import { loadAccountFallback, setAccountFallback } from "../model/accountFallback";
import { loadHealthSnapshot, loadModels, loadUsageLimits } from "../model/creation";
import {
  type Notice as HealthNotice,
  noticeLook,
  remedyCommand,
  type StateTone,
  stateLook,
} from "../model/health";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Reading } from "../model/listing";
import {
  type AccountCard,
  addAccountCommand,
  type ProviderCard,
  type ProviderPage,
  percentText,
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
let addingTo = $state<string | null>(null);
let fallback = $state<Reading<boolean> | null>(null);
let fallbackFailure = $state<Failure | null>(null);
const startLoad = latestRequests();
const fallbackOptions = $derived([
  { value: "next", label: t("providers.fallback.next") },
  { value: "planned", label: t("providers.fallback.planned") },
]);
const fallbackValue = $derived(fallback?.ok && fallback.value ? "next" : "planned");

function accountColumns(count: number): DataColumn[] {
  return [
    { key: "account", label: t("providers.accountCount", { count }) },
    { key: "plan", label: t("providers.plan"), width: "110px", hideWhenCompact: true },
    { key: "quota", label: t("providers.quotaWeek"), width: "160px", compactWidth: "120px" },
  ];
}

function chipTone(tone: StateTone): "neutral" | "ok" | "warn" | "err" | "info" | "agent" {
  return tone === "idle" ? "neutral" : tone;
}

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
      const [health, usage, models, accountFallback] = await Promise.all([
        loadHealthSnapshot(language),
        loadUsageLimits(language),
        loadModels(language),
        loadAccountFallback(language),
      ]);
      return { page: providerPage(health, usage, models), fallback: accountFallback };
    },
    (next) => {
      page = next.page;
      fallback = next.fallback;
    },
  );
}

async function changeFallback(next: boolean) {
  fallbackFailure = await setAccountFallback(next, language);
  if (fallbackFailure === null) {
    fallback = { ok: true, value: next };
  }
}

function toggleAdding(name: string) {
  addingTo = addingTo === name ? null : name;
}

function isImplicit(card: ProviderCard): boolean {
  return card.accounts.length === 1 && card.accounts[0]?.name === "";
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
        <Text size="xs" tone="di">{t("health.default")}</Text>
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
      </Stack>
    </Stack>
  {:else if key === "plan"}
    <Text size="sm" tone="mu">
      {account.limits === null || account.limits.plan === "" ? t("providers.planUnknown") : account.limits.plan}
    </Text>
  {:else}
    {@const weekly = account.limits?.limits.find((row) => row.window === "weekly")}
    {#if weekly !== undefined}
      <Stack direction="row" gap={2} align="center">
        <Progress value={weekly.usedPercent / 100} label={t("providers.quotaWeek")} width={56} />
        <Text size="xs" tone="di" numeric>{percentText(weekly.usedPercent, language)}</Text>
      </Stack>
    {:else}
      <Text size="xs" tone="di">{t("providers.quotaUnread")}</Text>
    {/if}
    <ObjectSurfaces {registry} object="account" row={account} />
  </Stack>
{/snippet}

{#snippet providerHead(card: ProviderCard)}
  {@const look = stateLook(card.state)}
  <Stack direction="row" gap={3} align="center">
    <Monogram letter={card.name.charAt(0).toLocaleUpperCase(language)} size="md" tone="tile" />
    <Stack direction="column" gap={0} grow>
      <Stack direction="row" gap={2} align="center">
        <Text weight={500} tone="fg">{card.name}</Text>
        <Chip tone={chipTone(look.tone)}>{t(look.key)}</Chip>
      </Stack>
      {#if card.detail !== null}
        {@const detail = noticeLook(card.detail)}
        {#if t(detail.key, detail.params) !== t(look.key)}
          <Text size="xs" tone="di" mono>{t(detail.key, detail.params)}</Text>
        {/if}
      {/if}
    </Stack>
  </Stack>
{/snippet}

{#snippet modelChip(model: string)}
  <Chip height="22px" padding="0 8px" fill="rgba(255, 255, 255, 0.08)" ink="#e5e5e5" icon={Check} iconSize={11}>{model}</Chip>
{/snippet}

{#snippet fallbackChoice()}
  <Text size="sm" tone="di" width="114px">{t("providers.fallback.label")}</Text>
  <Select
    label={t("providers.fallback.label")}
    groups={[{ label: null, options: fallbackOptions }]}
    framed
    chevron
    leading="body"
    width="200px"
    bind:value={() => fallbackValue, (next) => void changeFallback(next === "next")}
  />
{/snippet}

{#snippet providerCard(card: ProviderCard, first: boolean)}
  <Card>
    <Stack direction="column" gap={0}>
      <Stack direction="column" gap={3}>
        {@render providerHead(card)}
        {#if card.remedy !== null}
          {@render remedy(card.remedy)}
        {/if}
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
      {/if}
      {@const addCommand = addAccountCommand(card.name)}
      <Stack direction="column" gap={2}>
        <Stack direction="row" gap={2} align="center">
          {#if addCommand === null}
            <Text size="xs" tone="di">{t("providers.account.unsupported")}</Text>
          {:else}
            <Button
              size="sm"
              variant="ghostText"
              icon={Plus}
              iconSize={13}
              tight
              loose
              pressed={addingTo === card.name}
              onclick={() => {
                toggleAdding(card.name);
              }}>{t("providers.addAccount")}</Button
            >
          {/if}
          {#if first && fallback !== null}
            <Spacer />
            {@render fallbackChoice()}
          {/if}
        </Stack>
        {#if addCommand !== null && addingTo === card.name}
          <Stack direction="column" gap={2}>
            <Text size="xs" tone="di">{t("providers.terminal.hint")}</Text>
            <Preformatted text={addCommand} />
          </Stack>
        {/if}
      </Stack>
    </Stack>
  </Card>
{/snippet}

{#snippet implicitCard(card: ProviderCard, first: boolean)}
  {@const look = stateLook(card.state)}
  <Card>
    <Stack direction="column" gap={3}>
      <Stack direction="row" gap={3} align="center">
        <Monogram letter={card.name.charAt(0).toLocaleUpperCase(language)} size="sm" tone="tile" />
        <Text weight={500} tone="fg">{card.name}</Text>
        {#if card.detail !== null}
          {@const detail = noticeLook(card.detail)}
          {#if t(detail.key, detail.params) !== t(look.key)}
            <Text size="sm" tone="di">{t(detail.key, detail.params)}</Text>
          {/if}
        {/if}
        <Spacer />
        <Chip tone={chipTone(look.tone)}>{t(look.key)}</Chip>
      </Stack>
      {#if card.remedy !== null}
        {@render remedy(card.remedy)}
      {/if}
      {#if card.models.length > 0}
        <Stack direction="row" gap={1} wrap>
          {#each card.models as model (model)}
            {@render modelChip(model)}
          {/each}
        </Stack>
      {/if}
      {#if first && fallback !== null}
        <Stack direction="row" gap={2} align="center">
          <Spacer />
          {@render fallbackChoice()}
        </Stack>
      {/if}
    </Stack>
  </Card>
{/snippet}

<Stack direction="column" gap={4}>
  <Stack direction="row" gap={4} align="start">
    <Stack direction="column" gap={1} grow>
      <Text as="h2" size="lg" weight={600} tone="fg" leading="body" tracking="tight">{t("providers.title")}</Text>
      <Text size="md" tone="mu">{t("providers.intro")}</Text>
    </Stack>
    <Button size="sm" variant="outline" icon={RotateCw} iconSize={13} tight loose disabled={!daemonOnline} onclick={() => void load()}>
      {t("providers.detect")}
    </Button>
  </Stack>
  {#if page === null}
    <Text tone="di">{daemonOnline ? t("providers.loading") : t("providers.offline")}</Text>
  {:else}
    {#if !daemonOnline}
      <Notice lead={t("providers.stale")} />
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
      <Stack direction="column" gap={2}>
        {#each page.cards as card, index (card.name)}
          {#if isImplicit(card)}
            {@render implicitCard(card, index === 0)}
          {:else}
            {@render providerCard(card, index === 0)}
          {/if}
        {/each}
      </Stack>
      {#if page.cards.length === 0}
        <Text tone="di">{t("providers.none")}</Text>
      {/if}
      {#if fallback !== null}
        {#if !fallback.ok}
          <Notice
            lead={t(`failure.${fallback.failure.code}`)}
            detail={fallback.failure.detail === "" ? t("daemon.noDetail") : fallback.failure.detail}
          />
        {/if}
        {#if fallbackFailure !== null}
          <Notice
            lead={t(`failure.${fallbackFailure.code}`)}
            detail={fallbackFailure.detail === "" ? t("daemon.noDetail") : fallbackFailure.detail}
          />
        {/if}
      {/if}
    {/if}
  {/if}
</Stack>
