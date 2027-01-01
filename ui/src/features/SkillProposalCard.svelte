<script lang="ts">
import { joinedClauses } from "../i18n";
import { useLocale } from "../i18n/context";
import { Button, Card, DiffView, Icon, ImportGlyph, Stack, Text } from "../lib/ui";
import { countedText } from "../model/mcpServers";
import { diffPreview, diffSize, patchLines, type SkillChange, type SkillProposal } from "../model/skillProposals";
import { versionText } from "../model/skillView";
import SettingsRefusal from "./SettingsRefusal.svelte";

interface Props {
  proposal: SkillProposal;
  change: SkillChange | null;
  current: number | null;
  frozen: boolean;
  refusal: string | null;
  onrefuse: () => void;
  onaccept: (shown: number) => void;
  ondiff: () => void;
}

let { proposal, change, current, frozen, refusal, onrefuse, onaccept, ondiff }: Props = $props();

const { language, t } = useLocale();
const shown = $derived(change?.current ?? current);
const next = $derived(shown === null ? null : shown + 1);
const title = $derived.by(() => {
  const author = proposal.author;
  const from = proposal.session === "" ? "" : t("skills.proposal.session", { session: proposal.session });
  const proposed =
    next === null ? t("skills.proposal.unversioned", { author }) : t("skills.proposal.title", { version: versionText(next, t), author });
  return joinedClauses([proposed, from], t);
});
const preview = $derived(change === null ? null : diffPreview(change.files));
const size = $derived(change === null ? null : diffSize(change.files));
const verified = $derived(
  change === null || change.checks.length === 0
    ? ""
    : t("skills.proposal.verified", { checks: joinedClauses(change.checks.map((check) => t(`skills.check.${check}`)), t) }),
);
const summary = $derived.by(() => {
  if (size === null) {
    return "";
  }
  const files = countedText("skills.diff.files", size.files, language, t);
  const counts = t(size.partial ? "skills.diff.partial" : "skills.diff.size", { files, added: size.added, removed: size.removed });
  return verified === "" ? counts : `${counts} · ${verified}`;
});
</script>

<Card bare clip tone="warn" fid="skill-proposal" label={title}>
  <Stack direction="row" gap={3} align="center" paddingCss="var(--space-12) var(--space-14)" wrap>
    <Icon glyph={ImportGlyph} size={18} tone="warn" />
    <Stack direction="column" grow gapCss="var(--space-2)" basisCss="var(--size-300)">
      <Text size="base" weight={500} tone="fg" wrap="words">{title}</Text>
      <Text size="sm" tone="mu" lineHeight="1.45" wrap="words">{shown === null ? t("skills.proposal.waiting") : t("skills.proposal.why", { version: versionText(shown, t) })}</Text>
      {#if proposal.note !== ""}
        <Text size="sm" tone="tx" wrap="words">{proposal.note}</Text>
      {/if}
    </Stack>
    <Button variant="outline" size="sm" disabled={frozen} onclick={onrefuse}>{t("skills.proposal.refuse")}</Button>
    <Button variant="primary" size="sm" disabled={frozen || change?.current == null} onclick={() => { if (change?.current != null) { onaccept(change.current); } }}>{next === null ? t("skills.proposal.accept") : t("skills.proposal.acceptVersion", { version: versionText(next, t) })}</Button>
  </Stack>
  {#if preview !== null}
    <Stack direction="column" divided>
      <DiffView
        variant="excerpt"
        lines={patchLines(preview, preview.section === "" ? t("skills.diff.head", { file: preview.file }) : t("skills.diff.headSection", { file: preview.file, section: preview.section }), t("skills.diff.gap"))}
      />
    </Stack>
  {/if}
  {#if summary !== ""}
    <Stack direction="row" gap={2} align="center" minHeight="var(--space-32)" paddingCss="var(--space-4) var(--space-14)" divided>
      <Text size="caption" tone="di" grow>{summary}</Text>
      <Button variant="plain" size="sm" onclick={ondiff}><Text size="caption" tone="title" wrap="nowrap">{t("skills.diff.open")}</Text></Button>
    </Stack>
  {/if}
  <SettingsRefusal {refusal} />
</Card>
