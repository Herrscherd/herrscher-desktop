<script lang="ts">
import { useLocale } from "../i18n/context";
import { EmptyState, LoaderCircle } from "../lib/ui";

interface Props {
  starting: boolean;
}

let { starting }: Props = $props();

const { t } = useLocale();
</script>

<EmptyState glyph={LoaderCircle} spin title={starting ? t("daemon.starting") : t("daemon.checking")} />
