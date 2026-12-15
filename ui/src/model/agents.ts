import { decodeJson, isRow, text, textList } from "./wire";

export interface AgentOption {
  name: string;
  tags: string[];
  backend: string;
  color: string;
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
      tags: textList(row, "tags"),
      backend: text(row, "backend"),
      color: text(row, "color"),
    });
  }
  return agents;
}

export function agentDetail(agent: AgentOption): string {
  const tags = agent.tags.filter((tag) => tag !== "").join(", ");
  return [tags, agent.backend].filter((part) => part !== "").join(" · ");
}

export function agentInitial(name: string): string {
  return Array.from(name)[0]?.toLocaleUpperCase() ?? "";
}

export function brandInitial(name: string): string {
  const letter = Array.from(name).find((char) => /^\p{L}$/u.test(char));
  if (letter === undefined) {
    return "";
  }
  const upper = letter.toLocaleUpperCase();
  return Array.from(upper).length === 1 ? upper : letter;
}

export function currentAgent(visible: AgentOption[], picked: string | null): AgentOption | null {
  return visible.find((agent) => agent.name === picked) ?? visible[0] ?? null;
}

export function filterAgents(agents: AgentOption[], query: string): AgentOption[] {
  const needle = query.trim().toLocaleLowerCase();
  if (needle === "") {
    return agents;
  }
  return agents.filter((agent) =>
    [agent.name, agent.backend, ...agent.tags].some((field) =>
      field.toLocaleLowerCase().includes(needle),
    ),
  );
}
