<script lang="ts">
import { onMount } from "svelte";
import type { Failure } from "../daemon";
import { useLocale } from "../i18n/context";
import {
  Button,
  Card,
  Chip,
  EmptyState,
  ListItem,
  LoaderCircle,
  Monogram,
  Notice,
  Pane,
  RotateCw,
  SearchField,
  Separator,
  Sidebar,
  Spacer,
  Stack,
  Stage,
  StepMark,
  Text,
} from "../lib/ui";
import { loadHealthSnapshot } from "../model/creation";
import {
  checksForStep,
  daemonCheck,
  type FirstRunStep,
  firstRunSteps,
  interfaceChecks,
  neighbourStep,
  searchChecks,
  stateCounts,
} from "../model/firstRun";
import type { HealthSnapshot } from "../model/health";
import { projectMonogram } from "../model/projects";
import { faultReason } from "../model/signals";
import type { Workspace } from "../model/workspace.svelte";
import HealthCheckRow from "./HealthCheckRow.svelte";

interface Props {
  workspace: Workspace;
  onclose: () => void;
  onnewsession: () => void;
}

let { workspace, onclose, onnewsession }: Props = $props();

const { language, t } = useLocale();

type Load =
  | { kind: "loading" }
  | { kind: "ready"; snapshot: HealthSnapshot }
  | { kind: "failed"; failure: Failure };

let load = $state<Load>({ kind: "loading" });
let step = $state<FirstRunStep>("daemon");
let query = $state("");
const snapshot = $derived(load.kind === "ready" ? load.snapshot : null);
const stepNumber = $derived(firstRunSteps.indexOf(step) + 1);
const isLastStep = $derived(step === firstRunSteps[firstRunSteps.length - 1]);
const stepChecks = $derived(snapshot === null ? [] : checksForStep(snapshot, step));
const shownChecks = $derived(searchChecks(stepChecks, query));
const leftOutInterfaces = $derived(snapshot === null ? [] : interfaceChecks(snapshot));
const daemon = $derived(snapshot === null ? null : daemonCheck(snapshot));
const counts = $derived(stateCounts(stepChecks));
const projectFault = $derived(workspace.signalFaults.projects);

async function refresh() {
  const read = await loadHealthSnapshot(language);
  load = read.ok ? { kind: "ready", snapshot: read.value } : { kind: "failed", failure: read.failure };
}

