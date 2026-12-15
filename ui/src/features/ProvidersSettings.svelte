<script lang="ts">
import { untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Badge,
  Button,
  Card,
  Check,
  ChevronDown,
  ChevronRight,
  Chip,
  Download,
  Ellipsis,
  Icon,
  IconButton,
  LogoTile,
  Notice,
  Plus,
  Preformatted,
  Progress,
  RotateCw,
  Segmented,
  Select,
  Spacer,
  Stack,
  Switch,
  Text,
  TriangleAlert,
} from "../lib/ui";
import type { SelectGroup } from "../lib/ui/Select.svelte";
import { loadAccountFallback, setAccountFallback } from "../model/accountFallback";
import { loadHealthSnapshot, loadModels, loadUsageLimits } from "../model/creation";
import { type Notice as HealthNotice, noticeLook, remedyCommand, stateLook } from "../model/health";
import { applyLatest, latestRequests } from "../model/latestRequests";
import type { Reading } from "../model/listing";
import {
  type AccountCard,
  addAccountCommand,
  joinedAccountNames,
  type ProviderCard,
  type ProviderPage,
  percentText,
  providerLayout,
  providerPage,
  providerTitle,
} from "../model/providers";
import type { Registry } from "../model/registry.svelte";
import ObjectSurfaces from "./ObjectSurfaces.svelte";
import { providerLogo } from "./providerLogos";

interface Props {
  registry: Registry;
  daemonOnline: boolean;
}

let { registry, daemonOnline }: Props = $props();

const { language, t } = useLocale();
let page = $state<ProviderPage | null>(null);
let addingTo = $state<string | null>(null);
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
const effortLevels = ["low", "medium", "high", "max"] as const;
type Effort = (typeof effortLevels)[number];
let effort = $state<Effort>("high");
const effortOptions = $derived(effortLevels.map((level) => ({ value: level, label: t(`providers.effort.${level}`) })));
const avatarTints = ["#e5e5e5", "#d4d4d4", "#a3a3a3"] as const;
const avatarInk = "#0a0a0a";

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

