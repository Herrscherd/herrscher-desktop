<script lang="ts">
import { type LucideIconNode, type LucideProps, Icon as LucideShape } from "@lucide/svelte";

let props: LucideProps = $props();

const iconNode: LucideIconNode[] = [
  ["rect", { width: "14", height: "20", x: "5", y: "2", rx: "2", ry: "2" }],
  ["path", { d: "M12 18h.01" }],
];
</script>

<LucideShape {...props} {iconNode} />
