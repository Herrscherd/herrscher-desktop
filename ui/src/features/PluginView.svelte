<script lang="ts">
import { useLocale } from "../i18n/context";
import { DashedNote, Pane, Text } from "../lib/ui";

interface Props {
  title: string;
}

let { title }: Props = $props();

const { t } = useLocale();
</script>

<Pane label={title}>
  {#snippet header()}
    <Text as="h2" size="md" weight={600}>{title}</Text>
  {/snippet}
  <DashedNote>{t("plugin.view.pending")}</DashedNote>
</Pane>
