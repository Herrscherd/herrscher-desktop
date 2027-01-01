<script lang="ts">
import { type LucideIconNode, type LucideProps, Icon as LucideShape } from "@lucide/svelte";

let props: LucideProps = $props();

const iconNode: LucideIconNode[] = [
  ["rect", { height: "14", rx: "2", width: "20", x: "2", y: "5" }],
  ["path", { d: "M2 10h20" }],
];
</script>

<LucideShape {...props} {iconNode} />
