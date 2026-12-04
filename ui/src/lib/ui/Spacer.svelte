<script lang="ts">
let { grow = 1 }: { grow?: 1 | 2 } = $props();
</script>

<span class="spacer" style:flex-grow={grow} aria-hidden="true"></span>

<style>
  .spacer {
    flex: 1 1 auto;
  }
</style>
