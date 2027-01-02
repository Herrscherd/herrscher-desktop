<script lang="ts">
import { useLocale } from "../i18n/context";
import { Button, Card, CornerUpLeft, Split, Stack, Text, TintTile } from "../lib/ui";
import { principalPaint } from "../model/channel";
import { capitalized } from "../model/format";
import type { ToolAccess } from "../protocol/types";
import { toolAccessWords } from "./status";

interface Props {
  name: string;
  launcher: string;
  title: string;
  access: ToolAccess | null;
  color: string | undefined;
  blocked?: string | undefined;
  onopen: () => void;
}

let { name, launcher, title, access, color, blocked = undefined, onopen }: Props = $props();
const { t } = useLocale();
const launched = $derived(t("lineage.launchedFrom", { agent: launcher, title }));
const hint = $derived(
  access === null
    ? t("lineage.hint", { name, launcher })
    : t("lineage.hintWithAccess", { access: capitalized(t(toolAccessWords[access])), name, launcher }),
);
</script>

<Stack marginCss="var(--space-16) 0 var(--space-6)">
  <Card row paddingCss="var(--space-10) var(--space-12)" gapCss="var(--space-12)" fid="lignee-lancement">
      <TintTile glyph={Split} color={color ?? principalPaint.color} />
      <Stack direction="column" grow gapCss="normal" minWidthCss="0">
        <Text size="sm" fontSize="var(--fs-12-5)" lineHeight="1.35" weight={500} tone="fg" truncate title={launched}>{launched}</Text>
        <Text size="xs" fontSize="var(--fs-11-5)" lineHeight="1.35" tone="di" truncate title={hint}>{hint}</Text>
      </Stack>
      <Button variant="outline" size="sm" icon={CornerUpLeft} iconSize={13} {blocked} onclick={onopen}>{t("lineage.back")}</Button>
  </Card>
</Stack>
