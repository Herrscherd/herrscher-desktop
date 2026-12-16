<script lang="ts">
import { svgDataUrl } from "./svgIcon";

interface Props {
  svg: string;
  size: number;
}

let { svg, size }: Props = $props();
</script>

<img class="mark" src={svgDataUrl(svg)} width={size} height={size} alt="" />

<style>
  .mark {
    display: block;
    flex: none;
  }
</style>
