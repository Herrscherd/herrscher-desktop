<script lang="ts">
import { useLocale } from "../i18n/context";
import { Kpi, Stack } from "../lib/ui";
import { plainCount } from "../model/galleryText";
import { globalCount, type MemoryList, recalledTodayIn } from "../model/memoryList";

interface Props {
  list: MemoryList;
  learned: number | null;
  awaiting: number | null;
}

let { list, learned, awaiting }: Props = $props();

const { language, t } = useLocale();
const globals = $derived(globalCount(list));
const recalled = $derived(recalledTodayIn(list, Date.now()));
const turns = $derived(recalled?.turns ?? null);

function figure(count: number | null): string {
  return count === null ? t("memory.kpi.unknown") : plainCount(count, language);
}
</script>

<Stack direction="row" gapCss="var(--space-12)" wrap>
  <Kpi
    dense="roomy"
    valueSize="stat"
    basisCss="var(--size-150)"
    label={t("memory.kpi.memories")}
    value={figure(list.total)}
    hint={globals === null ? undefined : t("memory.kpi.globals", { count: plainCount(globals, language) })}
  />
  <Kpi
    dense="roomy"
    valueSize="stat"
    basisCss="var(--size-150)"
    label={t("memory.kpi.recalledToday")}
    value={figure(recalled?.memories ?? null)}
    hint={turns === null ? undefined : t(turns === 1 ? "memory.kpi.turns.one" : "memory.kpi.turns.many", { count: plainCount(turns, language) })}
  />
  <Kpi
    dense="roomy"
    valueSize="stat"
    basisCss="var(--size-150)"
    label={t("memory.kpi.skills")}
    value={figure(learned)}
    hint={awaiting === null || awaiting === 0 ? undefined : t("memory.kpi.awaiting", { count: awaiting })}
  />
</Stack>
