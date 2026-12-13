export const maxPluginSvgLength = 16384;

const forbiddenPatterns = [
  /<\s*\/?\s*(script|foreignobject|iframe|object|embed|use|image|animate|set|style|handler|listener)\b/i,
  /\son[a-z]+\s*=/i,
  /\b(href|xlink:href|src)\s*=/i,
  /javascript\s*:/i,
  /<!\s*(doctype|entity)/i,
  /&#|&[a-z]+;/i,
];

export function isPlainSvg(svg: string): boolean {
  const trimmed = svg.trim();
  if (trimmed.length === 0 || trimmed.length > maxPluginSvgLength) {
    return false;
  }
  if (!/^<svg[\s/>]/i.test(trimmed) || !/(<\/svg>|\/>)$/i.test(trimmed)) {
    return false;
  }
  return forbiddenPatterns.every((pattern) => !pattern.test(trimmed));
}
