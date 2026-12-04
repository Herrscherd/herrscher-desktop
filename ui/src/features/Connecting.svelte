<script lang="ts">
import { useLocale } from "../i18n/context";
import { EmptyState, LoaderCircle } from "../lib/ui";

const { t } = useLocale();
</script>

<EmptyState glyph={LoaderCircle} spin title={t("daemon.checking")} />
