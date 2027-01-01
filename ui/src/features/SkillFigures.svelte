<script lang="ts">
import { useLocale } from "../i18n/context";
import { BookOpen, ChartColumn, Kpi, Stack, TriangleAlert } from "../lib/ui";
import { compactCount } from "../model/mcpServers";
import { countedClauses, type LibraryFigures } from "../model/skillView";

interface Props {
  figures: LibraryFigures;
  menuTokens: number | null;
}

let { figures, menuTokens }: Props = $props();

const { language, t } = useLocale();
const shares = $derived(
  countedClauses(
    [
      ["skills.figures.org", figures.org],
      ["skills.figures.project", figures.project],
      ["skills.figures.mine", figures.mine],
      ["skills.figures.others", figures.others],
      ["skills.figures.learned", figures.learned],
      ["skills.figures.installed", figures.installed],
    ],
    language,
    t,
  ),
);
const reviews = $derived(
  countedClauses(
    [
      ["skills.figures.proposals", figures.proposals],
      ["skills.figures.unapproved", figures.unapproved],
      ["skills.figures.diverged", figures.diverged],
    ],
    language,
    t,
  ),
);
</script>

<Stack direction="row" gap={3} wrap fid="skill-figures">
  <Kpi
    label={t("skills.stat.total")}
    value={figures.total}
    hint={shares || t("skills.figures.empty")}
    glyph={BookOpen}
    glyphTone="sage"
    valueSize="figure"
    labelGap
    wrapHint
    basisCss="var(--size-200)"
  />
  <Kpi
    label={t("skills.stat.review")}
    value={figures.proposals + figures.unapproved + figures.diverged}
    hint={reviews || t("skills.figures.settled")}
    glyph={TriangleAlert}
    glyphTone="amber"
    valueSize="figure"
    labelGap
    wrapHint
    basisCss="var(--size-200)"
  />
  <Kpi
    label={t("skills.stat.menu")}
    value={menuTokens === null ? t("mcp.figures.weightUnknown") : compactCount(language, menuTokens, t)}
    hint={t(menuTokens === null ? "skills.figures.menuUnread" : "skills.figures.menu")}
    glyph={ChartColumn}
    glyphTone="plain"
    valueSize="figure"
    labelGap
    wrapHint
    basisCss="var(--size-200)"
  />
</Stack>
