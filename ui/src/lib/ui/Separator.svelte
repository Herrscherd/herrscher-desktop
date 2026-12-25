<script lang="ts">
import type { Fidable } from "./fid";

interface Props extends Fidable {
  orientation?: "horizontal" | "vertical";
  length?: number;
  strong?: boolean;
}

let { fid = undefined, orientation = "horizontal", length = undefined, strong = false }: Props = $props();
</script>

<hr
  class="separator"
  class:strong
  class:sized={orientation === "vertical" && length !== undefined}
  data-orientation={orientation}
  aria-orientation={orientation}
  data-fid={fid}
  style:height={orientation === "vertical" && length !== undefined ? `${length}px` : undefined}
/>

<style>
  .separator {
    margin: 0;
    border: 0;
    flex: none;
    color: inherit;
    background: var(--line);
  }

  .separator[data-orientation="horizontal"] {
    height: 1px;
    width: 100%;
  }

  .separator[data-orientation="vertical"] {
    width: 1px;
    align-self: stretch;
  }

  .separator.sized {
    align-self: center;
  }

  .separator.strong {
    background: var(--line2);
  }
</style>
