<script lang="ts">
import { useLocale } from "../../i18n/context";
import { FilterButton, Icon, PixelCard, PixelGrid, ScanEye, Stack, Text, Toolbar } from "../../lib/ui";
import { type Decision, decisions } from "../../model/gallery";
import type { Gallery } from "../../model/gallery.svelte";
import { agentName } from "../../model/galleryText";
import { nextDecision, proposedEntries, revisedChanges } from "../../model/galleryTriage";
import type { Workspace } from "../../model/workspace.svelte";
import GalleryDetail from "./GalleryDetail.svelte";
import TriagePanel from "./TriagePanel.svelte";

interface Props {
  gallery: Gallery;
  workspace: Workspace;
  side: "proposed" | "before";
  panelOverlay: boolean;
  onsession: (name: string) => void;
}

let { gallery, workspace, side, panelOverlay, onsession }: Props = $props();

const { t } = useLocale();
const columnMin = 165;
let shown = $state<Decision | "">("");

const proposal = $derived(gallery.proposal);
const changes = $derived(revisedChanges(proposal?.changes ?? [], gallery.edits));
const cards = $derived(proposedEntries(changes, gallery.lotEntries));
const visible = $derived(shown === "" ? cards : cards.filter((card) => card.change.verdict === shown));
const session = $derived(workspace.sessions.find((item) => item.name === proposal?.session) ?? null);
const agent = $derived(gallery.instance?.agents[0] ?? "");
const name = $derived(agent === "" ? t("gallery.theAgent") : agentName(agent));
const options = $derived<{ value: Decision | ""; label: string }[]>([
  { value: "", label: t("gallery.triage.all") },
  ...decisions.map((decision) => ({ value: decision, label: t(`gallery.triage.only.${decision}`) })),
]);

function reviewOneByOne() {
  const first = visible[0];
  if (first !== undefined) {
    void gallery.show(first.entry.id);
  }
}
</script>

<Toolbar label={t("gallery.triage.view")} fid="tri-barre">
  <Icon glyph={ScanEye} size={14} tone="agent-soft" />
  <Stack grow minWidthCss="0">
    <Text size="sm" tone="mu" truncate>{t("gallery.triage.hint", { agent: name })}</Text>
  </Stack>
  <FilterButton label={t("gallery.triage.filter")} align="end" {options} value={shown} onselect={(value) => (shown = value)} />
</Toolbar>
<Stack direction="row" align="stretch" grow minHeight="0">
  <PixelGrid label={t("gallery.triage.proposed")} {columnMin} fid="tri-grille">
    {#each visible as { entry, change } (entry.id)}
      <PixelCard
        name={entry.name}
        description={t("gallery.triage.card", { name: entry.name, verdict: t(`gallery.decide.${change.verdict}`), reason: change.reason })}
        src={gallery.images[entry.image.hash]}
        natural={entry.image}
        verdict={entry.verdict}
        selected={gallery.selectedId === entry.id}
        proposal={side === "proposed" ? { verdict: change.verdict, text: change.reason } : undefined}
        fid={`carte-${entry.name}`}
        onclick={() => gallery.revise(entry.id, nextDecision(change.verdict))}
      />
    {/each}
  </PixelGrid>
  {#if gallery.detail !== null}
    <GalleryDetail {gallery} detail={gallery.detail} among={visible.map((card) => card.entry)} overlay={panelOverlay} />
  {:else if proposal !== null}
    <TriagePanel {gallery} {workspace} {proposal} {changes} {agent} {name} {session} overlay={panelOverlay} onreview={reviewOneByOne} {onsession} />
  {/if}
</Stack>
