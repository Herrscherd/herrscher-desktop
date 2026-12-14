<script lang="ts">
let { grow = 1, width }: { grow?: 1 | 2; width?: number | undefined } = $props();
</script>

<span
  class="spacer"
  style:flex-grow={width === undefined ? grow : 0}
  style:flex-basis={width === undefined ? undefined : `${width}px`}
  aria-hidden="true"
></span>

<style>
  .spacer {
    flex: 1 1 auto;
  }
</style>
