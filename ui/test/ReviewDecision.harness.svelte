<script lang="ts">
import { untrack } from "svelte";
import ReviewDecision from "../src/features/ReviewDecision.svelte";
import type { Language } from "../src/i18n";
import { provideLocale } from "../src/i18n/context";
import type { ReviewedHead } from "../src/model/pr";

interface Props {
  language: Language;
  head: ReviewedHead;
}

const { language, head }: Props = $props();
provideLocale(untrack(() => language));
</script>

<ReviewDecision
  agents={[]}
  {head}
  approved={false}
  busy={false}
  onreview={() => undefined}
  onchanges={() => undefined}
  onapprove={() => undefined}
/>
