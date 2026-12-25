export type CodeRunKind = "plain" | "keyword" | "string" | "comment";

export interface CodeRun {
  kind: CodeRunKind;
  text: string;
}

export interface CodeGrammar {
  keywords: ReadonlySet<string>;
  token: RegExp;
}

const quoted = String.raw`"(?:\\.|[^"\\])*"`;
const singleQuoted = String.raw`'(?:\\.|[^'\\])*'`;
const backQuoted = String.raw`\x60(?:\\.|[^\x60\\])*\x60`;
const runeLiteral = String.raw`'(?:\\.[^']*|[^'\\])'`;
const word = String.raw`[\p{L}_$][\p{L}\p{N}_$]*`;
const slashComment = String.raw`\/\/.*$|\/\*.*?(?:\*\/|$)`;
const hashComment = String.raw`(?<!\S)#.*$`;

function grammar(keywords: string, strings: readonly string[], comment: string): CodeGrammar {
  return {
    keywords: new Set(keywords.split(" ").filter((keyword) => keyword !== "")),
    token: new RegExp(
      `(?<comment>${comment})|(?<string>${strings.join("|")})|(?<word>${word})`,
      "gu",
    ),
  };
}

const go = grammar(
  "any bool break byte case chan const continue default defer else error fallthrough false float32 float64 for func go goto if import int int32 int64 interface iota map nil package range return rune select string struct switch true type uint uint32 uint64 var",
  [quoted, backQuoted, runeLiteral],
  slashComment,
);

const script = grammar(
  "as async await boolean break case catch class const continue default delete do else enum export extends false finally for from function if implements import in instanceof interface let new null number of readonly return static string super switch this throw true try type typeof undefined unknown var void while yield",
  [quoted, singleQuoted, backQuoted],
  slashComment,
);

const rust = grammar(
  "as async await bool break const continue crate dyn else enum extern false fn for i32 i64 if impl in let loop match mod move mut pub ref return self Self static str struct super trait true type u32 u64 u8 unsafe use usize where while",
  [quoted, runeLiteral],
  slashComment,
);

const python = grammar(
  "and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield",
  [quoted, singleQuoted],
  hashComment,
);

const shell = grammar(
  "case do done elif else esac exit export fi for function if in local return set then while",
  [quoted, singleQuoted],
  hashComment,
);

const configuration = grammar("false null true", [quoted, singleQuoted], hashComment);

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
  toml: configuration,
  yaml: configuration,
  yml: configuration,
};

export function grammarOf(path: string): CodeGrammar | null {
  const extension = /\.([^./]+)$/.exec(path)?.[1]?.toLowerCase() ?? "";
  return Object.hasOwn(grammars, extension) ? (grammars[extension] ?? null) : null;
}

export function codeRuns(source: string, language: CodeGrammar | null): CodeRun[] {
  if (language === null) {
    return source === "" ? [] : [{ kind: "plain", text: source }];
  }
  const runs: CodeRun[] = [];
  let taken = 0;
  for (const match of source.matchAll(language.token)) {
    const kind = runKind(match, language);
    if (kind === "plain") {
      continue;
    }
    if (match.index > taken) {
      runs.push({ kind: "plain", text: source.slice(taken, match.index) });
    }
    runs.push({ kind, text: match[0] });
    taken = match.index + match[0].length;
  }
  if (taken < source.length) {
    runs.push({ kind: "plain", text: source.slice(taken) });
  }
  return runs;
}

export type CodeHighlighter = (source: string) => CodeRun[];

export function highlighterOf(path: string): CodeHighlighter {
  const language = grammarOf(path);
  const known = new Map<string, CodeRun[]>();
  return (source) => {
    const runs = known.get(source) ?? codeRuns(source, language);
    known.set(source, runs);
    return runs;
  };
}

function runKind(match: RegExpExecArray, language: CodeGrammar): CodeRunKind {
  if (match.groups?.comment !== undefined) {
    return "comment";
  }
  if (match.groups?.string !== undefined) {
    return "string";
  }
  return language.keywords.has(match[0]) ? "keyword" : "plain";
}
