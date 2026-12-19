<script lang="ts">
import { untrack } from "svelte";
import type { Failure } from "../daemon";
import { joinedNames } from "../i18n";
import { useLocale } from "../i18n/context";
import {
  Badge,
  Button,
  Card,
  Check,
  ChevronDown,
  ChevronRight,
  Chip,
  Icon,
  IconButton,
  MetaBelow,
  Notice,
  Preformatted,
  Progress,
  RotateCw,
  Select,
  Spacer,
  Stack,
  Text,
  TriangleAlert,
} from "../lib/ui";
import type { SelectGroup } from "../lib/ui/Select.svelte";
import { loadAccountFallback, setAccountFallback } from "../model/accountFallback";
import { loadModels, loadUsageLimits } from "../model/creation";
import { failureDetail, failureLead } from "../model/failure";
import { type Notice as HealthNotice, identityLabel, noticeLook, remedyCommand, stateLook } from "../model/health";
import type { HealthSource } from "../model/health.svelte";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Reading } from "../model/listing";
import {
  type AccountCard,
  type ProviderCard,
  type ProviderPage,
  percentText,
  providerLayout,
  providerPage,
  providerStateKey,
  quotaRatio,
} from "../model/providers";
import type { Registry } from "../model/registry.svelte";
import BrandMark from "./BrandMark.svelte";
import ObjectSurfaces from "./ObjectSurfaces.svelte";

interface Props {
  health: HealthSource;
  registry: Registry;
  daemonOnline: boolean;
}

let { registry, daemonOnline, health }: Props = $props();

const { language, t } = useLocale();
let page = $state<ProviderPage | null>(null);
let reconnecting = $state<string | null>(null);
let toggled = $state<string[]>([]);
let fallback = $state<Reading<boolean> | null>(null);
let fallbackFailure = $state<Failure | null>(null);
const startLoad = latestRequests();
const fallbackOptions = $derived([
  { value: "next", label: t("providers.fallback.next") },
  { value: "planned", label: t("providers.fallback.planned") },
]);
const fallbackValue = $derived(fallback?.ok && fallback.value ? "next" : "planned");
const fallbackGroups = $derived<SelectGroup[]>([{ label: null, options: fallbackOptions }]);
const cards = $derived(page?.ok ? page.cards.filter((card) => providerLayout(card) === "card") : []);
const compactCards = $derived(page?.ok ? page.cards.filter((card) => providerLayout(card) === "compact") : []);
const accountTints = ["var(--account-tint-1)", "var(--account-tint-2)", "var(--account-tint-3)"] as const;
const actionSlotPx = 24;
const toggleSlotPx = 28;
const addProviderSlotPx = 141;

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
      const [healthRead, usage, models, accountFallback] = await Promise.all([
        health.readSnapshot(language),
        loadUsageLimits(language),
        loadModels(language),
        loadAccountFallback(language),
      ]);
      return { page: providerPage(healthRead, usage, models), fallback: accountFallback };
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

function toggleReconnect(name: string) {
  reconnecting = reconnecting === name ? null : name;
}

function openByDefault(index: number): boolean {
  return index === 0;
}

function isOpen(card: ProviderCard, index: number): boolean {
  return toggled.includes(card.name) !== openByDefault(index);
}

function toggleCard(card: ProviderCard) {
  toggled = toggled.includes(card.name) ? toggled.filter((name) => name !== card.name) : [...toggled, card.name];
}

function accountName(account: AccountCard): string {
  return account.name === "" ? t("providers.account.implicit") : account.name;
}

function planOf(account: AccountCard): string {
  return account.limits === null || account.limits.plan === "" ? t("providers.planUnknown") : account.limits.plan;
}

function weeklyOf(account: AccountCard) {
  return account.limits?.limits.find((row) => row.window === "weekly");
}

