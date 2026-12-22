<script lang="ts">
import type { VerdictTone } from "./tone";

interface Props {
  verdict: VerdictTone;
  halo?: boolean;
}

let { verdict, halo = false }: Props = $props();
</script>

<span class="verdict" class:halo data-verdict={verdict} aria-hidden="true"></span>

<style>
  .verdict {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex: none;
    display: inline-block;
    background: var(--bank-unreviewed);
  }

  .verdict.halo {
    box-shadow: 0 0 0 2px var(--bank-stage);
  }

  .verdict[data-verdict="keep"] {
    background: var(--bank-keep);
  }

  .verdict[data-verdict="maybe"] {
    background: var(--bank-maybe);
  }

  .verdict[data-verdict="reject"] {
    background: var(--bank-reject);
  }
</style>
