<script lang="ts">
import { type LucideIconNode, type LucideProps, Icon as LucideShape } from "@lucide/svelte";

let props: LucideProps = $props();

const iconNode: LucideIconNode[] = [
  ["path", { d: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" }],
  ["path", { d: "M13 8H7" }],
  ["path", { d: "M17 12H7" }],
];
</script>

<LucideShape {...props} {iconNode} />
