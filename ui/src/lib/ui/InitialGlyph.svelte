<script lang="ts">
import { type LucideIconNode, type LucideProps, Icon as LucideShape } from "@lucide/svelte";

let props: LucideProps = $props();

const iconNode: LucideIconNode[] = [
  ["polyline", { points: "4 7 4 4 20 4 20 7" }],
  ["line", { x1: "9", x2: "15", y1: "20", y2: "20" }],
  ["line", { x1: "12", x2: "12", y1: "4", y2: "20" }],
];
</script>

<LucideShape {...props} {iconNode} />
