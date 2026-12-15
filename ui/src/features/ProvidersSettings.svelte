<script lang="ts">
import { untrack } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import { Notice, Preformatted } from "../lib/ui";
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
const cards = $derived(page?.ok ? page.cards.filter((card) => providerLayout(card) === "card") : []);
const compactCards = $derived(page?.ok ? page.cards.filter((card) => providerLayout(card) === "compact") : []);
const effortLevels = ["low", "medium", "high", "max"] as const;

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

function chipTone(card: ProviderCard): "ok" | "warn" | "" {
  const tone = stateLook(card.state).tone;
  return tone === "ok" ? "ok" : tone === "warn" || tone === "err" ? "warn" : "";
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

<div class="wrap">
  <div class="hdr" data-fid="header">
    <div class="txt">
      <h1>{t("providers.title")}</h1>
      <p class="intro">{t("providers.intro")}</p>
    </div>
    <button type="button" class="btn out" disabled={!daemonOnline} onclick={() => void load()}>
      <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" /></svg>{t("providers.detect")}
    </button>
    <button type="button" class="btn pri" disabled>
      <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#0a0a0a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14" /><path d="M12 5v14" /></svg>{t("providers.addProvider")}
    </button>
  </div>
  <div class="spacer"></div>

  {#if page === null}
    <p class="di">{daemonOnline ? t("providers.loading") : t("providers.offline")}</p>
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
        <div class="card" data-fid={`provider-${card.name}`}>
          <div class="head">
            <span class="logo" style="width:30px;height:30px">{@html providerLogo(card.name) ?? ""}</span>
            <div class="grow">
              <div class="nm">
                <span class="nmt">{providerTitle(card.name, t)}</span>
                <span class={`chip ${chipTone(card)}`}>{chipLabel(card)}</span>
                {#if hasDefaultAccount(card)}
                  <span class="chip out">{t("health.default")}</span>
                {/if}
                {#if !open && summary !== null}
                  <span class="di xs">{summary}</span>
                {/if}
              </div>
              <div class="sub mono">{#if card.detail !== null}{noticeText(card.detail)}{/if}</div>
            </div>
            {#if !open}
              <button type="button" class="btn out" onclick={() => toggleCard(card)}>{t("providers.configure")}</button>
            {/if}
            <button type="button" class="ib" aria-label={open ? t("providers.collapse") : t("providers.expand")} onclick={() => toggleCard(card)}>
              {#if open}
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
              {:else}
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6" /></svg>
              {/if}
            </button>
          </div>

          {#if open}
            <div data-fid={`provider-${card.name}-accounts`}>
              <div class="thead">
                <span class="lbl grow">{t("providers.accountCount", { count: card.accounts.length })}</span>
                <span class="lbl offer">{t("providers.plan")}</span>
                <span class="lbl quota">{t("providers.quotaWeek")}</span>
                <span class="act"></span>
              </div>
              {#each card.accounts as account, accountIndex (account.name)}
                {@const weekly = weeklyOf(account)}
                <div class="arow">
                  <span class={`av t${accountIndex % 3}`}>{accountInitial(account)}</span>
                  <div class="grow">
                    <div class="nm">
                      <span class="aname">{accountName(account)}</span>
                      {#if account.isDefault}
                        <span class="chip out">{t("health.default")}</span>
                      {/if}
                    </div>
                    {#if account.detail !== null}
                      <div class="adesc">{noticeText(account.detail)}</div>
                    {/if}
                    <ObjectSurfaces {registry} object="account" row={account} />
                  </div>
                  <span class="mu sm offer">{planOf(account)}</span>
                  <span class="quota">
                    {#if weekly !== undefined}
                      <span class="bar"><i style={`width:${weekly.usedPercent}%`}></i></span>
                      <span class="pct">{percentText(weekly.usedPercent, language)}</span>
                    {:else}
                      <span class="di xs">{t("providers.quotaUnread")}</span>
                    {/if}
                  </span>
                  <button type="button" class="ib sm" aria-label={t("providers.account.actions")} disabled>
                    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /><circle cx="5" cy="12" r="1" /></svg>
                  </button>
                </div>
              {/each}
              <div class="afoot">
                {#if addCommand === null}
                  <span class="di xs">{t("providers.account.unsupported")}</span>
                {:else}
                  <button type="button" class="btn gh" aria-pressed={addingTo === card.name} onclick={() => toggleAdding(card.name)}>
                    <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14" /><path d="M12 5v14" /></svg>{t("providers.addAccount")}
                  </button>
                {/if}
                <span class="share">{t("providers.sharing")} <span class="link">{t("providers.connections")}</span></span>
                <span class="grow"></span>
                {#if index === 0 && fallback !== null}
                  <span class="di sm">{t("providers.fallback.label")}</span>
                  <span class="select-wrap">
                    <select aria-label={t("providers.fallback.label")} value={fallbackValue} onchange={(event) => void changeFallback(event.currentTarget.value === "next")}>
                      {#each fallbackOptions as option (option.value)}
                        <option value={option.value}>{option.label}</option>
                      {/each}
                    </select>
                    <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#8f8f8f" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m7 15 5 5 5-5" /><path d="m7 9 5-5 5 5" /></svg>
                  </span>
                {/if}
              </div>
              {#if addCommand !== null && addingTo === card.name}
                <div class="addhint">
                  <p class="di xs">{t("providers.terminal.hint")}</p>
                  <Preformatted text={addCommand} />
                </div>
              {/if}
            </div>
            {#if card.models.length > 0}
              <div class="srow" data-fid={`provider-${card.name}-models`}>
                <div class="grow">
                  <div class="srow-t">{t("providers.models")}</div>
                  <div class="chips">
                    {#each card.models as model (model.id)}
                      <span class="mchip" title={model.gateway ? t("providers.model.viaGateway", { label: model.label }) : undefined}>{model.label}</span>
                    {/each}
                  </div>
                </div>
                <span class="di sm">{t("providers.effort")}</span>
                <span class="seg">
                  {#each effortLevels as level (level)}
                    <span>{t(`providers.effort.${level}`)}</span>
                  {/each}
                </span>
              </div>
            {/if}
          {/if}

          {#if card.remedy !== null}
            <div class="banner">
              <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" /></svg>
              <span class="banner-t">{isWarning(card) ? t("providers.reconnect") : noticeText(card.remedy)}</span>
              <button type="button" class="btn pri" onclick={() => toggleReconnect(card.name)}>{t("providers.reconnect.action")}</button>
            </div>
            {#if reconnecting === card.name && remedyFor(card) !== null}
              <div class="addhint">
                <Preformatted text={remedyFor(card) ?? ""} />
              </div>
            {/if}
          {/if}
        </div>
      {/each}

      {#if compactCards.length > 0}
        <div class="card">
          {#each compactCards as card, index (card.name)}
            <div class="crow" data-fid={`provider-${card.name}`}>
              <span class="logo sm" style="width:26px;height:26px">{@html providerLogo(card.name) ?? ""}</span>
              <span class="cname grow">{providerTitle(card.name, t)}</span>
              <span class={`chip ${chipTone(card)}`}>{chipLabel(card)}</span>
              {#if card.state === "ok"}
                <span class="switch on" aria-hidden="true"></span>
              {:else}
                <button type="button" class="btn out" disabled>{card.state === "off" ? t("providers.install") : t("providers.configure")}</button>
              {/if}
            </div>
          {/each}
        </div>
      {/if}

      {#if page.cards.length === 0}
        <p class="di">{t("providers.none")}</p>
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
</div>

<style>
  .wrap {
    padding: 28px 40px 0;
    max-width: 840px;
    width: 100%;
    margin: 0 auto;
    box-sizing: border-box;
    font-size: 13px;
    line-height: 1.45;
  }
  .hdr {
    display: flex;
    align-items: flex-start;
    gap: 16px;
    margin-bottom: 4px;
  }
  .txt {
    flex: 1 1 auto;
    min-width: 0;
  }
  h1 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: var(--fg);
    letter-spacing: -0.01em;
  }
  .intro {
    margin: 4px 0 0;
    font-size: 12.5px;
    color: var(--mu);
    max-width: 560px;
  }
  .spacer {
    height: 16px;
  }
  .card {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 10px;
    overflow: hidden;
    margin-bottom: 8px;
  }
  .card:last-child {
    margin-bottom: 0;
  }
  .head {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
  }
  .logo {
    border-radius: 7px;
    box-shadow: inset 0 0 0 1px var(--line);
    background: #0c0c0c;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .logo :global(svg) {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
  }
  .logo.sm :global(svg) {
    width: 14px;
    height: 14px;
  }
  .grow {
    flex: 1 1 auto;
    min-width: 0;
  }
  .nm {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .nmt,
  .aname {
    color: var(--fg);
    font-weight: 500;
  }
  .nmt {
    font-size: 13px;
  }
  .sub {
    min-height: 15px;
    margin-top: 1px;
    font-size: 11px;
    color: var(--di);
  }
  .mono {
    font-family: "JetBrains Mono", ui-monospace, monospace;
  }
  .di {
    color: var(--di);
  }
  .mu {
    color: var(--mu);
  }
  .sm {
    font-size: 12px;
  }
  .xs {
    font-size: 11px;
  }
  .chip {
    height: 19px;
    padding: 0 6px;
    border-radius: 5px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 11px;
    font-weight: 500;
    text-transform: lowercase;
    white-space: nowrap;
    flex-shrink: 0;
    background: rgba(255, 255, 255, 0.06);
    color: var(--mu);
  }
  .chip.ok {
    background: rgba(52, 211, 153, 0.1);
    color: #6ee7b7;
  }
  .chip.warn {
    background: rgba(251, 191, 36, 0.1);
    color: #fcd34d;
  }
  .chip.out {
    background: none;
    box-shadow: inset 0 0 0 1px var(--line2);
  }
  .btn {
    height: 24px;
    padding: 0 8px;
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
    flex-shrink: 0;
    color: var(--tx);
  }
  .btn svg {
    flex-shrink: 0;
  }
  .btn.out {
    box-shadow: inset 0 0 0 1px var(--line2);
  }
  .btn.gh {
    color: var(--mu);
    font-weight: 400;
  }
  .btn.out:hover,
  .btn.gh:hover {
    background: var(--hover);
  }
  .btn.pri {
    background: #f5f5f5;
    color: #0a0a0a;
  }
  .btn.pri:hover {
    background: #fff;
  }
  .ib {
    width: 24px;
    height: 24px;
    border-radius: 5px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--di);
    flex-shrink: 0;
  }
  .ib:hover {
    background: var(--hover);
    color: var(--tx);
  }
  .ib.sm {
    width: 24px;
  }
  .thead {
    display: flex;
    align-items: center;
    padding: 6px 14px;
    border-top: 1px solid var(--line);
    background: rgba(255, 255, 255, 0.015);
  }
  .lbl {
    font-size: 11px;
    color: var(--di);
    font-weight: 500;
  }
  .arow {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 14px;
    border-top: 1px solid var(--line);
  }
  .av {
    width: 22px;
    height: 22px;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-size: 9.5px;
    font-weight: 600;
    flex-shrink: 0;
    color: #0a0a0a;
  }
  .av.t0 {
    background: #e5e5e5;
  }
  .av.t1 {
    background: #d4d4d4;
  }
  .av.t2 {
    background: #a3a3a3;
  }
  .adesc {
    font-size: 11.5px;
    color: var(--di);
  }
  .offer {
    width: 110px;
    flex-shrink: 0;
  }
  .quota {
    width: 120px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .act {
    width: 24px;
    flex-shrink: 0;
  }
  .bar {
    height: 4px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.07);
    overflow: hidden;
    display: block;
    flex: 1 1 auto;
  }
  .bar i {
    display: block;
    height: 100%;
    border-radius: 2px;
    background: #a3a3a3;
  }
  .pct {
    width: 30px;
    text-align: right;
    font-size: 11px;
    color: var(--di);
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }
  .afoot {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border-top: 1px solid var(--line);
  }
  .share {
    margin-left: 6px;
    font-size: 12px;
    color: var(--di);
  }
  .link {
    color: var(--tx);
  }
  .select-wrap {
    width: 200px;
    height: 28px;
    padding: 0 9px;
    border-radius: 7px;
    box-shadow: inset 0 0 0 1px var(--input);
    background: rgba(255, 255, 255, 0.02);
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    color: var(--tx);
  }
  select {
    flex: 1 1 auto;
    min-width: 0;
    appearance: none;
    background: none;
    border: 0;
    color: inherit;
    font: inherit;
  }
  .addhint {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 8px 14px;
    border-top: 1px solid var(--line);
  }
  .addhint p {
    margin: 0;
  }
  .srow {
    display: flex;
    align-items: center;
    gap: 24px;
    padding: 10px 14px;
    min-height: 50px;
    border-top: 1px solid var(--line);
  }
  .srow-t {
    font-size: 13px;
    color: var(--fg);
    font-weight: 500;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 6px;
  }
  .mchip {
    height: 22px;
    padding: 0 8px;
    border-radius: 5px;
    display: inline-flex;
    align-items: center;
    font-size: 11px;
    font-weight: 500;
    white-space: nowrap;
    background: rgba(255, 255, 255, 0.08);
    color: #e5e5e5;
  }
  .seg {
    height: 26px;
    padding: 2px;
    border-radius: 7px;
    background: rgba(255, 255, 255, 0.05);
    display: inline-flex;
    gap: 2px;
    flex-shrink: 0;
  }
  .seg span {
    height: 22px;
    padding: 0 8px;
    border-radius: 5px;
    display: inline-flex;
    align-items: center;
    font-size: 12px;
    color: var(--mu);
  }
  .banner {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 14px;
    border-top: 1px solid var(--line);
    background: rgba(251, 191, 36, 0.04);
  }
  .banner-t {
    flex: 1 1 auto;
    font-size: 12px;
    color: #fcd34d;
  }
  .crow {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 9px 14px;
  }
  .crow + .crow {
    border-top: 1px solid var(--line);
  }
  .cname {
    font-size: 12.5px;
    font-weight: 500;
    color: var(--fg);
  }
  .switch {
    width: 28px;
    height: 16px;
    border-radius: 8px;
    background: rgba(255, 255, 255, 0.14);
    position: relative;
    flex-shrink: 0;
    display: inline-block;
    cursor: pointer;
  }
  .switch::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #d4d4d4;
  }
  .switch.on {
    background: var(--pri);
  }
  .switch.on::after {
    left: 14px;
    background: #fff;
  }
  :where(button, [role="switch"], select):focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
</style>
