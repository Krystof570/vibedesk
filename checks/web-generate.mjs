// Porovnání před a po: stejné zadání bezplatnému modelu bez webových pravidel
// a s nimi. Pouze modely ":free" a nulová cenová hranice.
// node --env-file=.env.local checks/web-generate.mjs <model:free> [clinic|luxury|dashboard|product]
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { webGuidance } from "../web-design.ts";
import { checkSite } from "./web-quality.mjs";

const briefs = {
  clinic: "Vytvoř vícestránkový web fiktivní stomatologické kliniky Zubní dům Javorová: úvod, služby s cenami, tým, kontakt s rezervačním formulářem. Soubory index.html, sluzby.html, tym.html, kontakt.html, styles.css, script.js.",
  luxury: "Vytvoř vícestránkový web fiktivního luxusního ateliéru interiérů Studio Lipová.",
  dashboard: "Vytvoř interaktivní dashboard zakázek fiktivní truhlárny s filtry a grafy.",
  product: "Vytvoř moderní produktovou stránku fiktivní stolní lampy s volbou barvy a košíkem.",
};
const [model, name = "clinic"] = process.argv.slice(2);
if (!model?.endsWith(":free") || !briefs[name]) throw Error("Zadej model končící :free a scénář " + Object.keys(briefs).join("/"));
const key = process.env.OPENROUTER_API_KEY;
if (!key) throw Error("Chybí OPENROUTER_API_KEY.");
const route = await readFile(new URL("../app/api/route.ts", import.meta.url), "utf8");
const instruction = /const instruction = `([\s\S]*?)`;\n/.exec(route)?.[1];
if (!instruction) throw Error("Základní instrukce v route.ts nenalezena.");
// Jiná adresa je povolena jen na loopbacku (zkouška skriptu bez živé služby).
const override = process.env.WEB_CHECK_BASE;
const base = override && /^http:\/\/127\.0\.0\.1:\d+\/$/.test(override) ? override : "https://openrouter.ai/api/v1/";
const user = "\nPožadavek: " + briefs[name];
const out = path.resolve("test-results/web-generate", name + "-" + model.replace(/[^\w.-]+/g, "_"));
const summary = {};

for (const [label, extra] of [["pred", ""], ["po", webGuidance([{ content: user }], "BUILD")]]) {
  const response = await fetch(base + "chat/completions", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(600000),
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      max_tokens: 16000,
      provider: { max_price: { prompt: 0, completion: 0, request: 0 } },
      messages: [{ role: "system", content: instruction + extra }, { role: "user", content: user }],
    }),
  });
  if (!response.ok) throw Error(label + ": HTTP " + response.status + " " + (await response.text()).slice(0, 300));
  const data = await response.json();
  const text = data.choices?.[0]?.message?.content ?? "";
  const dir = path.join(out, label);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "odpoved.txt"), text);
  const files = Object.fromEntries(
    [...text.matchAll(/^@@FILE ([\w-]+(?:\/[\w-]+)*\.(?:html|css|js))\s*\n([\s\S]*?)\n@@END/gm)].map((m) => [m[1], m[2]]),
  );
  if (!Object.keys(files).length) {
    try {
      const op = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ""));
      if (op.value) files["index.html"] = op.value;
    } catch {}
  }
  if (!Object.keys(files).some((file) => file.endsWith(".html"))) {
    summary[label] = { error: "Model nevrátil použitelné soubory.", finish: data.choices?.[0]?.finish_reason };
    continue;
  }
  for (const [file, source] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
    await writeFile(path.join(dir, file), source);
  }
  const report = await checkSite(dir);
  summary[label] = { files: Object.keys(files).length, findings: report.findings.length, finish: data.choices?.[0]?.finish_reason };
}
await writeFile(path.join(out, "souhrn.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2), "\nVýstupy a snímky: " + out);