function accountInitial(account: AccountCard): string {
  return account.name === "" ? "·" : account.name.charAt(0).toLocaleUpperCase(language);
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
  const names = joinedAccountNames(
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
  return t(stateLook(card.state).key);
}

function chipTone(card: ProviderCard): "neutral" | "ok" | "warn" {
  const tone = stateLook(card.state).tone;
  return tone === "ok" ? "ok" : tone === "warn" || tone === "err" ? "warn" : "neutral";
}

function logoOf(card: ProviderCard): string | undefined {
  return providerLogo(card.name) ?? undefined;
}

function avatarTint(index: number): string {
  return avatarTints[index % avatarTints.length] ?? avatarTints[0];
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
<Stack direction="column" gapCss="0" maxWidthCss="840px" marginCss="0 auto" paddingCss="28px 40px 0">
  <Stack direction="row" align="start" gapCss="16px" marginCss="0 0 4px" fid="header">
    <Stack direction="column" grow gapCss="4px">
      <Text as="h1" fontSize="16px" weight={600} tone="fg">{t("providers.title")}</Text>
      <Stack maxWidthCss="560px">
        <Text as="p" size="md" tone="mu">{t("providers.intro")}</Text>
      </Stack>
    </Stack>
    <Button variant="outline" size="sm" icon={RotateCw} iconSize={13} disabled={!daemonOnline} keepLook onclick={() => void load()}>{t("providers.detect")}</Button>
    <Button variant="primary" size="sm" icon={Plus} iconSize={13} disabled keepLook>{t("providers.addProvider")}</Button>
  </Stack>

  <Stack direction="column" gapCss="0" marginCss="16px 0 0">
    {#if page === null}
      <Text as="p" size="sm" tone="di">{daemonOnline ? t("providers.loading") : t("providers.offline")}</Text>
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
        {#each cards as card, index (card.name)}
          {@const open = isOpen(card, index)}
          {@const addCommand = addAccountCommand(card.name, t)}
          {@const summary = summaryOf(card)}
          <Stack marginCss="0 0 8px">
            <Card bare clip fid={`provider-${card.name}`}>
              <Stack direction="row" align="center" gapCss="12px" paddingCss="12px 14px">
                <LogoTile svg={logoOf(card)} box={30} glyph={16} />
                <Stack direction="column" grow gapCss="1px">
                  <Stack direction="row" align="center" gapCss="8px">
                    <Text size="base" weight={500} tone="fg">{providerTitle(card.name, t)}</Text>
                    <Chip tone={chipTone(card)} size="xs">{chipLabel(card)}</Chip>
                    {#if hasDefaultAccount(card)}
                      <Chip outline size="xs">{t("health.default")}</Chip>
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
                  <Stack direction="row" align="center" gapCss="0" paddingCss="6px 14px" divided backgroundCss="rgba(255, 255, 255, 0.015)">
                    <Stack grow><Text size="xs" tone="di" weight={500}>{t("providers.accountCount", { count: card.accounts.length })}</Text></Stack>
                    <Stack basisCss="110px"><Text size="xs" tone="di" weight={500}>{t("providers.plan")}</Text></Stack>
                    <Stack basisCss="120px"><Text size="xs" tone="di" weight={500}>{t("providers.quotaWeek")}</Text></Stack>
                    <Stack basisCss="24px"><Spacer /></Stack>
                  </Stack>
                  {#each card.accounts as account, accountIndex (account.name)}
                    {@const weekly = weeklyOf(account)}
                    <Stack direction="row" align="center" gapCss="12px" paddingCss="8px 14px" divided>
                      <Badge text={accountInitial(account)} size={22} shape="round" fontSize={10} tint={avatarTint(accountIndex)} ink={avatarInk} />
                      <Stack direction="column" grow gapCss="0">
                        <Stack direction="row" align="center" gapCss="8px">
                          <Text size="md" weight={500} tone="fg">{accountName(account)}</Text>
                          {#if account.isDefault}
                            <Chip outline size="xs">{t("health.default")}</Chip>
                          {/if}
                        </Stack>
                        {#if account.detail !== null}
                          <Text size="caption" tone="di">{noticeText(account.detail)}</Text>
                        {/if}
                        <ObjectSurfaces {registry} object="account" row={account} />
                      </Stack>
                      <Stack basisCss="110px"><Text size="md" tone="mu">{planOf(account)}</Text></Stack>
                      <Stack direction="row" align="center" gapCss="8px" basisCss="120px">
                        {#if weekly !== undefined}
                          <Progress value={weekly.usedPercent} label={t("providers.quotaWeek")} fill="mu" grow />
                          <Stack basisCss="30px" justify="end">
                            <Text size="xs" tone="di" numeric>{percentText(weekly.usedPercent, language)}</Text>
                          </Stack>
                        {:else}
                          <Text size="xs" tone="di">{t("providers.quotaUnread")}</Text>
                        {/if}
                      </Stack>
                      <IconButton glyph={Ellipsis} label={t("providers.account.actions")} size="sm" disabled keepLook />
                    </Stack>
                  {/each}
                </Stack>
                <Stack direction="row" align="center" gapCss="8px" paddingCss="8px 14px" divided>
                  {#if addCommand === null}
                    <Text size="xs" tone="di">{t("providers.account.unsupported")}</Text>
                  {:else}
                    <Button variant="ghostText" size="sm" icon={Plus} iconSize={13} pressed={addingTo === card.name} onclick={() => toggleAdding(card.name)}>{t("providers.addAccount")}</Button>
                  {/if}
                  <Text size="sm" tone="di">{t("providers.sharing")} <Text size="sm" tone="tx" as="span">{t("providers.connections")}</Text></Text>
                  <Spacer />
                  {#if index === 0 && fallback !== null}
                    <Text size="sm" tone="di">{t("providers.fallback.label")}</Text>
                    <Select
                      label={t("providers.fallback.label")}
                      groups={fallbackGroups}
                      width="200px"
                      bind:value={() => fallbackValue, (next) => void changeFallback(next === "next")}
                    />
                  {/if}
                </Stack>
                {#if addCommand !== null && addingTo === card.name}
                  <Stack direction="column" gapCss="8px" paddingCss="8px 14px">
                    <Text size="xs" tone="di">{t("providers.terminal.hint")}</Text>
                    <Preformatted text={addCommand} />
                  </Stack>
                {/if}
              {/if}
              {#if open && card.models.length > 0}
                <Stack direction="row" align="center" gapCss="24px" paddingCss="10px 14px" divided fid={`provider-${card.name}-models`}>
                  <Stack direction="column" grow gapCss="6px">
                    <Text size="base" tone="fg" weight={500}>{t("providers.models")}</Text>
                    <Stack direction="row" wrap gapCss="4px">
                      {#each card.models as model (model.id)}
                        <Chip size="xs" outline height="22px" icon={Check} iconSize={11} title={model.gateway ? t("providers.model.viaGateway", { label: model.label }) : undefined}>{model.label}</Chip>
                      {/each}
                    </Stack>
                  </Stack>
                  <Text size="sm" tone="di">{t("providers.effort")}</Text>
                  <Segmented label={t("providers.effort")} options={effortOptions} value={effort} onselect={(next) => (effort = next)} />
                </Stack>
              {/if}

              {#if card.remedy !== null}
                <Stack direction="row" align="center" gapCss="8px" paddingCss="8px 14px" divided backgroundCss="rgba(251, 191, 36, 0.04)">
                  <Icon glyph={TriangleAlert} size={13} tone="warn" />
                  <Stack grow>
                    <Text size="sm" tone="warn">{isWarning(card) ? t("providers.reconnect") : noticeText(card.remedy)}</Text>
                  </Stack>
                  <Button variant="primary" size="sm" onclick={() => toggleReconnect(card.name)}>{t("providers.reconnect.action")}</Button>
                </Stack>
                {#if reconnecting === card.name && remedyFor(card) !== null}
                  <Stack direction="column" gapCss="8px" paddingCss="8px 14px">
                    <Preformatted text={remedyFor(card) ?? ""} />
                  </Stack>
                {/if}
              {/if}
            </Card>
          </Stack>
        {/each}

        {#if compactCards.length > 0}
          <Stack marginCss="0 0 8px">
            <Card bare clip>
              {#each compactCards as card, index (card.name)}
                <Stack direction="row" align="center" gapCss="12px" paddingCss="9px 14px" divided={index > 0} fid={`provider-${card.name}`}>
                  <LogoTile svg={logoOf(card)} box={26} glyph={14} />
                  <Stack grow><Text size="md" weight={500} tone="fg">{providerTitle(card.name, t)}</Text></Stack>
                  <Chip tone={chipTone(card)} size="xs">{chipLabel(card)}</Chip>
                  {#if card.state === "ok"}
                    <Switch checked label={providerTitle(card.name, t)} disabled />
                  {:else if card.state === "off"}
                    <Button variant="outline" size="sm" icon={Download} iconSize={13} disabled keepLook>{t("providers.install")}</Button>
                  {:else}
                    <Button variant="outline" size="sm" disabled keepLook>{t("providers.configure")}</Button>
                  {/if}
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
  </Stack>
</Stack>
