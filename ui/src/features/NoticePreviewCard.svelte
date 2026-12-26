<script lang="ts">
import { useLocale } from "../i18n/context";
import { Bot, Card, DesktopPreview, Segmented, Stack, Text } from "../lib/ui";

const samples = ["approval", "turn", "failure"] as const;
type Sample = (typeof samples)[number];

const { t } = useLocale();
const actionsOf = $derived<Record<Sample, readonly string[]>>({
  approval: [t("approval.allow"), t("approval.deny")],
  turn: [t("notifications.review"), t("notifications.open")],
  failure: [t("notifications.open")],
});
let sample = $state<Sample>("approval");
const title = $derived(t(`notices.preview.${sample}.title`));
const body = $derived(t(`notices.preview.${sample}.body`));
const options = $derived(samples.map((value) => ({ value, label: t(`notices.preview.${value}`) })));
</script>

<Card column grow fid="notice-preview" paddingCss="var(--space-14) var(--space-16)" gapCss="var(--space-10)">
  <Stack direction="row" align="center" gapCss="var(--space-8)">
    <Text size="xs" weight={500} tone="di" grow>{t("notices.preview.label")}</Text>
    <Segmented label={t("notices.preview.choose")} {options} value={sample} onselect={(value) => { sample = value; }} />
  </Stack>
  <DesktopPreview
    label={`${title}. ${body}`}
    glyph={Bot}
    source="herrscher"
    time={t("notices.preview.now")}
    {title}
    {body}
    actions={actionsOf[sample]}
  />
  <Text as="p" fontSize="var(--fs-11-5)" lineHeight="1.5" tone="di">{t(`notices.preview.${sample}.hint`)}</Text>
</Card>