function summaryOf(card: ProviderCard): string | null {
  const named = card.accounts.filter((account) => account.name !== "");
  if (named.length === 0) {
    return null;
  }
  const names = joinedNames(
    named.map((account) => account.name),
    language,
  );
  return named.length === 1 ? t("providers.summary.one", { names }) : t("providers.summary.many", { count: named.length, names });
}

function noticeText(notice: HealthNotice): string {
  const look = noticeLook(notice);
  return t(look.key, look.params);
}

function chipLabel(card: ProviderCard): string {
  return t(providerStateKey(card.state));
}

function chipTone(card: ProviderCard): "neutral" | "ok" | "warn" {
  const tone = stateLook(card.state).tone;
  return tone === "ok" ? "ok" : tone === "warn" || tone === "err" ? "warn" : "neutral";
}

function avatarTint(index: number): (typeof accountTints)[number] {
  return accountTints[index % accountTints.length] ?? accountTints[0];
}

function isWarning(card: ProviderCard): boolean {
  return card.state === "degraded" || card.state === "down";
}

function hasDefaultAccount(card: ProviderCard): boolean {
  return card.accounts.some((account) => account.isDefault);
}

function remedyFor(card: ProviderCard): string | null {
  return card.remedy === null ? null : remedyCommand(card.remedy);
}
</script>

