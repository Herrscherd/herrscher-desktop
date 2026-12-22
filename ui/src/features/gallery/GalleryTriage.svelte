<script lang="ts">
import { useLocale } from "../../i18n/context";
import {
  Button,
  EmptyState,
  FilterButton,
  Icon,
  IconButton,
  Images,
  PanelRight,
  PixelCard,
  PixelGrid,
  ScanEye,
  Stack,
  Text,
  Toolbar,
  useLayer,
} from "../../lib/ui";
import { type Decision, decisions } from "../../model/gallery";
import type { Gallery } from "../../model/gallery.svelte";
import { agentName, entryDescription } from "../../model/galleryText";
import { nextDecision, proposedEntries, revisedChanges } from "../../model/galleryTriage";
import type { Workspace } from "../../model/workspace.svelte";
import GalleryDetail from "./GalleryDetail.svelte";
import TriagePanel from "./TriagePanel.svelte";

interface Props {
  gallery: Gallery;
  workspace: Workspace;
  side: "proposed" | "before";
  panelOverlay: boolean;
  onreview: () => void;
  onrearrange: () => void;
  onsession: (name: string) => void;
}

let { gallery, workspace, side, panelOverlay, onreview, onrearrange, onsession }: Props = $props();

const { t } = useLocale();
const columnMin = 165;
let shown = $state<Decision | "">("");
let panelHidden = $state(false);

const proposal = $derived(gallery.proposal);
const changes = $derived(revisedChanges(proposal?.changes ?? [], gallery.edits));
const cards = $derived(proposedEntries(changes, gallery.lotEntries));
const asked = $derived(new Map(proposal?.changes.map((change) => [change.id, change.verdict])));
const visible = $derived(shown === "" ? cards : cards.filter((card) => asked.get(card.entry.id) === shown));
const selected = $derived(changes.find((change) => change.id === gallery.selectedId));
const session = $derived(workspace.sessions.find((item) => item.name === proposal?.session) ?? null);
const author = $derived(proposal?.session ?? "");
const name = $derived(author === "" ? t("gallery.theAgent") : agentName(author));
const options = $derived<{ value: Decision | ""; label: string }[]>([
  { value: "", label: t("gallery.triage.all") },
  ...decisions.map((decision) => ({ value: decision, label: t(`gallery.triage.only.${decision}`) })),
]);

useLayer(() => panelOverlay && !panelHidden && gallery.detail === null, {
  dismiss: () => {
    hidePanel(true);
    return true;
  },
});

function filterBy(decision: Decision | "") {
  shown = decision;
  onrearrange();
}

function hidePanel(hidden: boolean) {
  panelHidden = hidden;
  onrearrange();
}

function reviewOneByOne() {
  const first = visible[0] ?? cards[0];
  if (first !== undefined) {
    if (visible.length === 0) {
      shown = "";
    }
    onreview();
    void gallery.show(first.entry.id);
  }
}
</script>

<Toolbar label={t("gallery.triage.view")} fid="tri-barre">
  <Icon glyph={ScanEye} size={14} tone="agent-soft" />
  <Stack grow minWidthCss="0">
    <Text size="sm" tone="mu" truncate>{t(side === "proposed" ? "gallery.triage.hint" : "gallery.triage.beforeHint", { agent: name })}</Text>
  </Stack>
  <FilterButton label={t("gallery.triage.filter")} align="end" {options} value={shown} onselect={filterBy} />
  {#if panelOverlay && panelHidden}
    <IconButton glyph={PanelRight} size="sm" label={t("gallery.triage.showPanel")} onclick={() => hidePanel(false)} />
  {/if}
</Toolbar>
<Stack direction="row" align="stretch" grow relative minHeight="0">
  {#if cards.length > 0 && visible.length === 0}
    <Stack grow justify="center">
      <EmptyState glyph={Images} title={t("gallery.noMatch")}>
        {#snippet actions()}
          <Button onclick={() => filterBy("")}>{t("gallery.clearFilters")}</Button>
        {/snippet}
      </EmptyState>
    </Stack>
  {:else}
  <PixelGrid label={t("gallery.triage.proposed")} {columnMin} fid="tri-grille">
    {#each visible as { entry, change } (entry.id)}
      <PixelCard
        name={entry.name}
        description={side === "proposed"
          ? t("gallery.triage.card", { name: entry.name, verdict: t(`gallery.decide.${change.verdict}`), reason: change.reason })
          : entryDescription(entry.name, entry.verdict, entry.rating, t)}
        src={gallery.images[entry.image.hash]}
        natural={entry.image}
        verdict={entry.verdict}
        selected={gallery.selectedId === entry.id}
        proposal={side === "proposed" ? { verdict: change.verdict, text: change.reason } : undefined}
        fid={`carte-${entry.name}`}
        onclick={side === "proposed" ? () => gallery.revise(entry.id, nextDecision(change.verdict)) : undefined}
      />
    {/each}
  </PixelGrid>
  {/if}
  {#if gallery.detail !== null}
    <GalleryDetail {gallery} detail={gallery.detail} among={visible.map((card) => card.entry)} overlay={panelOverlay} proposed={selected?.verdict} />
  {:else if proposal !== null && !(panelOverlay && panelHidden)}
    <TriagePanel {gallery} {workspace} {proposal} {changes} {name} {session} overlay={panelOverlay} onreview={reviewOneByOne} onclose={() => hidePanel(true)} {onsession} />
  {/if}
</Stack>
