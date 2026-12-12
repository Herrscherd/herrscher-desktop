<script lang="ts">
interface Props {
  text: string;
}

let { text }: Props = $props();
</script>

<span class="collapsible">{text}</span>

<style>
  @container (max-width: 680px) {
    .collapsible {
      display: none;
    }
  }
</style>
