<script lang="ts">
import type { Snippet } from "svelte";
import { Card, Stack } from "../lib/ui";
import type { HealthCheck } from "../model/health";
import HealthCheckRow from "./HealthCheckRow.svelte";

interface Props {
  checks: readonly HealthCheck[];
  header?: Snippet | undefined;
}

let { checks, header = undefined }: Props = $props();
</script>

<Card bare {header}>
  {#each checks as check, index (`${check.name}:${check.account}`)}
    <Stack divided={index > 0}>
      <HealthCheckRow {check} />
    </Stack>
  {/each}
</Card>
