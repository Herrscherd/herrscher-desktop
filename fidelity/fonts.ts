export interface FontFace {
  family: string;
  pkg: string;
  file: string;
  body: string;
}

const fontFaceRule = /@font-face\s*\{([^}]*)\}/g;
const familyDeclaration = /font-family:\s*"([^"]+)"/;
const packagedUrl = /url\("[^"]*node_modules\/(@fontsource-variable\/[^/]+)\/files\/([^"/]+)"\)/;
const anyUrl = /url\("[^"]*"\)/;

export function fontFacesOf(css: string): FontFace[] {
  return [...css.matchAll(fontFaceRule)].map(([, body = ""]) => {
    const family = body.match(familyDeclaration)?.[1];
    const packaged = body.match(packagedUrl);
    if (family === undefined || packaged === null) {
      throw new Error(`@font-face sans famille ou sans paquet : ${body.trim()}`);
    }
    return { family, pkg: packaged[1] ?? "", file: packaged[2] ?? "", body };
  });
}

export function maquetteFontCss(faces: readonly FontFace[], origin: string): string {
  return faces
    .map(({ body, file }) => `@font-face{${body.replace(anyUrl, `url("${origin}${file}")`)}}`)
    .join("");
}
