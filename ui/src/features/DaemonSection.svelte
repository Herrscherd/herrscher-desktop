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
  emptyReplacesContent?: boolean;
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
  emptyReplacesContent = false,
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
const staleLead = $derived(stale && staleKey !== undefined ? t(staleKey) : null);
const readLine = $derived(readKey !== undefined && readAt !== null ? t(readKey, { time: clockOfDay(readAt, language) }) : null);
</script>

{#snippet framed(body: Snippet)}
  {#if paddingCss !== undefined}
    <Stack {paddingCss}>{@render body()}</Stack>
  {:else}
    {@render body()}
  {/if}
{/snippet}

{#snippet line(key: MessageKey)}
  {#snippet text()}
    <Text tone="di" size={lineSize}>{t(key)}</Text>
  {/snippet}
  {@render framed(text)}
{/snippet}

{#snippet staleNotice()}
  {#if staleLead !== null}
    <Notice lead={staleLead} />
  {/if}
{/snippet}

{#snippet readNotice()}
  {#if readLine !== null}
    <Text size="xs" tone="di" numeric>{readLine}</Text>
  {/if}
{/snippet}

{#snippet failureNotice()}
  {#if failure !== null}
    <Notice lead={failureLead(failure, t)} detail={failureDetail(failure, t)} />
  {/if}
{/snippet}

{#if staleLead !== null}
  {@render framed(staleNotice)}
{/if}
{#if readLine !== null}
  {@render framed(readNotice)}
{/if}
{#if failure !== null}
  {@render framed(failureNotice)}
{/if}
{#if value !== null}
  {#if !(emptyReplacesContent && isEmpty?.(value))}
    {@render content(value)}
  {/if}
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
