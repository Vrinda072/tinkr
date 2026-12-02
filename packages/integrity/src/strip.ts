// Remove comments so commented-out code never counts as code, and comment edits never count as changes.
// Regex based, on purpose: block comments must start at a line start or after whitespace, and `//`
// likewise, so strings such as "src/**/*.ts" and "http://x" are left alone.

export function stripComments(text: string, path: string): string {
  let out = text.replace(/(^|\s)\/\*[\s\S]*?\*\//g, "$1 ");
  out = out.replace(/(^|\s)\/\/.*$/gm, "$1");
  if (/\.py$/.test(path)) out = out.replace(/(^|\s)#(?!\[).*$/gm, "$1");
  return out;
}