function markState(index: number): "done" | "current" | "todo" {
  if (index + 1 < stepNumber) {
    return "done";
  }
  return index + 1 === stepNumber ? "current" : "todo";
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
    <Text weight={600} tone="fg">{t("firstRun.brand")}</Text>
    {#if snapshot !== null}
      <Chip size="xs">{snapshot.daemon.version}</Chip>
    {/if}
    <Spacer />
    <Text size="xs" tone="di">{t("firstRun.kicker")}</Text>
  {/snippet}
  <Stack gap={1} padding={2}>
    {#each firstRunSteps as item, index (item)}
      <ListItem
        active={item === step}
        onclick={() => {
          step = item;
          query = "";
        }}
      >
        <Stack direction="row" gap={3} align="center">
          <StepMark state={markState(index)} number={index + 1} />
          <Stack gap={0}>
            <Text size="md" weight={500} tone={item === step ? "fg" : "mu"}>{t(`firstRun.steps.${item}`)}</Text>
            <Text size="xs" tone="di">{t(`firstRun.hints.${item}`)}</Text>
          </Stack>
        </Stack>
      </ListItem>
    {/each}
  </Stack>
</Sidebar>

<Pane label={t("firstRun.label")}>
  {#snippet header()}
    <Spacer />
    <Button
      variant="ghost"
      size="sm"
      icon={RotateCw}
      disabled={load.kind === "loading"}
      onclick={() => void refresh()}>{t("firstRun.refresh")}</Button>
  {/snippet}
  <Stage width={680} top={44} gap={14}>
    <Stack gap={1}>
      <Text size="sm" tone="di">{t("firstRun.stepOf", { step: stepNumber, total: firstRunSteps.length })}</Text>
      <Text as="h1" size="title" weight={600} tone="fg">{t(`firstRun.titles.${step}`)}</Text>
      <Text size="md" tone="mu">{t(`firstRun.leads.${step}`)}</Text>
    </Stack>

    {#if load.kind === "loading"}
      <EmptyState glyph={LoaderCircle} spin title={t("daemon.checking")} />
    {:else if load.kind === "failed"}
      <Notice lead={t(`failure.${load.failure.code}`)} detail={load.failure.detail} />
    {:else if step === "daemon" && snapshot !== null}
      {#if daemon === null}
        <Text tone="mu">{t("firstRun.daemon.missing")}</Text>
      {:else}
        <Card>
          <HealthCheckRow check={daemon} />
        </Card>
      {/if}
      {#if leftOutInterfaces.length > 0}
        <Stack gap={2}>
          <Text size="sm" tone="di">{t("firstRun.interfaces.title")}</Text>
          <Card>
            {#each leftOutInterfaces as check (check.name)}
              <HealthCheckRow {check} />
            {/each}
          </Card>
        </Stack>
      {/if}
      <Stack gap={1}>
        <Text size="sm" tone="di">{t("health.field", { label: t("firstRun.daemon.version") })} <Text size="sm" tone="tx" mono>{snapshot.daemon.version}</Text></Text>
        <Text size="sm" tone="di">{t("health.field", { label: t("firstRun.daemon.local") })} <Text size="sm" tone="tx" mono>{snapshot.daemon.socket}</Text></Text>
      </Stack>
    {:else if step === "providers"}
      <Stack direction="row" align="center">
        <SearchField
          bind:value={query}
          label={t("firstRun.searchLabel")}
          placeholder={t("firstRun.search")}
        />
      </Stack>
      {#if stepChecks.length === 0}
        <Text tone="mu">{t("firstRun.none.providers")}</Text>
      {:else}
        <Card>
          {#snippet header()}
            <Text size="sm" tone="di" numeric>
              {t("firstRun.summary", { detected: counts.detected, pending: counts.pending, off: counts.off })}
            </Text>
            <Spacer />
            <Button
              variant="ghost"
              size="sm"
              icon={RotateCw}
              disabled={load.kind === "loading"}
              onclick={() => void refresh()}>{t("firstRun.scan")}</Button>
          {/snippet}
          {#if shownChecks.length === 0}
            <Stack padding={2} paddingX={3}>
              <Text tone="mu">{t("firstRun.none.search")}</Text>
            </Stack>
          {/if}
          {#each shownChecks as check (`${check.name}:${check.account}`)}
            <HealthCheckRow {check} />
          {/each}
        </Card>
      {/if}
    {:else}
      {#if projectFault !== undefined}
        {#if projectFault.kind === "failed"}
          <Notice
            lead={t("signals.line", { signal: t("signal.projects"), reason: faultReason(projectFault, t) })}
            detail={projectFault.failure.detail} />
        {:else}
          <Notice lead={t("signals.line", { signal: t("signal.projects"), reason: faultReason(projectFault, t) })} />
        {/if}
      {:else if workspace.projectsReadAt === null}
      {:else if workspace.projects.length === 0}
        <Text tone="mu">{t("firstRun.none.projects")}</Text>
      {:else}
        <Card>
          {#each workspace.projects as project, index (project.name)}
            {#if index > 0}
              <Separator />
            {/if}
            <Stack direction="row" gap={3} align="center" padding={2} paddingX={3}>
              <Monogram letter={projectMonogram(project)} size="md" />
              <Text tone="fg" size="md" weight={500} truncate>{project.name}</Text>
              <Spacer />
              <Text size="sm" tone="di" numeric>
                {project.repos === 1
                  ? t("firstRun.project.repoOne")
                  : t("firstRun.project.repoMany", { count: project.repos })}
              </Text>
            </Stack>
          {/each}
        </Card>
      {/if}
      <Stack direction="row">
        <Button variant="accent" onclick={onnewsession}>{t("firstRun.project.open")}</Button>
      </Stack>
    {/if}

    <Stack direction="row" gap={2} align="center">
      <Button variant="ghost" size="sm" disabled={stepNumber === 1} onclick={back}>{t("firstRun.back")}</Button>
      <Spacer />
      <Button variant="ghost" size="sm" onclick={onclose}>{t("firstRun.later")}</Button>
      <Button variant="primary" size="sm" onclick={advance}>{t("firstRun.continue")}</Button>
    </Stack>
  </Stage>
</Pane>

