<script lang="ts">
import { onMount } from "svelte";
import { type Failure, runCommand } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  Circle,
  CircleCheck,
  CircleDashed,
  EmptyState,
  Icon,
  ListItem,
  LoaderCircle,
  Notice,
  Pane,
  RotateCw,
  SearchField,
  Sidebar,
  Spacer,
  Stack,
  Text,
} from "../lib/ui";
import {
  checksForStep,
  daemonCheck,
  type FirstRunStep,
  firstRunSteps,
  neighbourStep,
  readyCount,
  searchChecks,
} from "../model/firstRun";
import { type HealthSnapshot, parseHealth } from "../model/health";
import FirstRunCheck from "./FirstRunCheck.svelte";

interface Props {
  onclose: () => void;
  onnewsession: () => void;
}

let { onclose, onnewsession }: Props = $props();

const { language, t } = useLocale();

type Load =
  | { kind: "loading" }
  | { kind: "ready"; snapshot: HealthSnapshot }
  | { kind: "failed"; failure: Failure };

const unreadable: Failure = { code: "reply_unreadable", detail: "health" };

let load = $state<Load>({ kind: "loading" });
let step = $state<FirstRunStep>("daemon");
let query = $state("");
const snapshot = $derived(load.kind === "ready" ? load.snapshot : null);
const stepNumber = $derived(firstRunSteps.indexOf(step) + 1);
const isLastStep = $derived(step === firstRunSteps[firstRunSteps.length - 1]);
const stepChecks = $derived(snapshot === null ? [] : checksForStep(snapshot, step));
const shownChecks = $derived(searchChecks(stepChecks, query));
const daemon = $derived(snapshot === null ? null : daemonCheck(snapshot));

async function refresh() {
  const outcome = await runCommand(["health", "--json"], language);
  if (!outcome.ok) {
    load = { kind: "failed", failure: outcome.failure };
    return;
  }
  if (outcome.reply.kind === "refused") {
    load = { kind: "failed", failure: { code: "service_refused", detail: outcome.reply.reason } };
    return;
  }
  const parsed = parseHealth(outcome.reply.text);
  load = parsed === null ? { kind: "failed", failure: unreadable } : { kind: "ready", snapshot: parsed };
}

function advance() {
  if (isLastStep) {
    onclose();
    return;
  }
  step = neighbourStep(step, 1);
  query = "";
}

function back() {
  step = neighbourStep(step, -1);
  query = "";
}

onMount(() => {
  void refresh();
});
</script>

<Sidebar label={t("firstRun.label")}>
  {#snippet header()}
    <Stack gap={1} padding={1}>
      <Text as="h2" size="lg" weight={600}>{t("firstRun.brand")}</Text>
      {#if snapshot !== null}
        <Text size="sm" tone="di">{t("firstRun.daemonVersion", { version: snapshot.daemon.version })}</Text>
      {/if}
      <Text size="xs" tone="di">{t("firstRun.kicker")}</Text>
    </Stack>
  {/snippet}
  <Stack gap={1} padding={2}>
    {#each firstRunSteps as item, index (item)}
      <ListItem active={item === step} onclick={() => { step = item; query = ""; }}>
        <Stack direction="row" gap={2} align="center">
          {#if index + 1 < stepNumber}
            <Icon glyph={CircleCheck} size={14} tone="ok" />
          {:else if item === step}
            <Icon glyph={Circle} size={14} tone="pri" />
          {:else}
            <Icon glyph={CircleDashed} size={14} tone="di" />
          {/if}
          <Text size="md">{t(`firstRun.steps.${item}`)}</Text>
        </Stack>
      </ListItem>
    {/each}
  </Stack>
  {#snippet footer()}
    <Stack gap={2} padding={4}>
      <Text weight={500}>{t("firstRun.privacy.title")}</Text>
      <Text size="sm" tone="mu">{t("firstRun.privacy.body")}</Text>
    </Stack>
  {/snippet}
</Sidebar>

<Pane label={t("firstRun.label")}>
  {#snippet header()}
    <Text size="sm" tone="di">{t("firstRun.stepOf", { step: stepNumber, total: firstRunSteps.length })}</Text>
    <Spacer />
    <Button
      variant="ghost"
      size="sm"
      icon={RotateCw}
      disabled={load.kind === "loading"}
      onclick={() => void refresh()}>{t("firstRun.refresh")}</Button>
  {/snippet}
  <Stack gap={4} padding={6} grow>
    <Text as="h1" size="lg" weight={600}>{t(`firstRun.titles.${step}`)}</Text>
    <Text tone="mu">{t(`firstRun.leads.${step}`)}</Text>

    {#if load.kind === "loading"}
      <EmptyState glyph={LoaderCircle} spin title={t("daemon.checking")} />
    {:else if load.kind === "failed"}
      <Notice lead={t(`failure.${load.failure.code}`)} detail={load.failure.detail} />
    {:else if step === "daemon" && snapshot !== null}
      {#if daemon === null}
        <Text tone="mu">{t("firstRun.daemon.missing")}</Text>
      {:else}
        <FirstRunCheck check={daemon} />
      {/if}
      <Stack gap={1}>
        <Text size="sm" tone="di">{t("firstRun.daemon.version")}: <Text size="sm" tone="tx" mono>{snapshot.daemon.version}</Text></Text>
        <Text size="sm" tone="di">{t("firstRun.daemon.local")}: <Text size="sm" tone="tx" mono>{snapshot.daemon.socket}</Text></Text>
      </Stack>
    {:else if step === "providers" || step === "gateways"}
      <Stack direction="row" align="center">
        <SearchField
          bind:value={query}
          label={t("firstRun.searchLabel")}
          placeholder={t("firstRun.search")}
          shortcutModifier={t("search.shortcutModifier")}
          shortcutKey={t("search.shortcutKey")}
        />
      </Stack>
      {#if stepChecks.length === 0}
        <Text tone="mu">{t(step === "providers" ? "firstRun.none.providers" : "firstRun.none.gateways")}</Text>
      {:else}
        <Text size="sm" tone="di" numeric>{t("firstRun.counter", { ready: readyCount(stepChecks), total: stepChecks.length })}</Text>
        {#if shownChecks.length === 0}
          <Text tone="mu">{t("firstRun.none.search")}</Text>
        {/if}
        <Stack gap={2}>
          {#each shownChecks as check (`${check.name}:${check.account}`)}
            <FirstRunCheck {check} />
          {/each}
        </Stack>
      {/if}
    {:else if step === "forge"}
      <Card>
        <Text tone="mu">{t("firstRun.forge.missing")}</Text>
      </Card>
    {:else}
      <Card>
        <Stack gap={3}>
          <Text tone="mu">{t("firstRun.project.missing")}</Text>
          <Stack direction="row">
            <Button variant="accent" onclick={onnewsession}>{t("firstRun.project.open")}</Button>
          </Stack>
        </Stack>
      </Card>
    {/if}

    <Spacer />
    <Stack direction="row" gap={2} align="center">
      <Button variant="ghost" disabled={stepNumber === 1} onclick={back}>{t("firstRun.back")}</Button>
      <Spacer />
      <Button variant="ghost" onclick={onclose}>{t("firstRun.later")}</Button>
      <Button variant="primary" onclick={advance}>{t("firstRun.continue")}</Button>
    </Stack>
  </Stack>
</Pane>
