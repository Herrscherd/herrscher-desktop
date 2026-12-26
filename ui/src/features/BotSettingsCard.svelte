<script lang="ts">
import { joinedNames } from "../i18n";
import { useLocale } from "../i18n/context";
import { Button, Card, ChoiceChip, MessageCircleReply, Select, SettingRow, Stack, Text, TextArea, TextField } from "../lib/ui";
import type { AccountLogin } from "../model/accountIdentity";
import { type AgentEdit, type AgentWriteFailure, budgetInput, refusalMessage, saveAgentEdits } from "../model/agentFields";
import { replyLabel, replyRules } from "../model/agentProfile";
import type { AgentStudio } from "../model/agentStudio";
import { type AgentWrite, writeAgent } from "../model/agentWrite";
import { botEngines, currentEngine, engineEdits } from "../model/botEngine";
import { type Ability, type Audience, abilities, audiences, type BotRules, botKey, botName, botRulesCall, type ListedBot, parseDaily, parseHourly, toggled } from "../model/botList";
import { formatDollars, parseCapInput } from "../model/format";
import { type ModelOption, modelLabelOf } from "../model/models";
import BrandMark from "./BrandMark.svelte";
import SettingsSection from "./SettingsSection.svelte";

interface Props {
  bot: ListedBot;
  gateway: string;
  studio: AgentStudio;
  models: readonly ModelOption[];
  logins: readonly AccountLogin[];
  daemonOnline: boolean;
  onsaved: () => Promise<void>;
  ontry: () => void;
}

let { bot, gateway, studio, models, logins, daemonOnline, onsaved, ontry }: Props = $props();

type Field = "persona" | "hourly" | "daily" | "budget";

const { language, t } = useLocale();
let drafts = $state<Partial<Record<Field, string>>>({});
let refusal = $state<string | null>(null);
let writes: Promise<boolean> = Promise.resolve(true);

const title = $derived(t("bots.detail.title", { name: botName(bot), gateway }));
const saved = $derived<Record<Field, string>>({
  persona: bot.persona,
  hourly: bot.hourly === null ? "" : t("bots.limits.hourly", { count: String(bot.hourly) }),
  daily: bot.daily === null ? "" : t("bots.limits.daily", { cost: formatDollars(bot.daily) }),
  budget: bot.profile === null ? "" : budgetInput(bot.profile),
});
const shown = $derived({ ...saved, ...drafts });
const engine = $derived(currentEngine(bot));
const engines = $derived(botEngines(bot, models, logins));
const modelName = (model: string): string => modelLabelOf(models, bot.vendor, model) || t("bots.detail.empty");
const engineOptions = $derived(engines.map(({ value, model, account }) => ({ value, label: [modelName(model), account].filter((part) => part !== "").join(" · ") })));
const replyOptions = $derived(replyRules.map((rule) => ({ value: rule, label: replyLabel(rule, t) })));
const audienceHint = $derived(bot.roles.length === 0 ? t("bots.detail.replyHint") : t("bots.detail.replyRoles", { roles: t(bot.roles.length === 1 ? "bots.role.one" : "bots.role.many", { roles: joinedNames(bot.roles, language) }) }));
const budgetProblem = $derived(parseCapInput(shown.budget) === null ? t("agents.problem.budget") : undefined);
const limitProblem = $derived.by(() => {
  if (shown.hourly !== saved.hourly && parseHourly(shown.hourly) === null) {
    return t("bots.problem.hourly");
  }
  return shown.daily !== saved.daily && parseDaily(shown.daily) === null ? t("bots.problem.daily") : undefined;
});

const audienceLabels = { mentions: "bots.audience.mentions", replies: "bots.audience.replies", private: "bots.audience.private" } as const satisfies Record<Audience, string>;
const abilityLabels = { code: "bots.ability.code", memory: "bots.ability.memory", session: "bots.ability.session" } as const satisfies Record<Ability, string>;

