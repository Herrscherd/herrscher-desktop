<script lang="ts">
interface Props {
  text: string;
  collapseAt?: 1 | 2 | 3;
}

let { text, collapseAt = 1 }: Props = $props();
</script>

<span data-collapse-at={collapseAt}>{text}</span>
