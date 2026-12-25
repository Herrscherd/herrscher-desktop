<script lang="ts">
interface Props {
  text: string;
  color: string;
  tint: string;
}

let { text, color, tint }: Props = $props();
</script>

<span class="mention" style:color style:background={tint}>{text}</span>

<style>
  .mention {
    padding: 0 var(--space-3);
    border-radius: 4px;
    font-weight: 500;
  }
</style>
