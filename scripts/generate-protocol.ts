import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import standaloneCode from "ajv/dist/standalone/index.js";
import { compile } from "json-schema-to-typescript";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const schemaFile = join(repoRoot, "schema", "protocol.schema.json");
const outputDir = join(repoRoot, "ui", "src", "protocol");

const generatedFrom =
  "Généré par scripts/generate-protocol.ts depuis schema/protocol.schema.json. Ne pas modifier à la main.";

const validatedDefinitions = [
  "EventFrame",
  "MenuPayload",
  "CompactionDone",
  "CompactionFailure",
  "OutboundFrame",
  "Notice",
  "NoticeArg",
  "UIBundle",
  "UICatalogBundle",
  "SessionRow",
];

type Schema = {
  $id: string;
  $defs: Record<string, Definition>;
  "x-protocol-version": number;
};

type Definition = {
  enum?: string[];
  properties?: Record<string, { enum?: string[] }>;
  allOf?: Branch[];
  [key: string]: unknown;
};

type Branch = {
  if: { properties: { t: { enum: string[] } } };
  then: {
    properties?: Record<
      string,
      { enum?: string[]; properties?: Record<string, { enum?: string[] }> }
    >;
  };
};

const schema = JSON.parse(readFileSync(schemaFile, "utf8")) as Schema;

function withNoticeArg(source: Schema): Schema {
  const notice = source.$defs.Notice as {
    properties: { args: { items: Definition } };
  };
  const arg = notice.properties.args.items;
  return {
    ...source,
    $defs: {
      ...source.$defs,
      NoticeArg: arg,
      Notice: {
        ...notice,
        properties: {
          ...notice.properties,
          args: { ...notice.properties.args, items: { $ref: "#/$defs/NoticeArg" } },
        },
      },
    },
  };
}

const derived = withNoticeArg(schema);

function pascal(name: string): string {
  return name
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

function enumConstants(): [string, string[]][] {
  const constants: [string, string[]][] = [];
  const eventFrame = schema.$defs.EventFrame as Definition;
  const eventTypes = (eventFrame.properties as Record<string, { enum: string[] }>).t;
  if (eventTypes === undefined) {
    throw new Error("EventFrame has no t enum");
  }
  constants.push(["EventTypeValues", eventTypes.enum]);
  for (const [name, definition] of Object.entries(schema.$defs)) {
    if (Array.isArray(definition.enum)) {
      constants.push([`${name}Values`, definition.enum]);
    }
    if (name === "EventFrame") {
      continue;
    }
    for (const [property, spec] of Object.entries(definition.properties ?? {})) {
      if (Array.isArray(spec.enum)) {
        constants.push([`${name}${pascal(property)}Values`, spec.enum]);
      }
    }
  }
  for (const branch of (eventFrame.allOf ?? []) as Branch[]) {
    const event = branch.if.properties.t.enum[0];
    for (const [field, spec] of Object.entries(branch.then.properties ?? {})) {
      if (event === undefined) {
        continue;
      }
      if (Array.isArray(spec.enum)) {
        constants.push([`${pascal(event)}${pascal(field)}Values`, spec.enum]);
      }
      for (const [inner, innerSpec] of Object.entries(spec.properties ?? {})) {
        if (Array.isArray(innerSpec.enum)) {
          constants.push([`${pascal(event)}${pascal(inner)}Values`, innerSpec.enum]);
        }
      }
    }
  }
  const names = constants.map(([name]) => name);
  const duplicated = names.find((name, index) => names.indexOf(name) !== index);
  if (duplicated !== undefined) {
    throw new Error(`two enums share the constant name ${duplicated}`);
  }
  return constants;
}

function noticeParamsSource(): string {
  const notices = schema.$defs.Notice.properties.code["x-notice-codes"];
  const entries = notices.map(({ code, params }) => `  ${code}: ${JSON.stringify(params)},`);
  return `export const NoticeParams: Readonly<Record<number, readonly string[]>> = {\n${entries.join("\n")}\n};`;
}

function constantsSource(): string {
  const lines = [
    `// ${generatedFrom}`,
    `export const PROTOCOL_VERSION = ${schema["x-protocol-version"]};`,
    "",
  ];
  for (const [name, values] of enumConstants()) {
    lines.push(`export const ${name} = ${JSON.stringify(values)} as const;`);
  }
  lines.push("", noticeParamsSource());
  return `${lines.join("\n")}\n`;
}

function tolerant<T>(node: T): T {
  if (Array.isArray(node)) {
    return node.map((item) => tolerant(item)) as T;
  }
  if (node === null || typeof node !== "object") {
    return node;
  }
  const copy: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node)) {
    if (key === "additionalProperties" && value === false) {
      continue;
    }
    copy[key] = tolerant(value);
  }
  return copy as T;
}

function validatorsSource(): { js: string; declarations: string } {
  const ajv = new Ajv2020({
    allErrors: true,
    messages: false,
    strict: false,
    validateFormats: false,
    code: { source: true, esm: true },
  });
  ajv.addSchema(tolerant(derived));
  const exported: Record<string, string> = {};
  for (const name of validatedDefinitions) {
    exported[`validate${name}`] = `${schema.$id}#/$defs/${name}`;
  }
  const js = standaloneCode(ajv, exported);
  const declarations = [
    `// ${generatedFrom}`,
    'import type { ProtocolValidator } from "./guard";',
    `import type { ${validatedDefinitions.join(", ")} } from "./types";`,
    "",
    ...validatedDefinitions.map(
      (name) => `export declare const validate${name}: ProtocolValidator<${name}>;`,
    ),
    "",
  ].join("\n");
  return { js: `// ${generatedFrom}\n${js}\n`, declarations };
}

async function typesSource(): Promise<string> {
  const source = await compile(derived as unknown as Parameters<typeof compile>[0], "Protocol", {
    bannerComment: `/* ${generatedFrom} */`,
    additionalProperties: false,
    unreachableDefinitions: true,
    declareExternallyReferenced: true,
  });
  return source.replace(/\/\*\*[\s\S]*?\*\/\n/g, "");
}

mkdirSync(outputDir, { recursive: true });
const validators = validatorsSource();
writeFileSync(join(outputDir, "types.ts"), await typesSource());
writeFileSync(join(outputDir, "constants.ts"), constantsSource());
writeFileSync(join(outputDir, "validators.js"), validators.js);
writeFileSync(join(outputDir, "validators.d.ts"), validators.declarations);