function settle(send: () => Promise<AgentWrite | AgentWriteFailure>): Promise<boolean> {
  const settled = writes.then(async () => {
    refusal = null;
    const outcome = await send();
    if (!outcome.ok) {
      refusal = refusalMessage(outcome, t);
      return false;
    }
    await onsaved();
    return true;
  });
  writes = settled;
  return settled;
}

function saveEdits(edits: AgentEdit[]): Promise<boolean> {
  const { agent } = bot;
  return settle(() => saveAgentEdits(agent, edits, language));
}

async function saveRules(rulesOf: (current: ListedBot) => BotRules): Promise<boolean> {
  if (!studio.announced.has("writeBot")) {
    refusal = t("agents.bots.unwritable");
    return false;
  }
  const target = bot;
  return settle(() => {
    const current = botKey(bot) === botKey(target) ? bot : target;
    return writeAgent(botRulesCall(target, rulesOf(current)), language);
  });
}

async function commit(field: Field, save: (typed: string) => Promise<boolean> | null) {
  const typed = drafts[field];
  if (typed === undefined) {
    return;
  }
  const saving = typed.trim() === saved[field].trim() ? Promise.resolve(true) : save(typed);
  if (saving !== null && (await saving) && drafts[field] === typed) {
    const { [field]: settled, ...others } = drafts;
    drafts = others;
  }
}

function saveFigure(rule: "hourly" | "daily", parse: (typed: string) => number | null) {
  return commit(rule, (typed) => {
    const figure = parse(typed);
    return figure === null ? null : saveRules(() => ({ [rule]: String(figure) }));
  });
}

function saveBudget() {
  return commit("budget", (typed) => {
    const sessionCost = parseCapInput(typed);
    return sessionCost === null ? null : saveEdits([{ kind: "budget", sessionCost }]);
  });
}

function savePersona() {
  void commit("persona", (soul) => saveEdits([{ kind: "soul", soul: soul.trim() }]));
}

function chooseEngine(value: string) {
  const chosen = engines.find((candidate) => candidate.value === value);
  const edits = chosen === undefined ? [] : engineEdits(bot, chosen);
  if (edits.length > 0) {
    void saveEdits(edits);
  }
}
</script>

