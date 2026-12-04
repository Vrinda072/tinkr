// Narration with ElevenLabs. Reads ELEVENLABS_API_KEY from the repo's gitignored .env (never printed).
// Usage: node scripts/voice.mjs [--list] [--voice <voice_id>]   writes public/voice/<line>.mp3 and src/voice.json
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

const env = readFileSync(new URL("../../.env", import.meta.url), "utf8");
const KEY = (env.match(/^ELEVENLABS_API_KEY\s*=\s*"?([^"\n]+)"?/m) || [])[1]?.trim();
if (!KEY) { console.error("No ELEVENLABS_API_KEY in .env"); process.exit(1); }
const api = (p, init = {}) => fetch(`https://api.elevenlabs.io${p}`, { ...init, headers: { "xi-api-key": KEY, "content-type": "application/json", ...(init.headers || {}) } });

const { voices } = await (await api("/v1/voices")).json();
if (process.argv.includes("--list")) {
  for (const v of voices) console.log(v.voice_id, "|", v.name, "|", JSON.stringify(v.labels || {}), "|", (v.description || "").slice(0, 80));
  process.exit(0);
}
const pick = process.argv.includes("--voice") ? process.argv[process.argv.indexOf("--voice") + 1] : null;
const voice = voices.find((v) => v.voice_id === pick)
  ?? ["Jessica", "Lily", "Sarah", "Laura", "Alice", "Matilda"].map((n) => voices.find((v) => v.name.startsWith(n))).find(Boolean)
  ?? voices.find((v) => (v.labels?.gender || "") === "female");
console.log("voice:", voice.name, voice.voice_id);

const lines = JSON.parse(readFileSync(new URL("./lines.json", import.meta.url), "utf8"));
const out = {};
for (const [id, text] of Object.entries(lines)) {
  const file = new URL(`../public/voice/${id}.mp3`, import.meta.url);
  if (!existsSync(file) || process.argv.includes("--force")) {
    const r = await api(`/v1/text-to-speech/${voice.voice_id}?output_format=mp3_44100_128`, {
      method: "POST",
      body: JSON.stringify({ text, model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.25, use_speaker_boost: true, speed: 1.0 } }),
    });
    if (!r.ok) { console.error(id, r.status, (await r.text()).slice(0, 200)); process.exit(1); }
    writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  }
  const secs = +execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file.pathname]).toString().trim();
  out[id] = Math.round(secs * 100) / 100;
  console.log(id, out[id], "s");
}
writeFileSync(new URL("../src/voice.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
