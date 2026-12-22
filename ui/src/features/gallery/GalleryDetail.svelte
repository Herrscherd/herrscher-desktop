<script lang="ts">
import { tick } from "svelte";
import { useLocale } from "../../i18n/context";
import {
  Bot,
  Button,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Form,
  Icon,
  IconButton,
  type IconGlyph,
  PanelFact,
  PanelLine,
  PanelSection,
  PixelStage,
  Plus,
  Popover,
  Rating,
  ScanEye,
  Segmented,
  SidePanel,
  Spacer,
  Stack,
  TagChip,
  Text,
  TextField,
  type Tone,
  UserRound,
  useLayer,
  VerdictDot,
  WandSparkles,
  X,
} from "../../lib/ui";
import { type BankEntry, type Decision, decisions, type EntryDetail, toggledVerdict } from "../../model/gallery";
import type { Gallery } from "../../model/gallery.svelte";
import { imageFacts, type JournalMark, journalLines, noteAuthor, shortHash } from "../../model/galleryText";

interface Props {
  gallery: Gallery;
  detail: EntryDetail;
  among: readonly BankEntry[];
  overlay: boolean;
  proposed?: Decision | undefined;
}

let { gallery, detail, among, overlay, proposed = undefined }: Props = $props();

const { t, language } = useLocale();
const nearShown = 4;
let tagging = $state(false);
let tag = $state("");
let copied = $state("");
let tagOpener = $state<HTMLButtonElement>();

const entry = $derived(detail.entry);
const annotates = $derived(proposed === undefined && gallery.offers("annotate"));
const verdict = $derived(proposed ?? gallery.statusOf(entry));
const author = $derived(noteAuthor(detail.journal));
const lines = $derived(journalLines(entry, detail.journal, language, t));
const previous = $derived(gallery.neighbour(among, -1));
const next = $derived(gallery.neighbour(among, 1));
const generated = $derived(entry.generator !== "" || entry.prompt !== "" || entry.seed !== null);

const marks: Record<JournalMark, { glyph: IconGlyph; tone: Tone }> = {
  person: { glyph: UserRound, tone: "mu" },
  agent: { glyph: Bot, tone: "agent" },
  generated: { glyph: WandSparkles, tone: "mu" },
  imported: { glyph: Download, tone: "mu" },
};

useLayer(() => true, {
  dismiss: () => {
    gallery.closeDetail();
    return true;
  },
});

function go(to: BankEntry | null) {
  if (to !== null) {
    void gallery.show(to.id);
  }
}

async function copyHash() {
  try {
    await navigator.clipboard.writeText(entry.image.hash);
    copied = entry.image.hash;
  } catch {
    copied = "";
  }
}

async function addTag() {
  if (await gallery.annotate(entry, { tag: tag.trim() })) {
    tag = "";
    tagging = false;
  }
}

async function removeTag(known: string) {
  await gallery.annotate(entry, { untag: known });
  await tick();
  if (document.activeElement === document.body) {
    tagOpener?.focus();
  }
}

function decide(picked: Decision) {
  if (proposed === undefined) {
    void gallery.annotate(entry, { status: toggledVerdict(verdict, picked) });
  } else {
    gallery.revise(entry.id, picked);
  }
}
</script>

