<script lang="ts">
import { onMount } from "svelte";
import { useLocale } from "../../i18n/context";
import {
  AskBox,
  Button,
  Chip,
  Code,
  ExternalLink,
  GitCompare,
  Icon,
  IconButton,
  type IconGlyph,
  Kbd,
  Monogram,
  PanelLine,
  PanelSection,
  ScanEye,
  Search,
  ShieldCheck,
  SidePanel,
  Stack,
  Tag,
  Text,
  type Tone,
  TraceBox,
  X,
} from "../../lib/ui";
import { loadModels } from "../../model/creation";
import { decisions } from "../../model/gallery";
import type { Gallery } from "../../model/gallery.svelte";
import { agentActor, plainCount } from "../../model/galleryText";
import { type ProposedChange, stepParts, type TriageProposal, type TriageStepKind, tallyOf } from "../../model/galleryTriage";
import { type ModelOption, modelLabelOf } from "../../model/models";
import { sendToAgent } from "../../model/reviewActions";
import type { Session } from "../../model/sessions";
import type { Workspace } from "../../model/workspace.svelte";
import BrandMark from "../BrandMark.svelte";

interface Props {
  gallery: Gallery;
  workspace: Workspace;
  proposal: TriageProposal;
  changes: readonly ProposedChange[];
  name: string;
  session: Session | null;
  overlay: boolean;
  onreview: () => void;
  onclose: () => void;
  onsession: (name: string) => void;
}

let { gallery, workspace, proposal, changes, name, session, overlay, onreview, onclose, onsession }: Props = $props();

const { t, language } = useLocale();
let models = $state.raw<ModelOption[]>([]);
let message = $state("");
let sending = $state(false);

const tally = $derived(tallyOf(changes));
const info = $derived(session === null ? null : workspace.infoOf(session.name));
const model = $derived(session === null || info === null ? "" : modelLabelOf(models, session.agent, info.model));
const activity = $derived(session === null ? null : workspace.overviewOf(session.name));
const working = $derived(activity?.state === "working" || activity?.state === "waiting");

const stepMarks: Record<TriageStepKind, { glyph: IconGlyph; tone: Tone }> = {
  search: { glyph: Search, tone: "mu" },
  look: { glyph: ScanEye, tone: "agent-soft" },
  compare: { glyph: GitCompare, tone: "mu" },
};

onMount(async () => {
  const listed = await loadModels(language);
  if (listed.ok) {
    models = listed.items;
  }
});

async function send() {
  if (session === null) {
    return;
  }
  sending = true;
  gallery.actionFailure = await sendToAgent(session.name, message.trim(), language);
  sending = false;
  if (gallery.actionFailure === null) {
    message = "";
  }
}
</script>

{#snippet composer()}
  <AskBox
    bind:value={message}
    label={t("gallery.triage.ask", { agent: name })}
    sendLabel={t("gallery.triage.send")}
    placeholder={t("gallery.triage.askExample")}
    busy={sending}
    fid="tri-composer"
    onsend={send}
  >
    {#snippet tools()}
      {#if session !== null && model !== ""}
        <Button variant="secondary" size="sm" onclick={() => onsession(session.name)} label={t("gallery.triage.openSession")}>
          <BrandMark name={session.agent} size="logo" />
          {model}
        </Button>
      {/if}
    {/snippet}
  </AskBox>
{/snippet}

<SidePanel label={t("gallery.triage.by", { agent: name })} {overlay} flush dock={session === null ? undefined : composer}>
  {#snippet header()}
    <Monogram letter={name.charAt(0)} size="agent" tone="account" fill="var(--bank-agent)" />
    <Stack grow minWidthCss="0">
      <Text tone="fg" weight={500} truncate>{t("gallery.triage.by", { agent: name })}</Text>
    </Stack>
    {#if session !== null}
      <Chip tone={working ? "info" : "ok"}>{t(working ? "gallery.triage.working" : "gallery.triage.done")}</Chip>
      <IconButton glyph={ExternalLink} size="sm" glyphSize={14} label={t("gallery.triage.openSession")} onclick={() => onsession(session.name)} />
    {/if}
    {#if overlay}
      <IconButton glyph={X} size="sm" glyphSize={14} label={t("gallery.close")} onclick={onclose} />
    {/if}
  {/snippet}
  <PanelSection first fid="tri-etapes">
    {#if proposal.steps.length > 0}
      <TraceBox>
        {#each proposal.steps as step, index (index)}
          <PanelLine kind="step" glyph={stepMarks[step.kind].glyph} tone={stepMarks[step.kind].tone} end={step.detail}>
            {#each stepParts(step.text) as part}{#if part.code}<Code>{part.text}</Code>{:else}{part.text}{/if}{/each}
          </PanelLine>
        {/each}
      </TraceBox>
    {/if}
    {#if proposal.summary !== ""}
      <Text as="p" tone="tx" lineHeight="1.6" wrap="words" paddingCss={proposal.steps.length > 0 ? "var(--space-10) 0 0" : undefined}>{proposal.summary}</Text>
    {/if}
  </PanelSection>
  <PanelSection title={t("gallery.triage.proposals")} spaced fid="tri-bilan">
    {#each decisions as decision (decision)}
      <PanelLine kind="tally" verdict={decision} end={plainCount(tally.verdicts[decision], language)}>{t(`gallery.triage.tally.${decision}`)}</PanelLine>
    {/each}
    <PanelLine kind="tally" glyph={Tag} end={plainCount(tally.tags, language)}>{t("gallery.triage.tagsAdded")}</PanelLine>
  </PanelSection>
  <PanelSection consent fid="tri-accord">
    <Stack direction="row" align="center" gap={2}>
      <Icon glyph={ShieldCheck} size={14} tone="warn" />
      <Text size="sm" tone="warn-soft">{t("gallery.triage.consent")}</Text>
    </Stack>
    {#if proposal.session !== ""}
    <Text as="p" size="caption" tone="di" wrap="words" paddingCss="var(--space-4) 0 0 var(--space-22)">
      {t("gallery.triage.journalBefore")} <Text size="caption" tone="di" mono>{agentActor(proposal.session)}</Text> {t("gallery.triage.journalAfter")}
    </Text>
    {/if}
    {#if gallery.lacksImages}
      <Text as="p" size="sm" tone="err" role="alert" wrap="words" paddingCss="var(--space-8) 0 0 var(--space-22)">{t("gallery.triage.unseen", { count: plainCount(gallery.unseenChanges, language) })}</Text>
    {/if}
    <Stack wrap direction="row" align="center" gap={2} paddingCss="var(--space-10) 0 0 var(--space-22)">
      <Button variant="primary" size="sm" disabled={!gallery.canApply} onclick={() => gallery.applyTriage()}>
        {changes.length === 1 ? t("gallery.triage.applyOne") : t("gallery.triage.apply", { count: plainCount(changes.length, language) })}
        <Kbd decorative>↵</Kbd>
      </Button>
      <Button variant="outline" size="sm" onclick={onreview}>{t("gallery.triage.review")}</Button>
    </Stack>
  </PanelSection>
</SidePanel>
