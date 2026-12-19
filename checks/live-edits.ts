import { parseProposal } from "../generation";
import { create, propose } from "../core";
import assert from "node:assert/strict";

const site = new URL(process.env.VIBEDESK_TEST_SITE ?? "http://127.0.0.1:3000");
assert(
  ["127.0.0.1", "localhost"].includes(site.hostname) &&
    site.protocol === "http:",
  "Použij místní testovací server.",
);
const local = site.origin;
const headers: Record<string, string> = {
  Origin: process.env.DESK_ORIGIN || local,
  "Content-Type": "application/json",
};
const post = (body: object) =>
  fetch(local + "/api", {
    headers,
    method: "POST",
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(150000),
  });
assert.equal((await post({ action: "chat" })).status, 401);
const login = await post({
  action: "login",
  password: process.env.DESK_PASSWORD,
});
assert.equal(login.status, 200);
headers.Cookie = login.headers.get("set-cookie")!.split(";")[0];
const models = await (await post({ action: "models" })).json();
const targets = models.filter(
  (model: { id: string; free: boolean }) =>
    model.free && /nemotron-3\.5-super-vl|nemotron-3-nano-omni/i.test(model.id),
);
assert(targets.length > 0, "Testované bezplatné modely nejsou v katalogu.");
console.log(
  "Catalog",
  models.length,
  "free",
  models.filter((model: { free: boolean }) => model.free).length,
  "models",
  targets.map((m: { id: string }) => m.id),
);
const scenarios = [
  {
    path: "index.html",
    source:
      "<h1>Měsíční rozpočet</h1>\n<label>Partka (Kč) <input></label>\n<p>Vyber kategorii.</p>",
    before: "Partka (Kč)",
    value: "Částka (Kč)",
  },
  {
    path: "styles.css",
    source:
      "body {font: 16px system-ui;}\nbutton {background: navy; color: white;}\nlabel {display: block;}",
    before: "background: navy",
    value: "background: teal",
  },
  {
    path: "script.js",
    source:
      "const monthlyLimit = 1500;\nfunction calculate(amount) {return monthlyLimit - amount;}\nconsole.log(calculate(20));",
    before: "1500",
    value: "2200",
  },
];
provider: for (const model of targets) {
  for (const scenario of scenarios) {
    const item = create("Aplikace", "Test editace");
    item.data.files[scenario.path] = scenario.source;
    const context = JSON.stringify({
      id: item.id,
      rev: item.rev,
      path: scenario.path,
      text: scenario.source,
      position: 0,
    });
    const messages = [
      {
        role: "user",
        content:
          context +
          "\nV připojeném úryvku nahraď přesně text „" +
          scenario.before +
          "“ textem „" +
          scenario.value +
          "“. Zachovej vše ostatní. Vrať jednu JSON operaci replace pro zadané id, revizi a cestu; before je nahrazovaný text, value je náhrada.",
      },
    ];
    const start = performance.now();
    const response = await post({
      action: "chat",
      provider: "OpenRouter",
      model: model.id,
      mode: "EDIT",
      strictEdit: true,
      paid: false,
      messages,
    });
    const raw = await response.text();
    const events = raw
      .split("\n")
      .filter((line) => line.startsWith("data: {"))
      .map((line) => JSON.parse(line.slice(6)));
    const chunks = events.flatMap((v: any) => v.choices ?? []);
    const usage = events.findLast((v: any) => v.usage)?.usage;
    const output = chunks.map((v: any) => v.delta?.content ?? "").join("");
    const finish = chunks.findLast((v: any) => v.finish_reason)?.finish_reason;
    const streamError = events.find((v: any) => v.error)?.error;
    let passed = false,
      detail = "";
    try {
      if (!response.ok || streamError)
        throw Error("HTTP " + (streamError?.status ?? response.status));
      if (finish !== "stop") throw Error("Konec " + finish);
      const op = parseProposal(output, [item], [context], true);
      assert(op);
      assert.deepEqual(propose(op, [item]).data.files, {
        ...item.data.files,
        [scenario.path]: scenario.source.replace(
          scenario.before,
          scenario.value,
        ),
      });
      passed = true;
    } catch (error) {
      detail =
        error instanceof Error ? error.message.slice(0, 200) : String(error);
    }
    const row = {
      model: model.id,
      path: scenario.path,
      status: streamError?.status ?? response.status,
      ms: Math.round(performance.now() - start),
      finished: finish,
      passed,
      detail,
      input: usage?.prompt_tokens,
      output: usage?.completion_tokens,
      cost: usage?.cost,
    };
    console.log(JSON.stringify(row));
    if (row.status === 429) break provider;
    if (row.status >= 500) break;
  }
}
