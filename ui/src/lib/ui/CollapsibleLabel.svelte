<script lang="ts">
interface Props {
  text: string;
}

let { text }: Props = $props();
</script>

<span data-collapse-at="1">{text}</span>
