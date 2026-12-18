<script lang="ts">
import { svgDataUrl } from "./svgIcon";

interface Props {
  svg: string;
  size: number;
  label?: string | undefined;
}

let { svg, size, label = "" }: Props = $props();
</script>

<img class="mark" src={svgDataUrl(svg)} width={size} height={size} alt={label} />

<style>
  .mark {
    display: block;
    flex: none;
  }
</style>
