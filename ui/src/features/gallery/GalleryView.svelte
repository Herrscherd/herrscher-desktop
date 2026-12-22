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
import { agentName, plainCount } from "../../model/galleryText";
import type { Workspace } from "../../model/workspace.svelte";
import GalleryBrowser from "./GalleryBrowser.svelte";
import GallerySidebar from "./GallerySidebar.svelte";
import GalleryTriage from "./GalleryTriage.svelte";
import StorePopover from "./StorePopover.svelte";

interface Props {
  workspace: Workspace;
  title: string;
  family: string;
  params: GalleryParams;
  sidebarOverlay: boolean;
  panelOverlay: boolean;
  onsession: (name: string) => void;
  onsort: (agent: string, prompt: string) => Promise<void>;
}

let { workspace, title, family, params, sidebarOverlay, panelOverlay, onsession, onsort }: Props = $props();

const { t, language } = useLocale();
const gallery = untrack(() => new Gallery(family, language, params));
let sidebarOpen = $state(false);
let layout = $state<"grid" | "lots">("grid");
let side = $state<"proposed" | "before">("proposed");

const sorter = $derived(gallery.proposal?.session ?? gallery.sortAgent);
const sortName = $derived(sorter === "" ? t("gallery.anAgent") : agentName(sorter));
const scope = $derived(gallery.scope);
const count = $derived(plainCount(gallery.total, language));
const proposed = $derived(gallery.proposal?.changes.length ?? 0);

useLayer(() => sidebarOverlay && sidebarOpen, {
  dismiss: () => {
    sidebarOpen = false;
    return true;
  },
});

function sort() {
  if (gallery.proposal !== null) {
    gallery.openTriage();
    return;
  }
  const prompt = t("gallery.sortPrompt", { lot: gallery.lot, family, bank: gallery.bank });
  void onsort(gallery.sortAgent, prompt);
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
<Pane label={title}>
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
    <Text size="sm" tone="di" wrap="nowrap">
      {gallery.showsTriage
        ? t("gallery.toSort", { count: plainCount(proposed, language) })
        : t(gallery.total === 1 ? "gallery.images.one" : "gallery.images.many", { count })}
    </Text>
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
          side = value;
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
      <Stack marginCss="0 0 0 var(--space-4)">
        <Button variant="outline" size="sm" icon={ScanEye} iconSize={13} disabled={gallery.lot === ""} onclick={sort}>
          {t(gallery.proposal === null ? "gallery.sortWith" : "gallery.seeSort", { agent: sortName })}
        </Button>
      </Stack>
      <StorePopover {gallery}>
        {#snippet trigger(open, toggle)}
          <Button variant="primary" size="sm" icon={Plus} iconSize={13} iconStrokeWidth={2} expanded={open} popup="dialog" onclick={toggle}>{t("gallery.add")}</Button>
        {/snippet}
      </StorePopover>
    {/if}
  {/snippet}
  {#if gallery.actionFailure !== null}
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
    <EmptyState glyph={Images} title={t("gallery.noBank")} description={t("gallery.noBankHint", { family })} />
  {:else if gallery.showsTriage}
    <GalleryTriage {gallery} {workspace} {side} {panelOverlay} {onsession} />
  {:else}
    <GalleryBrowser {gallery} {layout} {panelOverlay} />
  {/if}
</Pane>
