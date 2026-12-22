<script lang="ts">
import { onMount, untrack } from "svelte";
import { useLocale } from "../../i18n/context";
import {
  Button,
  CircleAlert,
  EmptyState,
  IconButton,
  Images,
  LoaderCircle,
  Notice,
  Pane,
  PanelLeft,
  Plus,
  ScanEye,
  Segmented,
  Spacer,
  Stack,
  Text,
  useLayer,
  X,
} from "../../lib/ui";
import { failureDetail, failureLead } from "../../model/failure";
import { Gallery, type GalleryParams } from "../../model/gallery.svelte";
import type { GallerySource } from "../../model/galleryArgv";
import { agentName, imageCount, plainCount } from "../../model/galleryText";
import type { Workspace } from "../../model/workspace.svelte";
import GalleryBrowser from "./GalleryBrowser.svelte";
import GallerySidebar from "./GallerySidebar.svelte";
import GalleryTriage from "./GalleryTriage.svelte";
import StorePopover from "./StorePopover.svelte";

interface Props {
  workspace: Workspace;
  title: string;
  source: GallerySource;
  params: GalleryParams;
  sidebarOverlay: boolean;
  panelOverlay: boolean;
  onsession: (name: string) => void;
  onsort: (agent: string, prompt: string) => Promise<void>;
}

let { workspace, title, source, params, sidebarOverlay, panelOverlay, onsession, onsort }: Props = $props();

const { t, language } = useLocale();
const gallery = untrack(() => new Gallery(source, language, params));
let sidebarOpen = $state(false);
let layout = $state<"grid" | "lots">("grid");
let side = $state<"proposed" | "before">("proposed");
let sorting = $state(false);
let pane = $state<HTMLElement>();

const sorter = $derived(gallery.proposal?.session ?? gallery.sortAgent);
const sortName = $derived(sorter === "" ? t("gallery.anAgent") : agentName(sorter));
const scope = $derived(gallery.scope);
const counted = $derived(gallery.failure === null && !gallery.loading && gallery.bank !== "");
const view = $derived(
  [layout, side, gallery.showsTriage, gallery.loading, gallery.selectedId, gallery.detail === null, sorting].join(),
);
let shownView = untrack(() => view);
const proposed = $derived(gallery.proposal?.changes.length ?? 0);

useLayer(() => sidebarOverlay && sidebarOpen, {
  dismiss: () => {
    sidebarOpen = false;
    return true;
  },
});

function focusPaneIfLost() {
  if (document.activeElement === document.body) {
    pane?.focus();
  }
}

function refocus(): number {
  return requestAnimationFrame(focusPaneIfLost);
}

$effect(() => {
  if (view === untrack(() => shownView)) {
    return;
  }
  shownView = view;
  const frame = refocus();
  return () => cancelAnimationFrame(frame);
});

async function sort() {
  if (sorting) {
    return;
  }
  if (gallery.proposal !== null) {
    gallery.openTriage();
    return;
  }
  const prompt = t("gallery.sortPrompt", { lot: gallery.lot, family: gallery.family, bank: gallery.bank });
  sorting = true;
  try {
    await onsort(gallery.sortAgent, prompt);
  } finally {
    sorting = false;
  }
}

function showSide(value: "proposed" | "before") {
  side = value;
  if (value === "before") {
    gallery.closeDetail();
  }
}

function openLot(lot: { project: string; collection: string }) {
  layout = "grid";
  gallery.goTo(lot);
}

onMount(() => {
  void gallery.start();
});
</script>

{#if !sidebarOverlay || sidebarOpen}
  <GallerySidebar
    {gallery}
    {title}
    overlay={sidebarOverlay}
    onhide={() => {
      sidebarOpen = false;
    }}
    onpick={() => {
      sidebarOpen = false;
    }}
  />
{/if}
<Pane label={title} fluidHeader={sidebarOverlay} focusable bind:element={pane}>
  {#snippet header()}
    {#if sidebarOverlay}
      <IconButton glyph={PanelLeft} label={t("gallery.showSidebar")} onclick={() => (sidebarOpen = true)} />
    {/if}
    <Text tone="fg" weight={500} truncate>
      {#if scope.project === ""}
        {t("gallery.wholeBank")}
      {:else if scope.collection === ""}
        {scope.project}
      {:else}
        {scope.project}<Text tone="di">{" / "}</Text>{scope.collection}
      {/if}
    </Text>
    {#if counted}
    <Text size="sm" tone="di" wrap="nowrap">
      {gallery.showsTriage
        ? t("gallery.toSort", { count: plainCount(proposed, language) })
        : imageCount(gallery.total, language, t)}
    </Text>
    {/if}
    <Spacer />
    {#if gallery.showsTriage}
      <Segmented
        label={t("gallery.triage.view")}
        options={[
          { value: "proposed", label: t("gallery.triage.proposed") },
          { value: "before", label: t("gallery.triage.before") },
        ]}
        value={side}
        onselect={(value) => {
          showSide(value);
        }}
      />
      <Stack marginCss="0 0 0 var(--space-4)">
        <Button variant="ghost" size="sm" iconSize={13} icon={X} disabled={gallery.busy} onclick={() => gallery.dropTriage()}>{t("gallery.triage.drop")}</Button>
      </Stack>
    {:else}
      <Segmented
        label={t("gallery.layout")}
        options={[
          { value: "grid", label: t("gallery.layout.grid") },
          { value: "lots", label: t("gallery.layout.lots") },
        ]}
        value={layout}
        onselect={(value) => {
          layout = value;
        }}
      />
      {#if gallery.offers("triage")}
        <Stack marginCss="0 0 0 var(--space-4)">
          <Button variant="outline" size="sm" icon={ScanEye} iconSize={13} disabled={gallery.lot === "" || sorting} onclick={sort}>
            {t(gallery.proposal === null ? "gallery.sortWith" : "gallery.seeSort", { agent: sortName })}
          </Button>
        </Stack>
      {/if}
      {#if gallery.offers("store")}
        <StorePopover {gallery}>
          {#snippet trigger(open, toggle)}
            <Button variant="primary" size="sm" icon={Plus} iconSize={13} iconStrokeWidth={2} expanded={open} popup="dialog" onclick={toggle}>{t("gallery.add")}</Button>
          {/snippet}
        </StorePopover>
      {/if}
    {/if}
  {/snippet}
  {#if gallery.actionFailure !== null && gallery.failure === null}
    <Notice lead={failureLead(gallery.actionFailure, t)} detail={failureDetail(gallery.actionFailure, t)} />
  {/if}
  {#if gallery.failure !== null}
    <EmptyState glyph={CircleAlert} tone="err" title={t("gallery.unreachable")} description={failureDetail(gallery.failure, t)}>
      {#snippet actions()}
        <Button onclick={() => gallery.retry()}>{t("gallery.retry")}</Button>
      {/snippet}
    </EmptyState>
  {:else if gallery.loading}
    <EmptyState glyph={LoaderCircle} spin title={t("gallery.loading")} />
  {:else if gallery.bank === ""}
    <EmptyState glyph={Images} title={t("gallery.noBank")} description={t("gallery.noBankHint", { family: gallery.family })} />
  {:else if gallery.showsTriage}
    <GalleryTriage {gallery} {workspace} {side} {panelOverlay} onreview={() => (side = "proposed")} onrearrange={refocus} {onsession} />
  {:else}
    <GalleryBrowser {gallery} {layout} {panelOverlay} onopen={openLot} />
  {/if}
</Pane>
