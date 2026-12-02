// A tiny argument parser: `tinkr <command> [positional...] [--flag value] [--switch]`.

export interface Args {
  command: string | undefined;
  positional: string[];
  /** `--name value` flags. */
  values: Record<string, string>;
  /** `--name` switches. */
  switches: Set<string>;
}

const VALUE_FLAGS = new Set(["tools", "message", "app-url"]);

export function parseArgs(argv: readonly string[]): Args {
  const rest: string[] = [];
  const values: Record<string, string> = {};
  const switches = new Set<string>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (a === "-h") switches.add("help");
    else if (a === "-v") switches.add("version");
    else if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      const name = (eq >= 0 ? a.slice(2, eq) : a.slice(2));
      if (VALUE_FLAGS.has(name)) {
        const value = eq >= 0 ? a.slice(eq + 1) : argv[++i];
        if (value !== undefined) values[name] = value;
      } else switches.add(name);
    } else rest.push(a);
  }
  return { command: rest[0], positional: rest.slice(1), values, switches };
}
