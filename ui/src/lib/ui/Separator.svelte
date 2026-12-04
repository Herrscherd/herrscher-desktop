<script lang="ts">
interface Props {
  orientation?: "horizontal" | "vertical";
}

let { orientation = "horizontal" }: Props = $props();
</script>

<hr class="separator" data-orientation={orientation} aria-orientation={orientation} />

<style>
  .separator {
    margin: 0;
    border: 0;
    flex: none;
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
</style>
