export type CodeRunKind = "plain" | "keyword" | "string" | "comment";

export interface CodeRun {
  kind: CodeRunKind;
  text: string;
}

export interface CodeSpan {
  kind: CodeRunKind;
  open: string;
  body: RegExp;
}

export interface CodeGrammar {
  keywords: ReadonlySet<string>;
  spans: readonly CodeSpan[];
  token: RegExp;
}

export interface ScannedLine {
  runs: CodeRun[];
  open: CodeSpan | null;
}

const quoted = String.raw`"(?:\\.|[^"\\])*"`;
const singleQuoted = String.raw`'(?:\\.|[^'\\])*'`;
const runeLiteral = String.raw`'(?:\\.[^']*|[^'\\])'`;
const word = String.raw`[\p{L}_$][\p{L}\p{N}_$]*`;
const escaped = String.raw`\\.`;
const slashComment = String.raw`\/\/[\s\S]*`;
const hashComment = String.raw`(?<!\S)#[\s\S]*`;

function literal(text: string): string {
  return text.replace(/[\\^$.*+?()[\]{}|/]/gu, String.raw`\$&`);
}

function span(kind: CodeRunKind, open: string, close: string, escapes: boolean): CodeSpan {
  const end = literal(close);
  const inside = escapes ? String.raw`(?:\\.|(?!${end})[^\\])*` : `(?:(?!${end}).)*`;
  return { kind, open, body: new RegExp(`${inside}${end}`, "uy") };
}

const blockComment = span("comment", "/*", "*/", false);
const rustRawStrings = ["r", "br"].flatMap((prefix) =>
  ["", "#", "##", "###"].map((hashes) =>
    span("string", `${prefix}${hashes}"`, `"${hashes}`, false),
  ),
);

function grammar(
  keywords: string,
  spans: readonly CodeSpan[],
  strings: readonly string[],
  comment: string,
): CodeGrammar {
  const parts = [
    `(?<comment>${comment})`,
    ...(spans.length === 0 ? [] : [`(?<open>${spans.map(({ open }) => literal(open)).join("|")})`]),
    ...(strings.length === 0 ? [] : [`(?<string>${strings.join("|")})`]),
    `(?<word>${word}|${escaped})`,
  ];
  return {
    keywords: new Set(keywords.split(" ").filter((keyword) => keyword !== "")),
    spans,
    token: new RegExp(parts.join("|"), "gu"),
  };
}

const go = grammar(
  "any bool break byte case chan const continue default defer else error fallthrough false float32 float64 for func go goto if import int int32 int64 interface iota map nil package range return rune select string struct switch true type uint uint32 uint64 var",
  [blockComment, span("string", "`", "`", false)],
  [quoted, runeLiteral],
  slashComment,
);

const script = grammar(
  "as async await boolean break case catch class const continue default delete do else enum export extends false finally for from function if implements import in instanceof interface let new null number of readonly return static string super switch this throw true try type typeof undefined unknown var void while yield",
  [blockComment, span("string", "`", "`", true)],
  [quoted, singleQuoted],
  slashComment,
);

const rust = grammar(
  "as async await bool break const continue crate dyn else enum extern false fn for i32 i64 if impl in let loop match mod move mut pub ref return self Self static str struct super trait true type u32 u64 u8 unsafe use usize where while",
  [blockComment, ...rustRawStrings, span("string", '"', '"', true)],
  [runeLiteral],
  slashComment,
);

const tripleQuoted = [span("string", '"""', '"""', true), span("string", "'''", "'''", true)];

const python = grammar(
  "and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield",
  tripleQuoted,
  [quoted, singleQuoted],
  hashComment,
);

const shell = grammar(
  "case do done elif else esac exit export fi for function if in local return set then while",
  [span("string", '"', '"', true), span("string", "'", "'", false)],
  [],
  hashComment,
);

const configuration = grammar("false null true", [], [quoted, singleQuoted], hashComment);
const toml = grammar("false true", tripleQuoted, [quoted, singleQuoted], hashComment);

const grammars: Readonly<Record<string, CodeGrammar>> = {
  go,
  ts: script,
  tsx: script,
  js: script,
  jsx: script,
  mjs: script,
  svelte: script,
  rs: rust,
  py: python,
  sh: shell,
  bash: shell,
  json: configuration,
  toml,
  yaml: configuration,
  yml: configuration,
};

export function grammarOf(path: string): CodeGrammar | null {
  const extension = /\.([^./]+)$/.exec(path)?.[1]?.toLowerCase() ?? "";
  return Object.hasOwn(grammars, extension) ? (grammars[extension] ?? null) : null;
}

export function scanLine(
  source: string,
  language: CodeGrammar | null,
  open: CodeSpan | null,
): ScannedLine {
  const runs: CodeRun[] = [];
  let taken = 0;
  const take = (kind: CodeRunKind, end: number) => {
    if (end > taken) {
      runs.push({ kind, text: source.slice(taken, end) });
    }
    taken = end;
  };
  if (open !== null) {
    const end = spanEnd(source, open, 0);
    take(open.kind, end ?? source.length);
    if (end === null) {
      return { runs, open };
    }
  }
  for (
    let token = nextToken(source, language, taken);
    token !== null;
    token = nextToken(source, language, taken)
  ) {
    take("plain", token.start);
    const end = token.span === null ? token.end : spanEnd(source, token.span, token.end);
    take(token.kind, end ?? source.length);
    if (end === null) {
      return { runs, open: token.span };
    }
  }
  take("plain", source.length);
  return { runs, open: null };
}

function spanEnd(source: string, { body }: CodeSpan, from: number): number | null {
  body.lastIndex = from;
  return body.test(source) ? body.lastIndex : null;
}

interface Token {
  kind: CodeRunKind;
  start: number;
  end: number;
  span: CodeSpan | null;
}

function nextToken(source: string, language: CodeGrammar | null, from: number): Token | null {
  if (language === null) {
    return null;
  }
  language.token.lastIndex = from;
  for (
    let match = language.token.exec(source);
    match !== null;
    match = language.token.exec(source)
  ) {
    const text = match[0];
    const place = { start: match.index, end: match.index + text.length };
    if (match.groups?.open !== undefined) {
      const opened = language.spans.find((candidate) => candidate.open === text) ?? null;
      return { kind: opened?.kind ?? "plain", ...place, span: opened };
    }
    if (match.groups?.comment !== undefined) {
      return { kind: "comment", ...place, span: null };
    }
    if (match.groups?.string !== undefined) {
      return { kind: "string", ...place, span: null };
    }
    if (language.keywords.has(text)) {
      return { kind: "keyword", ...place, span: null };
    }
  }
  return null;
}
