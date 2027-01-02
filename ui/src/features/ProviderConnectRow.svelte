<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Check, Chip, ChoiceTiles, CircleDashed, Journal, type JournalLine, KeyRound, LogoTile, Progress, Stack, Switch, Text, User } from "../lib/ui";
import { type ConnectionRow, connectionDetail, subscriptionText } from "../model/connectionRows";
import { identityLabel } from "../model/health";
import type { ProviderInstall } from "../model/providerInstalls";
import { percentText } from "../model/providers";
import { type ProviderSetup, providerChip, setupLabel } from "../model/providerView";
import BrandMark from "./BrandMark.svelte";
import ProviderSetupButton from "./ProviderSetupButton.svelte";

type Access = "subscription" | "key";

interface Props {
  row: ConnectionRow;
  divided: boolean;
  expanded: boolean;
  opensBrowser: boolean;
  frozen: boolean;
  refusal: string | null;
  onsetup: (setup: ProviderSetup) => void;
  ontoggle: (enabled: boolean) => void;
}

let { row, divided, expanded, opensBrowser, frozen, refusal, onsetup, ontoggle }: Props = $props();

const { language, t } = useLocale();
let access = $state<Access>("subscription");
const card = $derived(row.card);
const name = $derived(identityLabel(card));
const action = $derived(row.action);
const choice = $derived(expanded && action?.kind === "choice" ? action : null);
const inlineSetup = $derived(action?.kind === "setup" ? action.setup : action?.kind === "choice" && !expanded ? action.login : null);
const chip = $derived(row.stage === "detected" ? providerChip(card) : null);
const shownInstall = $derived(
  row.stage === "installing" || (row.stage === "missing" && row.install?.state === "failed") ? row.install : null,
);
const tiles = $derived([
  {
    value: "subscription",
    title: card.maker === undefined ? t("firstRun.access.subscription.plain") : t("firstRun.access.subscription", { maker: card.maker }),
    description: subscriptionText(card, language, t),
    glyph: User,
  },
  { value: "key", title: t("firstRun.access.key"), description: t("firstRun.access.key.hint"), glyph: KeyRound },
]);

function journalOf(install: ProviderInstall): JournalLine[] {
  const command: JournalLine[] = install.command === "" ? [] : [{ text: `$ ${install.command}`, tone: "command" }];
  return [...command, ...install.lines.map((line): JournalLine => ({ text: line.text, tone: line.ok ? "ok" : "plain" }))];
}
</script>

<Stack {divided}>
  <Stack direction="row" align="center" gapCss="var(--space-12)" paddingCss="var(--space-10) var(--space-14)" narrowWrap fid={`connect-${card.name}`}>
    <LogoTile size={30}><BrandMark name={card.name} size="sm" /></LogoTile>
    <Stack grow basisCss="0" minWidthCss="var(--space-120)">
      <Text weight={500} tone="fg">{name}</Text>
      <Text mono size="xs" tone="di" wrap="anywhere">{connectionDetail(row, language, t)}</Text>
    </Stack>
    <Stack direction="row" align="center" gapCss="var(--space-12)" marginCss="0 0 0 auto">
      {#if row.stage === "installing"}
        <Chip tone="info" icon={CircleDashed} iconSize={11} iconStrokeWidth={2} spin>{t("firstRun.installing")}</Chip>
      {:else if chip !== null}
        <Chip tone={chip.tone} icon={chip.tone === "ok" ? Check : undefined} iconSize={11} iconStrokeWidth={2.5}>{t(chip.key)}</Chip>
      {/if}
      {#if inlineSetup !== null}
        <ProviderSetupButton {card} disabled={frozen} onopen={() => onsetup(inlineSetup)} />
      {:else if action?.kind === "toggle"}
        <Switch label={t("providers.toggle", { provider: name })} disabled={frozen} bind:checked={() => action.enabled, ontoggle} />
      {/if}
    </Stack>
  </Stack>
  {#if choice !== null}
    {@const setup = access === "key" ? choice.key : choice.login}
    <Stack paddingCss="0 var(--space-14) var(--space-12) var(--size-58)" gapCss="var(--space-10)">
      <ChoiceTiles
        label={t("firstRun.access.label", { provider: name })}
        {tiles}
        value={access}
        disabled={frozen}
        onpick={(value) => { access = value as Access; }}
      />
      <Stack direction="row" align="center" gapCss="var(--space-8)" wrap>
        <Button variant="primary" size="sm" icon={access === "key" ? KeyRound : undefined} iconSize={13} disabled={frozen} onclick={() => onsetup(setup)}>
          {#if access === "subscription"}
            <BrandMark name={card.name} size="logo" />
          {/if}
          {setupLabel(card, setup, t)}
        </Button>
        {#if access === "subscription" && opensBrowser}
          <Text size="xs" tone="di">
            {card.loginSite === undefined ? t("firstRun.access.opens.browser") : t("firstRun.access.opens", { site: card.loginSite })}
          </Text>
        {/if}
      </Stack>
    </Stack>
  {/if}
  {#if shownInstall !== null}
    {@const lines = journalOf(shownInstall)}
    <Stack paddingCss="0 var(--space-14) var(--space-12) var(--size-58)" gapCss="var(--space-6)">
      {#if shownInstall.state === "running"}
        <Stack direction="row" align="center" gapCss="var(--space-8)">
          <Progress value={shownInstall.percent === null ? null : shownInstall.percent / 100} label={t("firstRun.install.progress", { provider: name })} fill="info" grow />
          {#if shownInstall.percent !== null}
            <Text size="xs" tone="di" numeric>{percentText(shownInstall.percent, language)}</Text>
          {/if}
        </Stack>
      {:else}
        <Text size="xs" tone="err" role="alert">{t(lines.length > 0 ? "firstRun.install.failed" : "firstRun.install.failed.silent")}</Text>
      {/if}
      {#if lines.length > 0}
        <Journal label={t("firstRun.install.journal", { provider: name })} {lines} />
      {/if}
    </Stack>
  {/if}
  {#if refusal !== null}
    <Stack paddingCss="0 var(--space-14) var(--space-12) var(--size-58)">
      <Text as="p" role="alert" size="xs" tone="err" wrap="anywhere">{refusal}</Text>
    </Stack>
  {/if}
</Stack>
