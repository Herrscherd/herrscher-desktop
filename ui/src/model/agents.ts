import { family } from "../verbs/declare";
import { type AvatarFrame, parseFrame } from "./avatarFrame";
import { avatarIsImage } from "./avatarSource";
import type { VendorNames } from "./vendors";
import { decodeJson, flagsOf, isRow, text, textList } from "./wire";

export interface AgentOption {
  name: string;
  isDefault: boolean;
  tags: string[];
  backend: string;
  model?: string;
  color: string;
  defaultReviewer?: boolean;
  description: string;
  avatar: string;
  avatarFrame: AvatarFrame | null;
  tokens: Record<string, boolean>;
}

export function parseAgentList(json: string): AgentOption[] | null {
  const decoded = decodeJson(json);
  if (!Array.isArray(decoded)) {
    return null;
  }
  const agents: AgentOption[] = [];
  for (const row of decoded) {
    if (!isRow(row)) {
      return null;
    }
    const name = text(row, "name");
    if (name === "") {
      return null;
    }
    agents.push({
      name,
      isDefault: row.default === true,
      tags: textList(row, "tags"),
      backend: text(row, "backend"),
      ...(text(row, "model") === "" ? {} : { model: text(row, "model") }),
      color: text(row, "color"),
      ...(row.defaultReviewer === true ? { defaultReviewer: true } : {}),
      description: text(row, "description"),
      avatar: text(row, "avatar"),
      avatarFrame: parseFrame(row, "avatarFrame"),
      tokens: flagsOf(row, "tokens"),
    });
  }
  return agents;
}

export function defaultAgentNameOf(agents: readonly AgentOption[]): string {
  return agents.find((agent) => agent.isDefault)?.name ?? "";
}

export function agentDetail(
  agent: Pick<AgentOption, "tags" | "backend">,
  vendorName: VendorNames,
): string {
  const tags = agent.tags.filter((tag) => tag !== "").join(", ");
  const backend = agent.backend === "" ? "" : vendorName(agent.backend);
  return [tags, backend].filter((part) => part !== "").join(" · ");
}

export function agentInitial(name: string): string {
  return Array.from(name)[0]?.toLocaleUpperCase() ?? "";
}

export function agentGlyph(name: string, avatar: string): string {
  const image = avatar.trim();
  return image === "" || avatarIsImage(image) ? agentInitial(name) : image;
}

function upperLetter(letter: string): string {
  const upper = letter.toLocaleUpperCase();
  return Array.from(upper).length === 1 ? upper : letter;
}

function brandLetters(name: string, count: number): string {
  return Array.from(name)
    .filter((char) => /^\p{L}$/u.test(char))
    .slice(0, count)
    .map(upperLetter)
    .join("");
}

export function brandInitial(name: string): string {
  return brandLetters(name, 1);
}

export function brandInitials(name: string): string {
  return brandLetters(name, 2);
}

export function wordInitials(label: string): string {
  const words = label.split(/[\s_\-./]+/).filter((word) => word !== "");
  const [first = "", second = ""] = words;
  const letters = second === "" ? first.slice(0, 2) : `${first.charAt(0)}${second.charAt(0)}`;
  return letters.toLocaleUpperCase();
}

export function currentAgent<Agent extends { name: string }>(
  visible: Agent[],
  picked: string | null,
): Agent | null {
  return visible.find((agent) => agent.name === picked) ?? visible[0] ?? null;
}

export function filterAgents(agents: AgentOption[], query: string): AgentOption[] {
  const needle = query.trim().toLocaleLowerCase();
  if (needle === "") {
    return agents;
  }
  return agents.filter((agent) =>
    [agent.name, agent.backend, agent.description, ...agent.tags].some((field) =>
      field.toLocaleLowerCase().includes(needle),
    ),
  );
}

export const agentListVerb = family("agent").read("list", parseAgentList, { json: true });
