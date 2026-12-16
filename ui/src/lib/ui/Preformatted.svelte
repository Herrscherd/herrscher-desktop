<script lang="ts">
interface Props {
  text: string;
}

let { text }: Props = $props();
</script>

<pre class="pre">{text}</pre>

<style>
  .pre {
    margin: 0;
    max-height: 160px;
    overflow: auto;
    font-family: var(--mono);
    font-size: var(--fs-11-5);
    line-height: 1.5;
    color: var(--tx);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
</style>
