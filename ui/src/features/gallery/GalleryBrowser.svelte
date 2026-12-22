<script lang="ts">
import { useLocale } from "../../i18n/context";
import { Button, EmptyState, FilterButton, Images, PixelCard, PixelGrid, Spacer, Stack, Text, Toolbar } from "../../lib/ui";
import { type Verdict, verdicts } from "../../model/gallery";
import type { Gallery } from "../../model/gallery.svelte";
import { anyGenerator, handMade, type RatingFloor, type SortOrder, wholeBank } from "../../model/galleryArgv";
import { entryDescription, imageCount } from "../../model/galleryText";
import GalleryDetail from "./GalleryDetail.svelte";

interface Props {
  gallery: Gallery;
  layout: "grid" | "lots";
  panelOverlay: boolean;
  onopen: (lot: { project: string; collection: string }) => void;
}

let { gallery, layout, panelOverlay, onopen }: Props = $props();

const { t, language } = useLocale();
const columnMin = 130;
const floors: readonly RatingFloor[] = ["0", "1", "2", "3", "4", "5"];
const orders: readonly SortOrder[] = ["newest", "oldest"];
const scope = $derived(gallery.scope);
const statusOptions = $derived<{ value: Verdict | ""; label: string }[]>([
  { value: "", label: t("gallery.filter.any") },
  ...verdicts.map((verdict) => ({ value: verdict, label: t(`gallery.filter.${verdict}`) })),
]);
const ratingOptions = $derived(
  floors.map((floor) => ({
    value: floor,
    label: floor === "0" ? t("gallery.filter.anyRating") : floor === "5" ? floor : t("gallery.filter.rating", { count: floor }),
  })),
);
const generatorOptions = $derived([
  { value: anyGenerator, label: t("gallery.filter.anyGenerator") },
  ...(gallery.overview?.generators ?? []).map(({ name }) =>
    name === "" ? { value: handMade, label: t("gallery.handMade") } : { value: name, label: name },
  ),
]);
const tags = $derived(
  [...new Set([...gallery.entries.flatMap((entry) => entry.tags), ...(scope.tag === "" ? [] : [scope.tag])])].sort(),
);
const tagOptions = $derived([
  { value: "", label: t("gallery.filter.any") },
  ...tags.map((tag) => ({ value: tag, label: tag })),
]);
const orderOptions = $derived(orders.map((order) => ({ value: order, label: t(`gallery.order.${order}`) })));
const lots = $derived(
  (gallery.overview?.projects ?? [])
    .filter((project) => scope.project === "" || project.name === scope.project)
    .flatMap((project) => project.collections.map((collection) => ({ project: project.name, ...collection }))),
);
const filtered = $derived(
  scope.verdict !== "" || scope.rating !== "0" || scope.generator !== "" || scope.tag !== "" || scope.find !== "",
);
const emptyHint = $derived(
  filtered ? t("gallery.noMatchHint") : gallery.offers("store") ? t("gallery.emptyHint") : "",
);

$effect(() => {
  if (layout === "lots") {
    gallery.covers(lots.map((lot) => lot.cover));
    return () => gallery.covers([]);
  }
  return undefined;
});
</script>

<Toolbar label={t("gallery.filters")} fid="banque-filtres" wrap={panelOverlay}>
  <FilterButton label={t("gallery.filter.status")} prefix={t("gallery.filter.status")} options={statusOptions} value={scope.verdict} onselect={(verdict) => gallery.narrow({ verdict })} />
  <FilterButton label={t("gallery.filter.note")} prefix={t("gallery.filter.note")} options={ratingOptions} value={scope.rating} onselect={(rating) => gallery.narrow({ rating })} />
  <FilterButton label={t("gallery.filter.generator")} options={generatorOptions} value={scope.generator} onselect={(generator) => gallery.narrow({ generator })} />
  <FilterButton label={t("gallery.filter.tag")} prefix={t("gallery.filter.tag")} options={tagOptions} value={scope.tag} onselect={(tag) => gallery.narrow({ tag })} />
  <Spacer />
  <Stack direction="row" align="center" gap={2}>
    <Text size="xs" tone="di" wrap="nowrap">{t("gallery.sortedBy")}</Text>
    <FilterButton label={t("gallery.sortedBy")} align="end" options={orderOptions} value={scope.order} onselect={(order) => gallery.narrow({ order })} />
  </Stack>
</Toolbar>
<Stack direction="row" align="stretch" grow relative minHeight="0">
  {#if layout === "lots"}
    <PixelGrid label={t("gallery.layout.lots")} {columnMin}>
      {#each lots as lot (`${lot.project}/${lot.name}`)}
        <PixelCard
          name={lot.name}
          description={`${lot.project}/${lot.name}, ${imageCount(lot.count, language, t)}`}
          src={gallery.images[lot.cover]}
          onclick={() => onopen({ project: lot.project, collection: lot.name })}
        />
      {/each}
    </PixelGrid>
  {:else if gallery.entries.length === 0}
    <Stack grow justify="center">
      <EmptyState glyph={Images} title={filtered ? t("gallery.noMatch") : t("gallery.empty")} description={emptyHint}>
        {#snippet actions()}
          {#if filtered}
            <Button onclick={() => gallery.narrow({ ...wholeBank, project: scope.project, collection: scope.collection })}>{t("gallery.clearFilters")}</Button>
          {/if}
        {/snippet}
      </EmptyState>
    </Stack>
  {:else}
    <PixelGrid label={t("gallery.layout.grid")} {columnMin} fid="banque-grille" items={gallery.entries} listing={gallery.listedScope} onend={() => gallery.loadMore()} onlook={(from, to) => gallery.look(from, to)}>
      {#each gallery.entries as entry (entry.id)}
        <PixelCard
          name={entry.name}
          description={entryDescription(entry.name, gallery.statusOf(entry), gallery.ratingOf(entry), t)}
          src={gallery.images[entry.image.hash]}
          natural={entry.image}
          verdict={gallery.statusOf(entry)}
          rating={gallery.ratingOf(entry)}
          selected={gallery.selectedId === entry.id}
          fid={`carte-${entry.name}`}
          onclick={() => gallery.show(entry.id)}
        />
      {/each}
    </PixelGrid>
  {/if}
  {#if gallery.detail !== null}
    <GalleryDetail {gallery} detail={gallery.detail} among={gallery.entries} overlay={panelOverlay} />
  {/if}
</Stack>
