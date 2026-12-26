<script lang="ts">
import type { Snippet } from "svelte";
import { LogoTile, Stack } from "../lib/ui";
import BrandMark from "./BrandMark.svelte";

interface Props {
  gateway: string;
  title: Snippet;
  note?: Snippet | undefined;
  children: Snippet;
}

let { gateway, title, note = undefined, children }: Props = $props();
</script>

<Stack direction="row" align="center" gap={2} minHeight="var(--size-36)">
  <LogoTile size={26}><BrandMark name={gateway} size="mini" /></LogoTile>
  <Stack direction="column" grow>
    {@render title()}
    {@render note?.()}
  </Stack>
  {@render children()}
</Stack>
