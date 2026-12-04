import { loadFont as loadDisplay } from "@remotion/google-fonts/GrenzeGotisch";
import { loadFont as loadBody } from "@remotion/google-fonts/AtkinsonHyperlegibleNext";
import { loadFont as loadMono } from "@remotion/google-fonts/AtkinsonHyperlegibleMono";

export const display = loadDisplay("normal", { weights: ["600", "800"], subsets: ["latin"] }).fontFamily;
export const body = loadBody("normal", { weights: ["400", "600", "700"], subsets: ["latin"] }).fontFamily;
export const mono = loadMono("normal", { weights: ["400", "700"], subsets: ["latin"] }).fontFamily;

// The website's palette: a stormy purple night, candlelight, and the three verdict colours.
export const C = {
  ink: "#f1eafd",
  ink2: "#cdc2e8",
  ink3: "#a99dcb",
  candle: "#ffd07e",
  false: "#ff7f99",
  true: "#8af0b6",
  mis: "#ffc46b",
  night: "#120c28",
  dusk: "#22174a",
  card: "#1b1236",
  line: "#4a3a80",
};

export const CREW = {
  star: { name: "Tinkr", color: "#f4c542", line: "Reads what your AI said and sends the right crew member." },
  grandma: { name: "Grandma", color: "#e07aa0", line: "Tries your app like someone using it for the first time." },
  listener: { name: "Listener", color: "#55c48a", line: "Uses your app with only a keyboard." },
  owl: { name: "Night Owl", color: "#8487e6", line: "Stays up running every one of your tests." },
  trickster: { name: "Trickster", color: "#f08552", line: "Spots tests that were bent to pass." },
  thief: { name: "Thief", color: "#a07ee6", line: "Peeks at what your AI assistant really did." },
} as const;
export type CrewId = keyof typeof CREW;