{#snippet mark()}
  <BrandMark name={bot.gateway} size="logo" />
{/snippet}

{#snippet tryAction()}
  <Button variant="ghost" size="sm" loose icon={MessageCircleReply} iconSize={13} disabled={!daemonOnline} onclick={ontry}>{t("bots.try")}</Button>
{/snippet}

{#snippet personaControl()}
  {#if saved.persona.trim().includes("\n")}
    <TextArea framed bind:value={() => shown.persona, (persona) => { drafts = { ...drafts, persona }; }} label={t("bots.detail.persona")} placeholder={t("agents.notSet")} onblur={savePersona} />
  {:else}
    <TextField airy elided inset="var(--space-9)" width="var(--size-300)" bind:value={() => shown.persona, (persona) => { drafts = { ...drafts, persona }; }} label={t("bots.detail.persona")} placeholder={t("agents.notSet")} onblur={savePersona} />
  {/if}
{/snippet}

{#snippet engineFace()}
  <BrandMark name={bot.vendor} size="logo" />
  <Text size="md">{modelName(bot.model)}</Text>
  {#if bot.account !== ""}
    <Text tone="di" size="md">{bot.account}</Text>
  {/if}
{/snippet}

{#snippet engineControl()}
  <Select framed width="var(--size-220)" label={t("bots.detail.model")} groups={[{ label: null, options: engineOptions }]} disabled={!daemonOnline} bind:value={() => engine.value, chooseEngine} face={engineFace} />
{/snippet}

{#snippet unknownFact()}
  <Text size="sm" tone="di">{t("bots.detail.unknown")}</Text>
{/snippet}

{#snippet audienceControl()}
  {#if bot.answersTo !== null}
    {@const answersTo = bot.answersTo}
    {#each audiences as audience (audience)}
      <ChoiceChip pressed={answersTo.includes(audience)} disabled={!daemonOnline} onclick={() => void saveRules((current) => ({ "answers-to": toggled(audiences, current.answersTo ?? [], audience).join(",") }))}>{t(audienceLabels[audience])}</ChoiceChip>
    {/each}
  {:else if bot.profile !== null}
    {@const reply = bot.profile.reply}
    <Select framed fid="bot-reply" width="var(--size-200)" label={t("bots.detail.reply")} groups={[{ label: null, options: replyOptions }]} disabled={!daemonOnline} bind:value={() => reply, (rule) => void saveEdits([{ kind: "reply", rule }])} />
  {:else}
    {@render unknownFact()}
  {/if}
{/snippet}

{#snippet abilityControl()}
  {#if bot.can !== null}
    {@const can = bot.can}
    {#each abilities as ability (ability)}
      <ChoiceChip pressed={can.includes(ability)} disabled={!daemonOnline} onclick={() => void saveRules((current) => ({ can: toggled(abilities, current.can ?? [], ability).join(",") }))}>{t(abilityLabels[ability])}</ChoiceChip>
    {/each}
  {:else}
    {@render unknownFact()}
  {/if}
{/snippet}

{#snippet limitsControl()}
  {#if bot.profile === null}
    <TextField airy inset="var(--space-9)" width="var(--size-92)" inputmode="decimal" label={t("bots.limits.hourlyLabel")} placeholder={t("bots.limits.none")} describedby="bot-limit-problem" invalid={shown.hourly !== saved.hourly && parseHourly(shown.hourly) === null} bind:value={() => shown.hourly, (hourly) => { drafts = { ...drafts, hourly }; }} onblur={() => void saveFigure("hourly", parseHourly)} />
    <TextField airy inset="var(--space-9)" width="var(--size-84)" inputmode="decimal" label={t("bots.limits.dailyLabel")} placeholder={t("bots.limits.none")} describedby="bot-limit-problem" invalid={shown.daily !== saved.daily && parseDaily(shown.daily) === null} bind:value={() => shown.daily, (daily) => { drafts = { ...drafts, daily }; }} onblur={() => void saveFigure("daily", parseDaily)} />
  {:else}
    <TextField airy inset="var(--space-9)" width="var(--size-132)" inputmode="decimal" label={t("bots.detail.budget")} placeholder={t("bots.detail.budgetNone")} describedby="bot-limit-problem" invalid={budgetProblem !== undefined} bind:value={() => shown.budget, (budget) => { drafts = { ...drafts, budget }; }} onblur={() => void saveBudget()} />
  {/if}
{/snippet}

<SettingsSection {title} {mark} actions={tryAction}>
  <Card label={title} bare>
    <SettingRow wrap title={t("bots.detail.persona")} description={t("bots.detail.personaHint")} control={personaControl} />
    <SettingRow wrap title={t("bots.detail.model")} description={t("bots.detail.modelHint")} control={engineControl} divided />
    <SettingRow wrap title={t("bots.detail.reply")} description={audienceHint} control={audienceControl} divided />
    <SettingRow wrap title={t("bots.detail.can")} description={t("bots.detail.canHint")} control={abilityControl} divided />
    <SettingRow
      wrap
      title={t("bots.detail.limits")}
      description={t(bot.profile === null ? "bots.detail.limitsHint" : "bots.detail.budgetHint")}
      problem={bot.profile === null ? limitProblem : budgetProblem}
      problemId="bot-limit-problem"
      control={limitsControl}
      divided
    />
    {#if refusal !== null}
      <Stack direction="row" paddingCss="0 var(--space-14) var(--space-10)">
        <Text as="p" role="alert" size="xs" tone="err" wrap="anywhere">{refusal}</Text>
      </Stack>
    {/if}
  </Card>
</SettingsSection>
