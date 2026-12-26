<script lang="ts">
import type { Snippet } from "svelte";
import { joinedNames } from "../i18n";
import { useLocale } from "../i18n/context";
import { Button, Card, ChevronDown, ChevronRight, Chip, Icon, IconButton, LogoTile, MetaBelow, Plus, Spacer, Stack, Text, TriangleAlert } from "../lib/ui";
import type { MenuAction } from "../lib/ui/ActionMenu.svelte";
import { identityLabel } from "../model/health";
import { type AccountCard, accountTitleOf, type ProviderCard } from "../model/providers";
import { cliLine, providerChip, providerSetup, setupReason } from "../model/providerView";
import { settingsRoute } from "../model/registry";
import type { Registry } from "../model/registry.svelte";
import BrandMark from "./BrandMark.svelte";
import ProviderAccountRow from "./ProviderAccountRow.svelte";
import ProviderModels from "./ProviderModels.svelte";
import ProviderSetupButton from "./ProviderSetupButton.svelte";
import type { ProviderDialogState } from "./providerDialog";

interface Props {
  card: ProviderCard;
  isDefault: boolean;
  open: boolean;
  now: number;
  daemonOnline: boolean;
  registry: Registry;
  ontoggle: () => void;
  onopen: (dialog: ProviderDialogState) => void;
  onmakedefault: (account: AccountCard) => void;
  fallback: Snippet;
}

let { card, isDefault, open, now, daemonOnline, registry, ontoggle, onopen, onmakedefault, fallback }: Props = $props();

const { language, t } = useLocale();
const actionSlotPx = 24;
const chip = $derived(providerChip(card));
const setup = $derived(providerSetup(card));
const summary = $derived(summaryOf(card.accounts));
const needsCare = $derived(card.state === "degraded" || card.state === "down" || setup !== null);
const release = $derived(card.cli === undefined ? "" : cliLine(card.cli, t));

function shortTitleOf({ name, limits }: AccountCard): string {
  return limits === null ? name : limits.plan || accountTitleOf(limits);
}

function summaryOf(accounts: readonly AccountCard[]): string | null {
  const named = accounts.filter((account) => account.name !== "").map(shortTitleOf);
  if (named.length === 0) {
    return null;
  }
  const names = joinedNames(named, language);
  return named.length === 1 ? t("providers.summary.one", { names }) : t("providers.summary.many", { count: named.length, names });
}

function openConnections() {
  registry.open(settingsRoute("connections"));
}

function actionsOf(account: AccountCard): MenuAction[] {
  const named = account.name !== "";
  const actions: MenuAction[] = [];
  if (named && !account.isDefault) {
    actions.push({ label: t("providers.account.makeDefault"), disabled: !daemonOnline, onselect: () => onmakedefault(account) });
  }
  const accountSetup = account.state === "ok" ? null : providerSetup({ ...card, state: account.state, detail: account.detail, remedy: account.remedy });
  if (accountSetup !== null) {
    actions.push({ label: t("providers.reconnect.action"), onselect: () => onopen({ kind: "setup", card, setup: accountSetup }) });
  }
  actions.push({ label: t("providers.account.connections"), onselect: openConnections });
  if (named) {
    actions.push({ label: t("providers.account.remove"), onselect: () => onopen({ kind: "remove", card, account }) });
  }
  return actions;
}
</script>

<Stack marginCss="0 0 var(--space-8)">
  <Card bare clip fid={`provider-${card.name}`}>
    <Stack direction="row" align="center" gapCss="var(--space-12)" paddingCss="var(--space-12) var(--space-14)">
      <LogoTile size={30}><BrandMark name={card.name} size="sm" /></LogoTile>
      <Stack direction="column" grow gapCss="var(--space-1)">
        <Stack direction="row" align="center" gapCss="var(--space-8)" wrap>
          <Text size="base" weight={500} tone="fg" wrap="anywhere">{identityLabel(card)}</Text>
          {#if chip !== null}
            <Chip tone={chip.tone}>{t(chip.key)}</Chip>
          {/if}
          {#if isDefault}
            <Chip outline>{t("health.default")}</Chip>
          {/if}
          {#if !open && summary !== null}
            <Text size="xs" tone="di">{summary}</Text>
          {/if}
        </Stack>
        {#if release !== ""}
          <Text size="xs" mono tone="di" wrap="anywhere">{release}</Text>
        {/if}
      </Stack>
      {#if !open}
        <Button variant="outline" size="sm" label={`${t("providers.configure")}, ${identityLabel(card)}`} onclick={ontoggle}>{t("providers.configure")}</Button>
      {/if}
      <IconButton
        glyph={open ? ChevronDown : ChevronRight}
        glyphSize={14}
        size="sm"
        label={open ? t("providers.collapse") : t("providers.expand")}
        expanded={open}
        expandedFill={false}
        onclick={ontoggle}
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
        {#each card.accounts as account, index (account.name)}
          <ProviderAccountRow {account} {index} {now} {registry} actions={actionsOf(account)} />
        {/each}
      </Stack>
      <Stack direction="row" align="center" gapCss="var(--space-8)" paddingCss="var(--space-8) var(--space-14)" narrowWrap divided>
        <Button variant="ghostText" size="sm" icon={Plus} iconSize={13} onclick={() => onopen({ kind: "account", card })}>{t("providers.account.add")}</Button>
        <Stack marginCss="0 0 0 var(--space-6)">
          <Text size="sm" tone="di">{t("providers.connections.lead")} <Button variant="plain" size="sm" onclick={openConnections}>{t("providers.connections.link")}</Button></Text>
        </Stack>
        <Spacer />
        {#if card.accounts.length > 1}
          {@render fallback()}
        {/if}
      </Stack>
      {#if card.models.length > 0}
        <ProviderModels {card} {daemonOnline} />
      {/if}
    {/if}

    {#if needsCare}
      <Stack direction="row" align="center" gapCss="var(--space-8)" paddingCss="var(--space-8) var(--space-14)" divided wash="warn-faint">
        <Icon glyph={TriangleAlert} size={13} tone="warn" />
        <Stack grow><Text size="sm" tone="warn-soft">{setupReason(card, t)}</Text></Stack>
        <ProviderSetupButton {card} urgent {onopen} />
      </Stack>
    {/if}
  </Card>
</Stack>