<SidePanel label={entry.name} {overlay} flush>
  {#snippet header()}
    <Stack grow minWidthCss="0">
      <Text tone="fg" size="md" mono truncate>{entry.name}</Text>
    </Stack>
    <IconButton glyph={ChevronLeft} size="sm" glyphSize={14} label={t("gallery.previous")} disabled={previous === null} onclick={() => go(previous)} />
    <IconButton glyph={ChevronRight} size="sm" glyphSize={14} label={t("gallery.next")} disabled={next === null} onclick={() => go(next)} />
    <IconButton glyph={X} size="sm" glyphSize={14} label={t("gallery.close")} onclick={() => gallery.closeDetail()} />
  {/snippet}
  <PanelSection first fid="fiche-apercu">
    <PixelStage src={gallery.images[entry.image.hash]} alt={entry.note === "" ? entry.name : entry.note} natural={entry.image} frame="panel" />
    <Stack direction="row" align="center" gap={2} marginCss="var(--space-8) 0 0">
      <Text size="xs" tone="di" mono title={entry.image.hash}>{t("gallery.hash", { hash: shortHash(entry.image.hash) })}</Text>
      <IconButton glyph={Copy} size="sm" glyphSize={11} label={copied === entry.image.hash ? t("gallery.hashCopied") : t("gallery.copyHash")} onclick={copyHash} />
      <Spacer />
      <Text size="xs" tone="di">{imageFacts(entry, language, t)}</Text>
    </Stack>
  </PanelSection>
  <PanelSection fid="fiche-verdict">
    <Stack direction="row" align="center" gap={2} wrap>
      {#if annotates || proposed !== undefined}
        <Segmented
          label={t("gallery.verdict")}
          options={decisions.map((decision) => ({ value: decision, label: t(`gallery.decide.${decision}`), verdict: decision }))}
          value={verdict === "unreviewed" ? undefined : verdict}
          onselect={decide}
        />
      {:else}
        <VerdictDot {verdict} />
        <Text size="sm" tone="mu">{t(`gallery.judged.${verdict}`)}</Text>
      {/if}
      <Spacer />
      <Rating
        label={t("gallery.rating")}
        starLabel={(count) => t(count === 1 ? "gallery.star.one" : "gallery.star.many", { count })}
        value={gallery.ratingOf(entry)}
        disabled={!annotates}
        onrate={(rating) => gallery.annotate(entry, { rating })}
      />
    </Stack>
    {#if annotates || entry.tags.length > 0}
    <Stack direction="row" align="center" gap={1} wrap marginCss="var(--space-8) 0 0">
      {#each entry.tags as known (known)}
        <TagChip
          tag={known}
          label={annotates ? t("gallery.removeTag", { tag: known }) : known}
          onclick={annotates ? () => removeTag(known) : undefined}
        />
      {/each}
      {#if annotates}
      <Popover open={tagging} label={t("gallery.addTag")} width={220} fixed padded hugging onclose={() => (tagging = false)}>
        {#snippet trigger()}
          <IconButton bind:element={tagOpener} glyph={Plus} size="sm" glyphSize={12} label={t("gallery.addTag")} expanded={tagging} onclick={() => (tagging = !tagging)} />
        {/snippet}
        <Form onsubmit={addTag}>
        <Stack gap={2} paddingCss="var(--space-6) var(--space-14) var(--space-10)">
          <TextField bind:value={tag} label={t("gallery.addTag")} placeholder={t("gallery.tagExample")} focusOnMount />
          <Stack direction="row" justify="end">
            <Button variant="primary" size="sm" type="submit" disabled={tag.trim() === ""}>{t("gallery.addTag")}</Button>
          </Stack>
        </Stack>
        </Form>
      </Popover>
      {/if}
    </Stack>
    {/if}
  </PanelSection>
  {#if entry.note !== ""}
    <PanelSection fid="fiche-note">
      <Stack direction="row" align="center" gap={2} marginCss="0 0 var(--space-4)">
        {#if author?.agent}
          <Icon glyph={ScanEye} size={13} tone="agent-soft" />
          <Stack grow>
            <Text size="xs" tone="agent-soft" weight={500}>{t("gallery.seenBy", { agent: author.name })}</Text>
          </Stack>
        {:else}
          <Stack grow>
            <Text size="xs" tone="di" weight={500}>{t("gallery.note")}</Text>
          </Stack>
        {/if}
        {#if author !== null && author.via !== ""}
          <Text size="xs" tone="di">{author.via}</Text>
        {/if}
      </Stack>
      <Text as="p" size="sm" tone="tx" lineHeight="1.5" wrap="words">{entry.note}</Text>
    </PanelSection>
  {/if}
  {#if generated}
    <PanelSection title={t("gallery.generation")} fid="fiche-generation">
      {#if entry.generator !== ""}
        <PanelFact label={t("gallery.generator")}>
          <Stack direction="row" align="center" gap={1}>
            <Icon glyph={WandSparkles} size={12} />
            <Text size="sm" tone="mu">{entry.model === "" ? entry.generator : `${entry.generator}, ${entry.model}`}</Text>
          </Stack>
        </PanelFact>
      {/if}
      {#if entry.prompt !== ""}
        <PanelFact label={t("gallery.prompt")}><Text size="sm" tone="title" wrap="words">{entry.prompt}</Text></PanelFact>
      {/if}
      {#if entry.seed !== null}
        <PanelFact label={t("gallery.seed")}>
          <Text size="sm" tone="mu"><Text size="sm" tone="mu" mono numeric>{entry.seed}</Text>{entry.size === 0 ? "" : t("gallery.size", { size: entry.size })}</Text>
        </PanelFact>
      {/if}
    </PanelSection>
  {/if}
  {#if detail.near.length > 0}
    <PanelSection title={t("gallery.near")} fid="fiche-proches">
      <Stack direction="row" align="center" gap={2}>
        {#each detail.near.slice(0, nearShown) as near (near.id)}
          <PixelStage src={gallery.images[near.image.hash]} alt={near.name} natural={near.image} frame="thumb" />
        {/each}
        <Text size="xs" tone="di" paddingCss="0 0 0 var(--space-2)">{t("gallery.samePrompt")}</Text>
      </Stack>
    </PanelSection>
  {/if}
  {#if lines.length > 0}
    <PanelSection title={t("gallery.journal")} fid="fiche-journal">
      {#each lines as line (line.key)}
        <PanelLine kind="journal" glyph={marks[line.mark].glyph} tone={marks[line.mark].tone} end={line.time}>{line.text}</PanelLine>
      {/each}
    </PanelSection>
  {/if}
</SidePanel>
