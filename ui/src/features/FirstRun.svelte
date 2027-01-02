<script lang="ts">
import type { Snippet } from "svelte";
import { useLocale } from "../i18n/context";
import { ArrowLeft, Button, EmptyState, Kbd, LoaderCircle, Pane, RefreshCw, Spacer, Stack, Stage, Text } from "../lib/ui";
import { daemonResource } from "../model/daemonResource.svelte";
import { continuesOnEnter, type FirstRunStep, firstRunSteps, neighbourStep } from "../model/firstRun";
import { fixtureOverlay } from "../model/fixtureOverlay";
import type { HealthSnapshot } from "../model/health";
import { fitsSingleColumn } from "../model/layout";
import type { Workspace } from "../model/workspace.svelte";
import DaemonSection from "./DaemonSection.svelte";
import FirstRunDaemon from "./FirstRunDaemon.svelte";
import FirstRunForge from "./FirstRunForge.svelte";
import FirstRunGateways from "./FirstRunGateways.svelte";
import FirstRunProjects from "./FirstRunProjects.svelte";
import FirstRunProviders from "./FirstRunProviders.svelte";
import FirstRunSteps from "./FirstRunSteps.svelte";

interface Props {
  workspace: Workspace;
  onclose: () => void;
  onnewsession: () => void;
  onsettings: (section: "passerelles" | "forges") => void;
}

let { workspace, onclose, onnewsession, onsettings }: Props = $props();

const { language, t } = useLocale();
const healthRead = daemonResource(() => workspace.health.readSnapshot(language), { online: () => workspace.online });
let step = $state<FirstRunStep>(fixtureOverlay()?.firstRunStep ?? "daemon");
let viewportWidth = $state(globalThis.innerWidth);
const snapshot = $derived(healthRead.value);
const stepNumber = $derived(firstRunSteps.indexOf(step) + 1);
const isLastStep = $derived(stepNumber === firstRunSteps.length);
const daemonSilent = $derived(!workspace.online || healthRead.failure !== null);
const wording = $derived(step === "daemon" && daemonSilent ? "daemon.silent" : step);

function advance() {
  if (isLastStep) {
    onclose();
    return;
  }
  step = neighbourStep(step, 1);
}

function onWindowKeydown(event: KeyboardEvent) {
  if (event.key !== "Enter" || event.repeat || event.defaultPrevented) {
    return;
  }
  if (continuesOnEnter(document.activeElement as HTMLElement | null)) {
    event.preventDefault();
    advance();
  }
}
</script>

<svelte:window onkeydown={onWindowKeydown} bind:innerWidth={viewportWidth} />

{#snippet checking()}
  <EmptyState glyph={LoaderCircle} spin title={t("daemon.checking")} />
{/snippet}

{#snippet fromHealth(content: Snippet<[HealthSnapshot]>)}
  <DaemonSection resource={healthRead} loading={checking} offlineKey="daemon.offline" staleKey="daemon.stale" {content} />
  {#if snapshot === null && healthRead.failure !== null}
    <Stack direction="row">
      <Button variant="outline" size="sm" icon={RefreshCw} iconSize={13} disabled={healthRead.pending} onclick={() => void healthRead.reload()}>{t("firstRun.scan")}</Button>
    </Stack>
  {/if}
{/snippet}

{#if !fitsSingleColumn(viewportWidth)}
  <FirstRunSteps {step} {snapshot} projectCount={workspace.projects.length} onpick={(next) => { step = next; }} />
{/if}

<Pane label={t("firstRun.label")}>
  <Stage width={680} top={44} gap={18} fid="firstrun-stage">
    <Stack gapCss="var(--space-4)" fid="firstrun-head">
      <Text size="sm" tone="di">{t("firstRun.stepOf", { step: stepNumber, total: firstRunSteps.length })}</Text>
      <Text as="h1" size="title" weight={600} tone="fg">{t(`firstRun.titles.${wording}`)}</Text>
      <Text as="p" size="md" tone="mu">{t(`firstRun.leads.${wording}`)}</Text>
    </Stack>

    {#if step === "daemon"}
      {#snippet daemonStep(loaded: HealthSnapshot)}
        <FirstRunDaemon snapshot={loaded} />
      {/snippet}
      {@render fromHealth(daemonStep)}
    {:else if step === "providers"}
      {#snippet providersStep(loaded: HealthSnapshot)}
        <FirstRunProviders snapshot={loaded} {healthRead} online={workspace.online} />
      {/snippet}
      {@render fromHealth(providersStep)}
    {:else if step === "gateways"}
      <FirstRunGateways {workspace} onsettings={() => onsettings("passerelles")} />
    {:else if step === "forge"}
      {#snippet forgeStep(loaded: HealthSnapshot)}
        <FirstRunForge snapshot={loaded} onsettings={() => onsettings("forges")} />
      {/snippet}
      {@render fromHealth(forgeStep)}
    {:else}
      <FirstRunProjects {workspace} {onnewsession} />
    {/if}

    <Stack direction="row" gapCss="var(--space-8)" align="center" marginCss="calc(var(--space-2) * -1) 0 var(--space-24)" fid="firstrun-foot">
      <Button variant="ghost" size="sm" icon={ArrowLeft} iconSize={13} disabled={stepNumber === 1} onclick={() => { step = neighbourStep(step, -1); }}>{t("firstRun.back")}</Button>
      <Spacer />
      <Button variant="ghost" size="sm" onclick={onclose}>{t("firstRun.later")}</Button>
      <Button variant="accent" size="sm" onclick={advance}>
        {t(isLastStep ? "firstRun.finish" : "firstRun.continue")}
        <Kbd decorative>{t("keys.enter")}</Kbd>
      </Button>
    </Stack>
  </Stage>
</Pane>
