<script lang="ts">
import { type LucideIconNode, type LucideProps, Icon as LucideShape } from "@lucide/svelte";

let props: LucideProps = $props();

const iconNode: LucideIconNode[] = [
  ["circle", { cx: "12", cy: "12", r: "10" }],
  ["path", { d: "m9 12 2 2 4-4" }],
];
</script>

<LucideShape {...props} {iconNode} />
