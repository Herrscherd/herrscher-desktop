<script lang="ts">
import { useLocale } from "../../i18n/context";
import {
  Button,
  ChevronDown,
  ChevronRight,
  Dot,
  Download,
  Folder,
  FolderOpen,
  IconButton,
  Images,
  Kbd,
  NavGroup,
  NavRow,
  PanelLeft,
  SearchField,
  Sidebar,
  Stack,
  Text,
  WandSparkles,
} from "../../lib/ui";
import { type BankProject, opensToAgents, verdicts } from "../../model/gallery";
import type { BankStanding, Gallery } from "../../model/gallery.svelte";
import { handMade, type wholeBank } from "../../model/galleryArgv";
import { plainCount } from "../../model/galleryText";
import BrandMark from "../BrandMark.svelte";
import StorePopover from "./StorePopover.svelte";

interface Props {
  gallery: Gallery;
  title: string;
  overlay: boolean;
  onhide: () => void;
  onpick: () => void;
}

let { gallery, title, overlay, onhide, onpick }: Props = $props();

const { t, language } = useLocale();
const searchDelayMs = 250;
let toggled = $state.raw<ReadonlyMap<string, boolean>>(new Map());
let search = $state<HTMLInputElement | null>(null);

const overview = $derived(gallery.overview);
const scope = $derived(gallery.scope);
const shared = $derived(gallery.instance !== null && opensToAgents(gallery.instance));
const standingTones: Record<BankStanding, "live" | "err" | "idle"> = {
  served: "live",
  unreachable: "err",
  loading: "idle",
  absent: "idle",
};
const standingText = $derived.by(() => {
  switch (gallery.standing) {
    case "served":
      return t("gallery.served", { kind: gallery.instance?.kind ?? "", version: overview?.version ?? "" });
    case "unreachable":
      return t("gallery.unreachable");
    case "absent":
      return t("gallery.noBank");
    default:
      return t("gallery.loading");
  }
});
const place = $derived.by(() => {
  if (scope.project !== "") {
    return "project";
  }
  if (scope.verdict !== "") {
    return "verdict";
  }
  return scope.generator === "" ? "bank" : "generator";
});

$effect(() => {
  const find = gallery.query;
  const timer = setTimeout(() => {
    if (find !== gallery.scope.find) {
      gallery.narrow({ find });
    }
  }, searchDelayMs);
  return () => clearTimeout(timer);
});

function expanded(project: BankProject): boolean {
  return toggled.get(project.name) ?? project.name === scope.project;
}

function openProject(project: BankProject) {
  const chosen = scope.project === project.name && scope.collection === "";
  const next = chosen ? !expanded(project) : true;
  toggled = new Map([...toggled, [project.name, next]]);
  if (!chosen) {
    gallery.goTo({ project: project.name });
  }
}

function pick(change: Partial<typeof wholeBank>) {
  gallery.goTo(change);
  onpick();
}

function focusSearch(event: KeyboardEvent) {
  const elsewhere = event.target instanceof Element && event.target.closest('input, textarea, [role="dialog"]') !== null;
  if (event.key === "/" && !elsewhere && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    search?.focus();
  }
}
</script>

<svelte:window onkeydown={focusSearch} />

<Sidebar label={title} {overlay} fid="banque-sidebar" headPadding="0 var(--space-8) 0 var(--space-14)" footPadding="0 var(--space-14)" fill flush>
  {#snippet header()}
    {#if overlay}
      <IconButton glyph={PanelLeft} label={t("gallery.hideSidebar")} onclick={onhide} />
    {/if}
    <Stack grow>
      <Text tone="fg" weight={600} fontSize="var(--fs-13-5)">{title}</Text>
    </Stack>
    {#if gallery.offers("store")}
      <StorePopover {gallery} folder>
        {#snippet trigger(open, toggle)}
          <IconButton glyph={Download} size="sm" glyphSize={15} label={t("gallery.importFolder")} expanded={open} onclick={toggle} />
        {/snippet}
      </StorePopover>
    {/if}
  {/snippet}
  {#snippet children()}
    <Stack paddingCss="0 var(--space-8) var(--space-6)">
      <SearchField raised bind:value={gallery.query} bind:ref={search} label={t("gallery.search")} placeholder={t("gallery.search")}>
        {#snippet hint()}<Kbd decorative>/</Kbd>{/snippet}
      </SearchField>
    </Stack>
    <Stack grow scrollY minHeight="0">
    {#if overview !== null}
      <NavGroup>
        <NavRow
          label={t("gallery.wholeBank")}
          count={plainCount(overview.total, language)}
          glyph={Images}
          active={place === "bank"}
          onclick={() => pick({})}
        />
        {#each verdicts as verdict (verdict)}
          <NavRow
            label={t(`gallery.status.${verdict}`)}
            count={plainCount(overview.counts[verdict], language)}
            {verdict}
            active={place === "verdict" && scope.verdict === verdict}
            onclick={() => pick({ verdict })}
          />
        {/each}
      </NavGroup>
      <NavGroup title={t("gallery.projects")}>
        {#each overview.projects as project (project.name)}
          {@const open = expanded(project)}
          <NavRow
            label={project.name}
            count={plainCount(project.count, language)}
            glyph={open ? ChevronDown : ChevronRight}
            glyphSize={12}
            tone="di"
            strong={open}
            expanded={open}
            active={scope.project === project.name && scope.collection === ""}
            onclick={() => openProject(project)}
          />
          {#if open}
            {#each project.collections as collection (collection.name)}
              {@const chosen = scope.project === project.name && scope.collection === collection.name}
              <NavRow
                label={collection.name}
                count={plainCount(collection.count, language)}
                glyph={chosen ? FolderOpen : Folder}
                tone={chosen ? "fg" : "di"}
                nested
                active={chosen}
                onclick={() => pick({ project: project.name, collection: collection.name })}
              />
            {/each}
          {/if}
        {/each}
      </NavGroup>
      {#if overview.generators.length > 0}
        <NavGroup title={t("gallery.generators")}>
          {#each overview.generators as generator (generator.name)}
            {@const value = generator.name === "" ? handMade : generator.name}
            <NavRow
              label={generator.name === "" ? t("gallery.handMade") : generator.name}
              count={plainCount(generator.count, language)}
              glyph={generator.name === "" ? Download : WandSparkles}
              active={place === "generator" && scope.generator === value}
              onclick={() => pick({ generator: value })}
            />
          {/each}
        </NavGroup>
      {/if}
    {:else if gallery.overviewFailed && gallery.failure === null}
      <Stack align="center" padding={3}>
        <Button size="sm" onclick={() => gallery.retry()}>{t("gallery.retry")}</Button>
      </Stack>
    {/if}
    </Stack>
  {/snippet}
  {#snippet footer()}
    <Dot tone={standingTones[gallery.standing]} />
    <Stack grow minWidthCss="0">
      <Text size="sm" tone="mu" truncate>
        {standingText}
      </Text>
    </Stack>
    {#if shared}
      {#each gallery.backends as backend (backend)}
        <BrandMark name={backend} size="logo" />
      {/each}
      <Text size="xs" tone="di">{t("gallery.agentAccess")}</Text>
    {/if}
  {/snippet}
</Sidebar>
