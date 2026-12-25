<script lang="ts">
import { ChevronDown } from "./icons";

interface Props {
  open: boolean;
  size?: number;
}

let { open, size = 12 }: Props = $props();
</script>

<span class="chevron" data-open={open}>
  <ChevronDown {size} strokeWidth={1.75} aria-hidden="true" />
</span>

<style>
  .chevron {
    display: inline-flex;
    transition: transform var(--motion) ease-out;
  }

  .chevron[data-open="false"] {
    transform: rotate(-90deg);
  }
</style>
