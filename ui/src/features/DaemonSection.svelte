<script lang="ts" generics="V">
import type { Snippet } from "svelte";
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Notice, Stack, Text } from "../lib/ui";
import { type DaemonResource, sectionState } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { clockOfDay } from "../model/time";

interface Props {
  resource: DaemonResource<V>;
  loadingKey?: MessageKey;
  loading?: Snippet;
  offlineKey?: MessageKey;
  offline?: Snippet;
  staleKey?: MessageKey;
  readKey?: MessageKey;
  emptyKey?: MessageKey;
  isEmpty?: (value: V) => boolean;
  paddingCss?: string;
  lineSize?: "base" | "xs" | "sm";
  content: Snippet<[V]>;
}

let {
  resource,
  loadingKey,
  loading,
  offlineKey,
  offline,
  staleKey,
  readKey,
  emptyKey,
  isEmpty,
  paddingCss,
  lineSize = "base",
  content,
}: Props = $props();

const { language, t } = useLocale();
const value = $derived(resource.value);
const failure = $derived(resource.failure);
const readAt = $derived(resource.readAt);
const view = $derived(sectionState(resource.online, value, failure));
const stale = $derived(resource.stale);
</script>

{#snippet line(key: MessageKey)}
  {#if paddingCss !== undefined}
    <Stack {paddingCss}><Text tone="di" size={lineSize}>{t(key)}</Text></Stack>
  {:else}
    <Text tone="di" size={lineSize}>{t(key)}</Text>
  {/if}
{/snippet}

{#if stale && staleKey !== undefined}
  <Notice lead={t(staleKey)} />
{/if}
{#if readKey !== undefined && readAt !== null}
  <Text size="xs" tone="di" numeric>{t(readKey, { time: clockOfDay(readAt, language) })}</Text>
{/if}
{#if failure !== null}
  {#if paddingCss !== undefined}
    <Stack {paddingCss}>
      <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
    </Stack>
  {:else}
    <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
  {/if}
{/if}
{#if value !== null}
  {@render content(value)}
  {#if emptyKey !== undefined && isEmpty?.(value)}
    {@render line(emptyKey)}
  {/if}
{:else if view === "loading"}
  {#if loading !== undefined}
    {@render loading()}
  {:else if loadingKey !== undefined}
    {@render line(loadingKey)}
  {/if}
{:else if view === "offline"}
  {#if offline !== undefined}
    {@render offline()}
  {:else if offlineKey !== undefined}
    {@render line(offlineKey)}
  {/if}
{/if}
