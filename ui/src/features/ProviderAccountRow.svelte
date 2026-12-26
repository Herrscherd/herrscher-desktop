<script lang="ts">
import { useLocale } from "../i18n/context";
import { ActionMenu, Chip, MetaBelow, Monogram, Progress, Spacer, Stack, Text } from "../lib/ui";
import type { MenuAction } from "../lib/ui/ActionMenu.svelte";
import { type AccountCard, accountFillAt, accountInitialOf, accountTitleOf, percentText, quotaRatio } from "../model/providers";
import { accountDetail, monthCostText, planText } from "../model/providerView";
import type { Registry } from "../model/registry.svelte";
import ObjectSurfaces from "./ObjectSurfaces.svelte";

interface Props {
  account: AccountCard;
  index: number;
  now: number;
  actions: MenuAction[];
  registry: Registry;
}

let { account, index, now, actions, registry }: Props = $props();

const { language, t } = useLocale();
const avatarPx = 22;
const identity = $derived(account.limits ?? { account: account.name });
const weekly = $derived(account.limits?.limits.find((row) => row.window === "weekly"));
const projectCount = $derived(account.limits?.projectCount ?? 0);
const monthCost = $derived(monthCostText(account, t));
const detail = $derived(accountDetail(account, now, language, t));
const initial = $derived(accountInitialOf(identity));
</script>

<MetaBelow gapCss="var(--space-12)" paddingCss="var(--space-8) var(--space-14)" metaIndentCss="calc(var(--size-22) + var(--space-12))" divided>
  {#snippet lead()}
    {#if initial === ""}
      <Spacer width={avatarPx} />
    {:else}
      <Monogram letter={initial} size="row" tone="account" fill={accountFillAt(index)} />
    {/if}
    <Stack direction="column" grow basisCss="0" gapCss="0">
      <Stack direction="row" align="center" gapCss="var(--space-8)">
        <Text size="md" weight={500} tone="fg" wrap="anywhere">{account.name === "" ? t("providers.account.implicit") : accountTitleOf(identity)}</Text>
        {#if account.isDefault}
          <Chip outline>{t("health.default")}</Chip>
        {/if}
        {#if projectCount > 0}
          <Chip>{projectCount === 1 ? t("providers.projects.one", { count: 1 }) : t("providers.projects.many", { count: projectCount })}</Chip>
        {/if}
      </Stack>
      {#if detail !== ""}
        <Text size="caption" tone="di">{detail}</Text>
      {/if}
      <ObjectSurfaces {registry} object="account" row={account} />
    </Stack>
  {/snippet}
  {#snippet meta()}
    <Stack basisCss="var(--size-110)"><Text size="sm" tone="mu">{planText(account.limits, t)}</Text></Stack>
    <Stack direction="row" align="center" gapCss="var(--space-8)" basisCss="var(--space-120)">
      {#if monthCost !== null}
        <Text size="sm" tone="mu" numeric>{monthCost}</Text>
      {:else if weekly !== undefined}
        <Progress value={quotaRatio(weekly.usedPercent)} label={t("providers.quotaWeek")} fill="mu" grow fluid />
        <Stack direction="row" basisCss="var(--space-30)" minWidthCss="min-content" justify="end">
          <Text size="xs" tone="di" numeric>{percentText(weekly.usedPercent, language)}</Text>
        </Stack>
      {:else}
        <Text size="xs" tone="di">{t("providers.quotaUnread")}</Text>
      {/if}
    </Stack>
  {/snippet}
  {#snippet trail()}
    <ActionMenu label={t("providers.account.actions")} {actions} size="sm" glyphSize={14} fixed />
  {/snippet}
</MetaBelow>
