// Finding the running app. If the configured address doesn't answer, try the usual dev ports on localhost.
// Pure logic (the probe is injected) plus one real probe. Localhost only.

export const FALLBACK_PORTS = [5173, 3000, 8080, 4321, 8000, 5000, 4200];

export const NOT_RUNNING =
  "Your app isn't running, so I couldn't try this. Start it (for example: npm run dev) and Tinkr will check again next time.";

export type Probe = (url: string) => Promise<boolean>;

export interface Resolved {
  /** The address to use, or null when nothing answered. */
  url: string | null;
  /** One plain line saying which address was used instead, when it isn't the configured one. */
  note?: string;
  tried: string[];
}

const isLocal = (url: string): boolean => {
  try {
    const h = new URL(url).hostname;
    return h === "localhost" || h === "127.0.0.1";
  } catch {
    return false;
  }
};

/** The configured address if it answers, else the first common port that does. A non-local address is returned as is. */
export async function resolveAppUrl(configured: string, probe: Probe, ports: readonly number[] = FALLBACK_PORTS): Promise<Resolved> {
  if (!isLocal(configured)) return { url: configured, tried: [] };
  const tried: string[] = [];
  const asked = new URL(configured);
  const candidates = [configured, ...ports.filter((p) => String(p) !== (asked.port || "80")).map((p) => `http://localhost:${p}`)];
  for (const url of candidates) {
    tried.push(url);
    if (await probe(url)) {
      return url === configured
        ? { url, tried }
        : { url, tried, note: `Your app wasn't answering at ${configured}, so I used ${url}, which was.` };
    }
  }
  return { url: null, tried };
}

/** Any HTTP answer (even an error page) means something is running there. */
export const probeUrl: Probe = async (url) => {
  try {
    await fetch(url, { signal: AbortSignal.timeout(1500), redirect: "manual" });
    return true;
  } catch {
    return false;
  }
};
