<script lang="ts">
import { type LucideIconNode, type LucideProps, Icon as LucideShape } from "@lucide/svelte";

let props: LucideProps = $props();

const iconNode: LucideIconNode[] = [
  ["path", { d: "M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9" }],
  ["path", { d: "M2 16h20l-1.3 2.6a1 1 0 0 1-.9.4H4.2a1 1 0 0 1-.9-.4z" }],
];
</script>

<LucideShape {...props} {iconNode} />
