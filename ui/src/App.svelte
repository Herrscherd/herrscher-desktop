<script lang="ts">
import { onMount } from "svelte";
import { type Failure, runCommand } from "./daemon";
import { detectLanguage, type MessageKey, translator } from "./i18n";

type Connection =
  | { state: "checking" }
  | { state: "online"; text: string }
  | { state: "offline"; failure: Failure };

const language = detectLanguage(navigator.languages);
const t = translator(language);

let connection = $state<Connection>({ state: "checking" });

const title = $derived<MessageKey>(`daemon.${connection.state}`);

async function check() {
  connection = { state: "checking" };
  const outcome = await runCommand(["session", "list"], language);
  if (outcome.ok) {
    const reply = outcome.reply;
    connection = { state: "online", text: reply.kind === "done" ? reply.text : reply.reason };
  } else {
    connection = { state: "offline", failure: outcome.failure };
  }
}

onMount(() => {
  void check();
});
</script>

<div class="shell">
  <aside class="sidebar">
    <div class="brand">{t("app.name")}</div>
  </aside>
  <main class="main">
    <section class="status" aria-live="polite">
      <span class="status-dot" data-state={connection.state}></span>
      <div class="status-text">
        <span class="status-title">{t(title)}</span>
        {#if connection.state === "online"}
          <span class="status-detail">{connection.text}</span>
        {:else if connection.state === "offline"}
          <span class="status-detail">{t(`failure.${connection.failure.code}`)}</span>
        {/if}
      </div>
      {#if connection.state === "offline"}
        <button type="button" class="button" onclick={check}>{t("daemon.retry")}</button>
      {/if}
    </section>
  </main>
</div>
