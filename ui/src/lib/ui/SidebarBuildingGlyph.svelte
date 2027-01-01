<script lang="ts">
import { type LucideIconNode, type LucideProps, Icon as LucideShape } from "@lucide/svelte";

let props: LucideProps = $props();

const iconNode: LucideIconNode[] = [
  ["rect", { height: "20", rx: "2", width: "16", x: "4", y: "2" }],
  ["path", { d: "M9 22v-4h6v4" }],
  ["path", { d: "M8 6h.01" }],
  ["path", { d: "M16 6h.01" }],
  ["path", { d: "M12 6h.01" }],
  ["path", { d: "M12 10h.01" }],
  ["path", { d: "M12 14h.01" }],
  ["path", { d: "M16 10h.01" }],
  ["path", { d: "M16 14h.01" }],
  ["path", { d: "M8 10h.01" }],
  ["path", { d: "M8 14h.01" }],
];
</script>

<LucideShape {...props} {iconNode} />