<Stack direction="column" gapCss="0" maxWidthCss="var(--size-840)" marginCss="0 auto" paddingCss="var(--space-28) var(--space-40) 0">
  <Stack direction="row" align="start" gapCss="var(--space-16)" marginCss="0 0 var(--space-4)" fid="header">
    <Stack direction="column" grow gapCss="var(--space-4)">
      <Text as="h1" fontSize="var(--fs-16)" weight={600} tone="fg">{t("providers.title")}</Text>
      <Text as="p" size="md" tone="mu" maxWidthCss="var(--size-492-890625)" fid="provider-intro">{t("providers.intro")}</Text>
    </Stack>
    <Button variant="outline" size="sm" icon={RotateCw} iconSize={13} disabled={!daemonOnline} onclick={() => void load()}>{t("providers.detect")}</Button>
    <Spacer width={addProviderSlotPx} />
  </Stack>

  <Stack direction="column" gapCss="0" marginCss="var(--space-16) 0 0">
    {#if page === null}
      <Text as="p" size="sm" tone="di">{daemonOnline ? t("providers.loading") : t("providers.offline")}</Text>
    {:else}
      {#if !daemonOnline}
        <Notice lead={t("providers.stale")} />
      {/if}
      {#if !page.ok}
        <Notice
          lead={failureLead(page.failure, t)}
          detail={failureDetail(page.failure, t)}
        />
      {:else}
        {#if page.limitsFailure !== null}
          <Notice
            lead={t("providers.limits.failed")}
            detail={failureDetail(page.limitsFailure, t)}
          />
        {/if}
        {#each cards as card, index (card.name)}
          {@const open = isOpen(card, index)}
          {@const summary = summaryOf(card)}
          <Stack marginCss="0 0 var(--space-8)">
            <Card bare clip fid={`provider-${card.name}`}>
              <Stack direction="row" align="center" gapCss="var(--space-12)" paddingCss="var(--space-12) var(--space-14)">
                <BrandMark name={card.name} size="card" reserve />
                <Stack direction="column" grow gapCss="var(--space-1)">
                  <Stack direction="row" align="center" gapCss="var(--space-8)" wrap>
                    <Text size="base" weight={500} tone="fg" wrap="anywhere">{identityLabel(card, t)}</Text>
                    <Chip tone={chipTone(card)}>{chipLabel(card)}</Chip>
                    {#if hasDefaultAccount(card)}
                      <Chip outline>{t("health.default")}</Chip>
                    {/if}
                    {#if !open && summary !== null}
                      <Text size="xs" tone="di">{summary}</Text>
                    {/if}
                  </Stack>
                  <Text size="xs" mono tone="di">{card.detail !== null ? noticeText(card.detail) : ""}</Text>
                </Stack>
                {#if !open}
                  <Button variant="outline" size="sm" onclick={() => toggleCard(card)}>{t("providers.configure")}</Button>
                {/if}
                <IconButton
                  glyph={open ? ChevronDown : ChevronRight}
                  glyphSize={14}
                  size="sm"
                  label={open ? t("providers.collapse") : t("providers.expand")}
                  expanded={open}
                  onclick={() => toggleCard(card)}
                />
              </Stack>

              {#if open}
                <Stack direction="column" gapCss="normal" fid={`provider-${card.name}-accounts`}>
                  <Stack wash="foot">
                    <MetaBelow gapCss="0" paddingCss="var(--space-6) var(--space-14)" metaIndentCss="calc(var(--size-22) + var(--space-12))" divided>
                      {#snippet lead()}
                        <Stack grow basisCss="0"><Text size="xs" tone="di" weight={500}>{t("providers.accountCount", { count: card.accounts.length })}</Text></Stack>
                      {/snippet}
                      {#snippet meta()}
                        <Stack basisCss="var(--size-110)"><Text size="xs" tone="di" weight={500} fid="provider-col-offre">{t("providers.plan")}</Text></Stack>
                        <Stack basisCss="var(--space-120)"><Text size="xs" tone="di" weight={500} fid="provider-col-quota">{t("providers.quotaWeek")}</Text></Stack>
                      {/snippet}
                      {#snippet trail()}
                        <Spacer width={actionSlotPx} />
                      {/snippet}
                    </MetaBelow>
                  </Stack>
                  {#each card.accounts as account, accountIndex (account.name)}
                    {@const weekly = weeklyOf(account)}
                    {#snippet accountBadge(letter: string)}
                      <Badge text={letter} size={22} shape="round" fontSize="var(--fs-10)" fill={avatarTint(accountIndex)} ink="var(--account-ink)" />
                    {/snippet}
                    <MetaBelow gapCss="var(--space-12)" paddingCss="var(--space-8) var(--space-14)" metaIndentCss="calc(var(--size-22) + var(--space-12))" divided>
                      {#snippet lead()}
                        <BrandMark name={account.name} size="row" reserve mark={accountBadge} />
                        <Stack direction="column" grow basisCss="0" gapCss="0">
                          <Stack direction="row" align="center" gapCss="var(--space-8)">
                            <Text size="md" weight={500} tone="fg" wrap="anywhere">{accountName(account)}</Text>
                            {#if account.isDefault}
                              <Chip outline>{t("health.default")}</Chip>
                            {/if}
                            {#if account.limits !== null && account.limits.projectCount > 0}
                              <Chip>{account.limits.projectCount === 1 ? t("providers.projects.one", { count: 1 }) : t("providers.projects.many", { count: account.limits.projectCount })}</Chip>
                            {/if}
                          </Stack>
                          {#if account.detail !== null}
                            <Text size="caption" tone="di">{noticeText(account.detail)}</Text>
                          {/if}
                          <ObjectSurfaces {registry} object="account" row={account} />
                        </Stack>
                      {/snippet}
                      {#snippet meta()}
                        <Stack basisCss="var(--size-110)"><Text size="md" tone="mu">{planOf(account)}</Text></Stack>
                        <Stack direction="row" align="center" gapCss="var(--space-8)" basisCss="var(--space-120)">
                          {#if weekly !== undefined}
                            <Progress value={quotaRatio(weekly.usedPercent)} label={t("providers.quotaWeek")} fill="mu" grow fluid />
                            <Stack basisCss="var(--space-30)" justify="end">
                              <Text size="xs" tone="di" numeric>{percentText(weekly.usedPercent, language)}</Text>
                            </Stack>
                          {:else}
                            <Text size="xs" tone="di">{t("providers.quotaUnread")}</Text>
                          {/if}
                        </Stack>
                      {/snippet}
                      {#snippet trail()}
                        <Spacer width={actionSlotPx} />
                      {/snippet}
                    </MetaBelow>
                  {/each}
                </Stack>
                {#if index === 0 && fallback !== null}
                  <Stack direction="row" align="center" gapCss="var(--space-8)" paddingCss="var(--space-8) var(--space-14)" minHeight="var(--size-51-8)" divided>
                    <Spacer />
                    <Text size="sm" tone="di" width="114.375px" fid="provider-fallback-label">{t("providers.fallback.label")}</Text>
                    <Select
                      label={t("providers.fallback.label")}
                      groups={fallbackGroups}
                      framed
                      tooltip
                      fid="provider-fallback-select"
                      width="190px"
                      bind:value={() => fallbackValue, (next) => void changeFallback(next === "next")}
                    />
                  </Stack>
                {/if}
              {/if}
              {#if open && card.models.length > 0}
                <Stack direction="row" align="center" gapCss="var(--space-24)" paddingCss="var(--space-10) var(--space-14)" divided fid={`provider-${card.name}-models`}>
                  <Stack direction="column" grow gapCss="var(--space-6)">
                    <Text size="base" tone="fg" weight={500}>{t("providers.models")}</Text>
                    <Stack direction="row" wrap gapCss="var(--space-4)">
                      {#each card.models as model (model.id)}
                        <Chip outline height="var(--size-22)" icon={Check} iconSize={11} title={model.gateway ? t("providers.model.viaGateway", { label: model.label }) : undefined}>{model.label}</Chip>
                      {/each}
                    </Stack>
                  </Stack>
                </Stack>
              {/if}

              {#if card.remedy !== null}
                <Stack direction="row" align="center" gapCss="var(--space-8)" paddingCss="var(--space-8) var(--space-14)" divided wash="warn-faint">
                  <Icon glyph={TriangleAlert} size={13} tone="warn" />
                  <Stack grow>
                    <Text size="sm" tone="warn">{isWarning(card) ? t("providers.reconnect") : noticeText(card.remedy)}</Text>
                  </Stack>
                  <Button variant="primary" size="sm" onclick={() => toggleReconnect(card.name)}>{t("providers.reconnect.action")}</Button>
                </Stack>
                {#if reconnecting === card.name && remedyFor(card) !== null}
                  <Stack direction="column" gapCss="var(--space-8)" paddingCss="var(--space-8) var(--space-14)">
                    <Preformatted text={remedyFor(card) ?? ""} />
                  </Stack>
                {/if}
              {/if}
            </Card>
          </Stack>
        {/each}

        {#if compactCards.length > 0}
          <Stack marginCss="0 0 var(--space-8)">
            <Card bare clip>
              {#each compactCards as card, index (card.name)}
                <Stack direction="row" align="center" gapCss="var(--space-12)" paddingCss="var(--space-9) var(--space-14)" divided={index > 0} fid={`provider-${card.name}`}>
                  <BrandMark name={card.name} size="md" reserve />
                  <Stack grow><Text size="md" weight={500} tone="fg">{identityLabel(card, t)}</Text></Stack>
                  <Chip tone={chipTone(card)}>{chipLabel(card)}</Chip>
                  <Spacer width={toggleSlotPx} />
                </Stack>
              {/each}
            </Card>
          </Stack>
        {/if}

        {#if page.cards.length === 0}
          <Text as="p" size="sm" tone="di">{t("providers.none")}</Text>
        {/if}
        {#if fallback !== null && !fallback.ok}
          <Notice
            lead={failureLead(fallback.failure, t)}
            detail={failureDetail(fallback.failure, t)}
          />
        {/if}
        {#if fallbackFailure !== null}
          <Notice
            lead={failureLead(fallbackFailure, t)}
            detail={failureDetail(fallbackFailure, t)}
          />
        {/if}
      {/if}
    {/if}
  </Stack>
</Stack>
