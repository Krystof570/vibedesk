// Fixed local CPU benchmark. Only synthetic requests, no platform credentials.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
const model = "qwen-coder-local";
const origin = "http://127.0.0.1:3084",
  password = randomBytes(32).toString("hex");
const headers = { "content-type": "application/json", Origin: origin };
const request = (action, data = {}) =>
  fetch(origin + "/api", {
    method: "POST",
    headers,
    body: JSON.stringify({ action, ...data }),
    signal: AbortSignal.timeout(620000),
  });
const report = [];
await mkdir("live-output", { recursive: true });
let server;
async function start() {
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3084",
    ],
    {
      env: {
        PATH: process.env.PATH,
        NEXT_TELEMETRY_DISABLED: "1",
        DESK_PASSWORD: password,
        LLAMACPP_ENABLED: "1",
        LLAMACPP_LOCAL_MODELS: model,
        DESK_LOCAL_STREAM_SECONDS: "600",
      },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  let ready = false;
  server.stdout.on("data", (b) => {
    if (b.toString().includes("Ready in")) ready = true;
  });
  for (let i = 0; i < 80 && !ready; i++) await wait(250);
  assert(ready);
  delete headers.Cookie;
  const login = await request("login", { password });
  assert.equal(login.status, 200);
  headers.Cookie = login.headers.get("set-cookie").split(";")[0];
  const services = (await (await request("status")).json()).providers.filter(
    (x) => x.enabled,
  );
  assert.deepEqual(
    services.map((x) => x.name),
    ["LlamaCpp"],
  );
  const models = await (
    await request("models", { provider: "LlamaCpp" })
  ).json();
  assert(models.some((m) => m.id === model && m.free));
}
async function run(name, content, max = 2150) {
  const begin = Date.now();
  const res = await request("chat", {
    provider: "LlamaCpp",
    model,
    mode: "ASK",
    paid: false,
    outputLimit: max,
    messages: [{ role: "user", content }],
  });
  let output = "",
    done = false,
    finish,
    usage;
  const raw = await res.text();
  for (const s of raw.split("\n").filter((l) => l.startsWith("data: "))) {
    if (s.trim() === "data: [DONE]") {
      done = true;
      continue;
    }
    const e = JSON.parse(s.slice(6));
    if (e.error) console.log(name, "SSE error", e.error.status);
    const c = e.choices?.[0];
    output += c?.delta?.content || "";
    if (c?.finish_reason) finish = c.finish_reason;
    if (e.usage) usage = e.usage;
  }
  const metrics = {
    name,
    http: res.status,
    ms: Date.now() - begin,
    done,
    finish,
    chars: output.length,
    usage,
  };
  console.log(JSON.stringify(metrics));
  report.push(metrics);
  await writeFile("live-output/" + name + ".txt", output);
  await writeFile("live-output/report.json", JSON.stringify(report, null, 2));
  assert(res.ok && done && output.length);
  return output;
}
async function stop() {
  if (!server || server.exitCode !== null) return;
  await new Promise((resolve) => {
    server.once("exit", resolve);
    server.kill();
  });
}
try {
  await start();
  if (process.argv.includes("--recovery")) {
    // Exact fragments from the 7B run, after non-unique substitutions were rejected.
    await run(
      "B3",
      'Uprav jen následující dva řádky z webu. Přepiš Javor na Javor Plus a 900 na 800. Vrať pouze JSON pole dvou objektů s klíči before a value. Jako before musí být vždy celý původní řádek, včetně HTML značek. V novém řádku zachovej značky.\n<h1>Prémiová responzivní zubní klinika Javor</h1>\n<div class="price">900 Kč</div>',
      320,
    );
    await run(
      "D3",
      "Posuň předání jen v poslední větě dokumentu z 12. na 19. ledna, bez změny formátování. Vrať pouze JSON objekt s klíči before a value. V before zkopíruj celou původní větu včetně hvězdiček.\n**Finální předání proběhne 12. ledna.**",
      320,
    );
    const { localChat } = await import("./live-ui41.mjs");
    await localChat(origin, password);
  } else if (process.argv.includes("--polish")) {
    // Load the same small prompt used by the app. It has no imports or side effects.
    const { siteGuidance } = await import("../site-guidance.ts");
    await run(
      "A",
      "Vrať pouze kompletní HTML v jednom bloku, CSS a JavaScript uvnitř. Prémiová responzivní zubní klinika Javor s přepínačem češtiny a angličtiny. Přístupná navigace na služby, interaktivní ceník s cenou 900 Kč, tým lékařů, kontakt, funkční místní demo rezervace s potvrzením bez odeslání. Nepoužívej síť ani knihovny. Bez zástupných bloků, žádné komentáře TODO. Samostatně zkontroluj obsluhu kliknutí. Do 1800 tokenů." +
        "\n" +
        siteGuidance,
    );
    await run(
      "C",
      "Vrať tři samostatné úplné bloky html, css, js pro index.html, style.css a script.js. Responzivní CRM v češtině s přidáním, úpravou, filtrováním a ukládáním klientů přes localStorage. Bez sítě, bez knihoven. Nepoužívej prompt ani innerHTML. Ověř inicializaci a funkční filtry. Do 1600 tokenů." +
        "\n" +
        siteGuidance,
    );
  } else {
    const a = await run(
      "A",
      "Vrať pouze kompletní HTML v jednom bloku, CSS a JavaScript uvnitř. Prémiová responzivní zubní klinika Javor s přepínačem češtiny a angličtiny. Přístupná navigace na služby, interaktivní ceník s cenou 900 Kč, tým lékařů, kontakt, funkční místní demo rezervace s potvrzením bez odeslání. Nepoužívej síť ani knihovny. Bez zástupných bloků, žádné komentáře TODO. Samostatně zkontroluj obsluhu kliknutí. Do 1800 tokenů.",
    );
    await run(
      "B",
      'Změň jen cenu 900 na 800 a název Javor na Javor Plus. Vrať pouze JSON pole dvou přesných náhrad [{"before":"...","value":"..."}] z tohoto HTML bez jiných změn.\n' +
        a,
      350,
    );
    const c = await run(
      "C",
      "Vrať tři samostatné úplné bloky html, css, js pro index.html, style.css a script.js. Responzivní CRM v češtině s přidáním, úpravou, filtrováním a ukládáním klientů přes localStorage. Bez sítě, bez knihoven. Nepoužívej prompt ani innerHTML. Ověř inicializaci a funkční filtry. Do 1600 tokenů.",
    );
    const d = await run(
      "D",
      "Napiš jen profesionální český Markdown dokument pro předání CRM firmě Javor. Cíle, vlastníci, rizika, číslované kroky a tabulka s termíny, finální předání dne 12. ledna. Nejvýše čtyři řádky v tabulce. Do 160 slov.",
      1300,
    );
    await run(
      "D2",
      "Vrať pouze JSON objekt s poli before a value, který posune pouze termín předání z 12. na 19. ledna. Zkopíruj přesný úsek z dokumentu:\n" +
        d,
      256,
    );
    await stop();
    await start();
    await run(
      "E",
      "Pokračuj po restartu na předaném CRM. Uveď skutečné názvy dvou funkcí a konkrétní další test, bez přepisování aplikace.\n" +
        c,
      450,
    );
  }
} finally {
  await stop();
}
