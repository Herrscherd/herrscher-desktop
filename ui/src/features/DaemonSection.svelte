<script lang="ts" generics="V">
import { type Snippet, untrack } from "svelte";
import type { MessageKey } from "../i18n";
import { useLocale } from "../i18n/context";
import { Notice, Stack, Text } from "../lib/ui";
import { type DaemonResource, isStale, sectionState } from "../model/daemonResource.svelte";
import { failureDetail, failureLead } from "../model/failure";
import { clockOfDay } from "../model/time";

interface Props {
  resource: DaemonResource<V>;
  daemonOnline: boolean;
  loadingKey?: MessageKey;
  loading?: Snippet;
  offlineKey?: MessageKey;
  staleKey?: MessageKey;
  readKey?: MessageKey;
  emptyKey?: MessageKey;
  isEmpty?: (value: V) => boolean;
  inset?: boolean;
  content: Snippet<[V]>;
}

let {
  resource,
  daemonOnline,
  loadingKey,
  loading,
  offlineKey,
  staleKey,
  readKey,
  emptyKey,
  isEmpty,
  inset = false,
  content,
}: Props = $props();

const { language, t } = useLocale();
const value = $derived(resource.value);
const failure = $derived(resource.failure);
const readAt = $derived(resource.readAt);
const view = $derived(sectionState(daemonOnline, value, failure));
const stale = $derived(isStale(daemonOnline, readAt));

$effect(() => {
  if (daemonOnline) {
    untrack(() => {
      void resource.reload();
    });
  }
});
</script>

{#snippet padded(children: Snippet)}
  {#if inset}
    <Stack paddingCss="var(--space-12) var(--space-14)">{@render children()}</Stack>
  {:else}
    {@render children()}
  {/if}
{/snippet}

{#snippet line(key: MessageKey)}
  {#if inset}
    <Stack paddingCss="var(--space-12) var(--space-14)"><Text tone="di">{t(key)}</Text></Stack>
  {:else}
    <Text tone="di">{t(key)}</Text>
  {/if}
{/snippet}

{#if stale && staleKey !== undefined}
  <Notice lead={t(staleKey)} />
{/if}
{#if readKey !== undefined && readAt !== null}
  <Text size="xs" tone="di" numeric>{t(readKey, { time: clockOfDay(readAt, language) })}</Text>
{/if}
{#if failure !== null}
  {#if inset}
    <Stack paddingCss="var(--space-12) var(--space-14)">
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
    {@render padded(loading)}
  {:else if loadingKey !== undefined}
    {@render line(loadingKey)}
  {/if}
{:else if view === "offline"}
  {#if offlineKey !== undefined}
    {@render line(offlineKey)}
  {/if}
{/if}
