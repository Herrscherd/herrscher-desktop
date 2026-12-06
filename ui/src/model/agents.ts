import { decodeJson, isRow, text, textList } from "./wire";

export interface AgentOption {
  name: string;
  tags: string[];
  backend: string;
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
    agents.push({ name, tags: textList(row, "tags"), backend: text(row, "backend") });
  }
  return agents;
}
