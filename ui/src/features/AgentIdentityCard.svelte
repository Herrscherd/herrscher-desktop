<script lang="ts">
import { useLocale } from "../i18n/context";
import {
  Card,
  Chip,
  Field,
  Icon,
  Segmented,
  Select,
  type SelectGroup,
  Spacer,
  Stack,
  swatchInk,
  Text,
  TextField,
  UserPen,
} from "../lib/ui";
import {
  type AgentValues,
  colorChoices,
  descriptionLength,
  tagList,
  takenColors as takenColorsOf,
} from "../model/agentFields";
import { slugAgentName } from "../model/agentName";
import type { AgentStudio } from "../model/agentStudio";
import type { AgentOption } from "../model/agents";
import { contrastRatio, rgbOf } from "../model/contrast";
import { formatRatio } from "../model/format";
import ColorSwatches from "./ColorSwatches.svelte";

interface Props {
  name: string;
  values: AgentValues;
  agents: readonly AgentOption[];
  organisations: readonly string[];
  studio: AgentStudio;
  disabled: boolean;
  onchange: (changes: Partial<AgentValues>) => void;
}

let { name, values, agents, organisations, studio, disabled, onchange }: Props = $props();

const { language, t } = useLocale();
const takenColors = $derived(takenColorsOf(agents, name));
const roles = $derived(tagList(values.tags));
const fill = $derived(rgbOf(values.color));
const ink = rgbOf(swatchInk());
const contrast = $derived(fill === null || ink === null ? null : formatRatio(language, contrastRatio(fill, ink)));
const audiences = $derived([
  { value: "owner", label: t("agents.visibility.owner") },
  ...organisations.map((organisation) => ({ value: `org:${organisation}`, label: organisation })),
  { value: "everyone", label: t("agents.visibility.everyone") },
]);
const languageGroups = $derived<SelectGroup[]>([
  {
    label: null,
    options: [
      { value: "", label: t("agents.language.gateway") },
      { value: "fr", label: t("agents.language.fr") },
      { value: "en", label: t("agents.language.en") },
    ],
  },
]);
</script>

<Card bare>
  {#snippet header()}
    <Icon glyph={UserPen} size={14} tone="mu" />
    {t("agents.section.identity")}
    <Spacer />
    <Text size="caption" weight={400} lineHeight="var(--lh-16-675)" tone="di">{t("agents.section.identityHint")}</Text>
  {/snippet}
  <Stack direction="column" paddingCss="var(--space-4) var(--space-14)">
    <Field variant="row" tall term={t("agents.field.name")}>
      <Stack direction="row" align="center" gapCss="var(--space-12)" wrap>
        <TextField
          bind:value={() => values.name, (next) => onchange({ name: next })}
          width="200px"
          airy
          inset="9px"
          label={t("agents.field.name")}
          placeholder={t("agents.create.namePlaceholder")}
        />
        <Stack direction="row" align="center" gapCss="var(--space-12)">
          <Text size="md" tone="mu" wrap="nowrap">{t("agents.field.handle")}</Text>
          <TextField value={slugAgentName(values.name)} width="150px" inset="9px" mono readonly prefix="@" label={t("agents.field.handle")} placeholder="" />
        </Stack>
        <Text size="xs" tone="di">{t("agents.field.handleHint")}</Text>
      </Stack>
    </Field>
    <Field variant="row" tall term={t("agents.field.role")}>
      <Stack direction="row" align="center" gapCss="var(--space-12)" wrap>
        <TextField
          bind:value={() => values.tags, (next) => onchange({ tags: next })}
          width="200px"
          airy
          inset="9px"
          label={t("agents.field.role")}
          placeholder={t("agents.notSet")}
        />
        {#each roles as role (role)}
          <Chip tone="agent">{role}</Chip>
        {/each}
        <Text size="xs" tone="di">{t("agents.field.roleHint")}</Text>
      </Stack>
    </Field>
    <Field variant="row" tall term={t("agents.field.description")}>
      <Stack direction="row" align="center" gapCss="var(--space-12)" grow>
        <TextField
          bind:value={() => values.description, (next) => onchange({ description: next })}
          airy
          inset="9px"
          label={t("agents.field.description")}
          placeholder={t("agents.notSet")}
        />
        <Text size="xs" tone={values.description.length > descriptionLength ? "warn" : "di"} numeric wrap="nowrap">
          {t("agents.field.descriptionLength", { count: values.description.length, limit: descriptionLength })}
        </Text>
      </Stack>
    </Field>
    <Field variant="row" tall term={t("agents.field.color")}>
      <Stack direction="row" align="center" gapCss="var(--space-12)" wrap>
        <ColorSwatches
          taken={takenColors}
          choices={colorChoices(takenColors, values.color)}
          value={values.color}
          {disabled}
          onpick={(color) => onchange({ color })}
        />
        <TextField
          bind:value={() => values.color, (next) => onchange({ color: next })}
          width="92px"
          airy
          mono
          inset="9px"
          label={t("agents.field.color")}
          placeholder={t("agents.notSet")}
        />
        {#if contrast !== null}
          <Text size="xs" tone="di">{t("agents.color.contrast", { ratio: contrast })}</Text>
        {/if}
      </Stack>
    </Field>
    {#if studio.announced.has("visibility")}
      <Field variant="row" tall term={t("agents.field.visibility")}>
        <Stack direction="row" align="center" gapCss="var(--space-12)" wrap>
          <Segmented label={t("agents.field.visibility")} options={audiences} value={values.visibility} onselect={(visibility) => onchange({ visibility })} loose />
          <Text size="xs" tone="di">{t("agents.visibility.hint")}</Text>
        </Stack>
      </Field>
    {/if}
    <Field variant="row" tall term={t("agents.field.language")}>
      <Stack direction="row" align="center" gapCss="var(--space-12)">
        <Select
          framed
          unfolds
          width="200px"
          bind:value={() => values.language, (next) => onchange({ language: next })}
          label={t("agents.field.language")}
          groups={languageGroups}
          {disabled}
        />
        {#if values.language === ""}
          <Text size="xs" tone="di">{t("agents.language.gatewayHint")}</Text>
        {/if}
      </Stack>
    </Field>
  </Stack>
</Card>
