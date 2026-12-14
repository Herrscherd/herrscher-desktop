export type EngineBrand = "claude" | "grok" | "openai";

export function engineBrand(model: string): EngineBrand | null {
  const value = model.toLowerCase();
  if (value.includes("grok")) {
    return "grok";
  }
  if (/claude|sonnet|opus|haiku/.test(value)) {
    return "claude";
  }
  if (/gpt|openai/.test(value)) {
    return "openai";
  }
  return null;
}
