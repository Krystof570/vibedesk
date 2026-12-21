import { chromium, expect } from "@playwright/test";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { unzipSync, strFromU8 } from "fflate";
import assert from "node:assert/strict";

const site = new URL(process.env.ENGINE_SITE || "http://127.0.0.1:3068").origin;
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(site))
  throw Error("Benchmark vyžaduje místní server.");
const scenarios = {
  A: {
    model: "nvidia/nemotron-3.5-super-vl:free",
    prompt: [
      "Vytvoř komplexní českou aplikaci Firemní Studio. Použij minimálně 10 smysluplných souborů HTML, CSS a JavaScript.",
      "Dashboard ukazuje počet projektů, zákazníků, úkolů a faktur. Uživatel přepíná sekce prostřednictvím navigace.",
      "Projekty a zákazníci mají formuláře a přehled s fiktivními záznamy. Vzájemně lze přiřadit zákazníka k projektu.",
      "Úkoly mají termín a prioritu. Kanban je rozdělí podle stavů. Viditelný vstup názvu úkolu má ID title, přidávací tlačítko ID add a seznam úkolů ID tasks pro automatický test.",
      "Kalendář ukazuje úkoly podle data. Statistiky rozlišují otevřené a uzavřené položky.",
      "Jednoduché faktury obsahují zákazníka, datum, položky a funkční výpočet ceny. Přehledy mají vyhledávání a filtrování.",
      "Export CSV má záhlaví a zahrne viditelné úkoly. Všechna data zůstanou v localStorage po restartu.",
      "Responzivní rozvržení musí zpřístupnit navigaci, formuláře a přehledy i při šířce 375 px.",
      "Začínej v sekci úkolů nebo zpřístupni její formulář na stejné stránce. Jeden fiktivní projekt bez úkolů stačí. Nepoužívej síť ani knihovny.",
      "Použij kořenové index.html, styles.css, main.js, store.js, projects.js, customers.js, tasks.js, calendar.js, invoices.js, dashboards.js a exports.js. Obsahují skutečné funkce, bez README a testovacích výplní.",
      "Jednosměrný plán: main.js inicializuje moduly až po načtení DOM. Každý doménový modul exportuje funkci stejného názvu jako vlastní soubor, například export function tasks() v tasks.js. Doménové funkce připravují UI nad existujícími HTML prvky. main.js funkce skutečně zavolá. Doménové moduly importují jen store.js nebo dostanou potřebná data parametrem. index.html načítá jediný script type=module src=main.js.",
      "store.js exportuje getData() a saveData(data). V getData() musí být konzistentní struktura projects, customers, tasks a invoices. Plán obsahuje konkrétní rozhraní v účelu každého souboru. Hlavní navigace přepíná viditelné sekce.",
      "Tlačítko Úkoly má atribut data-section=tasks a přepne na sekci s formulářem. Výchozí zobrazení nastav na Úkoly. Formulář používá uvedené identifikátory #title, #add a #tasks. Zachovej jména přesně.",
    ].join("\n"),
  },
  B: {
    model: "z-ai/glm-5.3:free",
    prompt:
      "Vytvoř komplexní českou aplikaci Business Workspace nejméně ze čtyř souborů. Evidence fiktivních zákazníků, zakázky, stav a změny stavu, součet ceny, statistiky, filtr a funkční export CSV. Lokální ukládání. Na začátku jeden fiktivní zákazník, žádné zakázky. Pro test musí být ID title (název), qty (počet, výchozí 2), price (jednotková cena, výchozí 50), add (přidá zakázku), orders (viditelný seznam), total (obsahuje celkovou cenu) a export (export CSV). Při plánování použij čtyři soubory: styles.css a orders.js bez závislostí, app.js používá orders.js a index.html načítá styles.css, orders.js a app.js v tomto pořadí.",
  },
  C: {
    model: "nvidia/nemotron-3.5-super-vl:free",
    prompt:
      "Vytvoř fiktivní českou technickou dokumentaci Project Studio jako dokument Markdown prostřednictvím jedné operace create. Nejméně šest pojmenovaných kapitol, přehled architektury, bezpečnost, testování, Windows, zálohování, dvě Markdown tabulky, nejméně 75 neprázdných řádků. Vlož právě jednou samostatnou testovací větu: Limit záloh je 7 dní. Vrať čistý JSON.",
  },
  D: {
    model: "nvidia/nemotron-3.5-super-vl:free",
    prompt: (await readFile(new URL("../docs/v2.0/CLINIC_BENCHMARK_CS.md", import.meta.url), "utf8"))
      .split("\n").find((line) => line.startsWith("> Vytvoř"))?.slice(2),
  },
};

const unified = process.env.ENGINE_UNIFIED === "1";
if (unified) {
  scenarios.A.prompt = [
    "Vytvoř česky Firemní Studio bez knihoven a síťových požadavků. Použij přesně index.html, styles.css, main.js, store.js, customers.js, orders.js, tasks.js, kanban.js, dashboard.js, filters.js a exports.js. Každý modul musí mít konkrétní odpovědnost a skutečné využití.",
    "index.html používá styles.css a jediný script type=module main.js. main.js až po načtení DOM zapojí moduly, načte stav, navigaci a motiv. Počet záznamů a součty jsou odvozené od stavu.",
    "store.js exportuje getData() a saveData(data). V localStorage pod klíčem firemni-studio-v17 drž customers: {name}[], orders: {title,amount}[], tasks: {title,status}[], expenses: {title,amount}[] a theme. Začni s jedním fiktivním výdajem 75 Kč a jinak prázdnými daty.",
    "Formulář zákazníků má #customer-name, #customer-add a výpis #customer-list. Formulář zakázek má #order-title, #order-amount a #order-add. Zakázky se zobrazují v #order-list. Vyhledávají se přes #search a filtr minimální ceny #minimum. #export stáhne aktuální zakázky jako CSV.",
    "Formulář úkolů má #title a #add. #task-list zobrazuje názvy úkolů. První #advance posune odpovídající úkol z nových do dokončených. Kanban kontejner #done ukazuje dokončené úkoly. Po kliknutí se formulář ani výsledek neschová.",
    "Dashboard ukazuje #income, #expenses a #net. Výnosy jsou součet zakázek. #theme je přepínač tmavého režimu; při aktivaci nastav document.documentElement.dataset.theme = 'dark' a CSS tento atribut použije.",
    "Použij tlačítka data-section=dashboard/customers/orders/tasks, stejnojmenné sekce s unikátními ID a výchozí sekci tasks. Přepínej atribut hidden a respektuj ho v CSS. Navigace zůstane dostupná při šířce 375 px.",
    "Funkční test č. 1 klikne na #add po naplnění #title a zkontroluje #task-list. Uživatel přepíná sekce; po restartu zůstávají záznamy i motiv.",
    "V plánu uveď přesná rozhraní všech modulů, argumenty a vlastníky HTML ID. Při generování dodržuj názvy, exporty, rozhraní a místo vykreslení. Neopakuj už implementovaný modul a nevytvářej náhradní prvky s duplicitním ID.",
  ].join("\n");
}

const select = process.argv.slice(2);
if (select.length !== 1 || !Object.hasOwn(scenarios, select[0]))
  throw Error("Zvol A, B, C nebo D (Studio Pramen).");
const id = select[0],
  scenario = scenarios[id];
const editsOnly = id === "D" && process.env.ENGINE_EDIT_ONLY === "1" && !!process.env.ENGINE_RESUME;
const model = process.env.ENGINE_MODEL || scenario.model;
const login = await fetch(site + "/api", {
  method: "POST",
  headers: { Origin: site, "Content-Type": "application/json" },
  body: JSON.stringify({
    action: "login",
    password: process.env.DESK_PASSWORD,
  }),
});
assert.equal(login.status, 200);
const session = login.headers.get("set-cookie").split(";")[0].split("=")[1];
const browser = await chromium.launch({ executablePath: "/usr/bin/chromium" });
const context = await browser.newContext();
await context.addCookies([
  {
    name: "desk",
    value: session,
    url: site,
    httpOnly: true,
    sameSite: "Strict",
  },
]);
const page = await context.newPage();
page.setDefaultTimeout(18000);
const attempts = [];
let passed = 0,
  failed = 0,
  files = 0,
  lines = 0;
const started = Date.now();
page.on("request", (req) => {
  if (!req.url().endsWith("/api") || req.method() !== "POST") return;
  const data = req.postDataJSON();
  if (data.action !== "chat") return;
  assert.equal(data.paid, false);
  attempts.push({
    request: req,
    time: Date.now(),
    stage: data.stage,
    model: data.model,
  });
});
page.on("requestfinished", async (req) => {
  const entry = attempts.find((e) => e.request === req);
  if (!entry) return;
  try {
    const response = await req.response();
    entry.status = response.status();
    entry.ms = Date.now() - entry.time;
    const text = await response.text();
    const packets = text
      .split("\n")
      .filter((line) => line.startsWith("data: {"))
      .map((line) => JSON.parse(line.slice(6)));
    const usage = packets.findLast((event) => event.usage)?.usage;
    entry.input = usage?.prompt_tokens;
    entry.output = usage?.completion_tokens;
    entry.reasoning = usage?.completion_tokens_details?.reasoning_tokens;
    entry.cost = usage?.cost;
    entry.finish = packets
      .flatMap((e) => e.choices ?? [])
      .findLast((c) => c.finish_reason)?.finish_reason;
    entry.upstreamError = packets.find((event) => event.error)?.error?.status;
    entry.reportedModel = packets.findLast((e) => e.model)?.model;
    console.log(
      JSON.stringify({
        id,
        stage: entry.stage || "edit",
        model: entry.reportedModel || entry.model,
        ...Object.fromEntries(
          [
            "status",
            "ms",
            "input",
            "output",
            "reasoning",
            "cost",
            "finish",
            "upstreamError",
          ].map((key) => [key, entry[key]]),
        ),
      }),
    );
  } catch {
    console.log(JSON.stringify({ id, transfer: "interrupted" }));
  }
});
const click = (p, label) =>
  p.getByText(label, { exact: true }).filter({ visible: true }).first().click();
const approval = async (label, action) => {
  const dialog = page.getByRole("dialog", { name: label, exact: true });
  await page.addLocatorHandler(dialog, async () => {
    await dialog.getByRole("button", { name: action, exact: true }).click();
  });
};
const send = async (text) => {
  const previous = await page.locator("section.assistant").count();
  await page.locator(".box textarea").fill(text);
  await page.getByTitle("Odeslat", { exact: true }).click();
  await expect(page.locator("section.assistant").nth(previous)).toBeVisible({ timeout: 45000 });
};
async function workspace() {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open("VibeDesk");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const read = db.transaction("desk", "readonly").objectStore("desk").get(1);
      read.onsuccess = () => { resolve(read.result?.data); db.close(); };
      read.onerror = () => { reject(read.error); db.close(); };
    };
  }));
}
const backupPath = process.env.ENGINE_BACKUP;
let backupPending;
async function saveBackup() {
  if (!backupPath || backupPending) return backupPending;
  backupPending = (async () => {
    const state = await workspace();
    if (!state?.projects?.length) return;
    const pending = backupPath + ".pending";
    await writeFile(pending, JSON.stringify(state, null, 2), { mode: 0o600 });
    await rename(pending, backupPath);
  })().catch((error) => {
    console.log(JSON.stringify({ id, checkpoint: "failed", error: String(error.message).slice(0, 130) }));
  }).finally(() => { backupPending = undefined; });
  return backupPending;
}
const checkpointTimer = backupPath ? setInterval(() => void saveBackup(), 30000) : undefined;
const proposal = async () => {
  const latestReply = page.locator("section.assistant").last();
  const ready = latestReply.getByText("Zkontrolovat změnu", { exact: true });
  const blocker = latestReply
    .locator(".result strong")
    .filter({ hasText: /^Nedokončená odpověď$/ });
  const deadline = Date.now() + 780000;
  for (;;) {
    if (Date.now() >= deadline) throw Error("Návrh nebyl dokončen do limitu benchmarku.");
    await ready.or(blocker).last().waitFor({ timeout: 5000 }).catch(() => undefined);
    if (await ready.count()) break;
    await new Promise((resolve) => setTimeout(resolve, 1250));
    if (await ready.count()) break;
    if (await blocker.count()) {
      const state = await workspace().catch(() => undefined);
      const task = state?.projects.find(({ id }) => id === state.current)?.studio.tasks.at(-1);
      if (task && ["Čeká", "Probíhá", "Plánování"].includes(task.status)) continue;
      const row = page.locator(".assistant").last();
      const reason = await row
        .locator(".result [role=alert]")
        .first()
        .textContent({ timeout: 500 })
        .catch(() => null);
      throw Error(
        reason ||
          (await row.innerText())
            .split("\n")
            .filter((line) =>
              /chyba|HTTP|limit|návrh|výstup|kontrol|výhradně|plán|vytvoř|nedoraz|přerušen/i.test(
                line,
              ),
            )
            .join(" ")
            .slice(0, 400),
      );
    }
    const state = await workspace().catch(() => undefined);
    const project = state?.projects.find(({ id }) => id === state.current);
    const latest = project?.chats.find(({ id }) => id === project.active)?.messages.at(-1);
    const active = project?.studio.tasks.at(-1);
    if (latest?.role === "assistant" && !latest.job && !latest.op && !latest.recovery &&
      !["Čeká", "Plánování", "Probíhá"].includes(active?.status))
      throw Error("Model odpověděl textem bez použitelného návrhu změny.");
  }
  await ready.click();
  await click(page, "Přijmout");
};
async function check(name, run) {
  try {
    await run();
    passed++;
    console.log(JSON.stringify({ id, test: name, ok: true }));
  } catch (error) {
    failed++;
    console.log(
      JSON.stringify({
        id,
        test: name,
        ok: false,
        error: String(error.message).split("\n")[0].slice(0, 210),
      }),
    );
  }
}

try {
  await approval("Odeslat zadání k AI", "Odeslat k AI");
  await approval("Spustit automatické kroky", "Spustit");
  await approval("Obnovit zálohu", "Obnovit");
  await page.goto(site);
  if (process.env.ENGINE_RESUME) {
    await click(page, "Nastavení");
    await page.locator('input[type="file"]').setInputFiles(process.env.ENGINE_RESUME);
    await expect(page.getByRole("dialog", { name: "Nastavení", exact: true })).toHaveCount(0);
  }
  if (process.env.ENGINE_PROVIDER && process.env.ENGINE_PROVIDER !== "OpenRouter") {
    await click(page, "Nástroje Pro");
    await click(page, "Poskytovatelé AI");
    await page.locator("article").filter({
      has: page.getByRole("heading", { name: process.env.ENGINE_PROVIDER, exact: true }),
    }).getByRole("button", { name: "Vybrat model" }).click();
  } else await page.locator(".model").click();
  await page.getByPlaceholder("Hledat model").fill(model);
  await page.getByRole("dialog").locator(".row button.grow").first().click();
  if (id !== "C" && !editsOnly) {
    await page
      .getByRole("button", { name: /Agent Studio/ })
      .first()
      .click();
    await click(page, "Pravidla běhu");
    await page.getByLabel("Automaticky pokračovat").check();
    await page
      .getByLabel("Rozpočet tokenů (odhad)")
      .fill(id === "A" || id === "D" ? "160000" : "95000");
    if (id === "A" || id === "D") await page.getByLabel("Nejvýše kroků").fill(id === "D" ? "12" : "8");
    await page.getByLabel("Nejvýše požadavků").fill(id === "D" ? "16" : "12");
    if (id === "D" && process.env.ENGINE_REPAIRS === "2")
      await page.getByLabel("Nejvýše oprav kroku").fill("2");
    await page.keyboard.press("Escape");
    await page.getByLabel("Pracovní režim").selectOption("AGENT");
    if (id === "D") await page.getByLabel("Režim inteligence").selectOption("Deep Work");
  }
  if (!editsOnly) {
    if (process.env.ENGINE_RESUME) {
      await page.getByRole("button", { name: /Agent Studio/ }).first().click();
      await click(page, "Pokračovat v úkolu");
      await expect(page.getByRole("dialog", { name: "Spustit automatické kroky" })).toHaveCount(0);
    } else await send(scenario.prompt);
    await proposal();
  }
  const generationMs = Date.now() - started;
  console.log(JSON.stringify({ id, generationMs }));
  if (id === "D") {
    async function sources() {
      const event = page.waitForEvent("download");
      await click(page, "ZIP");
      const data = await readFile(await (await event).path());
      if (process.env.ENGINE_ZIP) await writeFile(process.env.ENGINE_ZIP, data, { mode: 0o600 });
      const contents = Object.fromEntries(
        Object.entries(unzipSync(data)).map(([path, value]) => [path, strFromU8(value)]),
      );
      files = Object.keys(contents).length;
      lines = Object.values(contents).reduce((sum, code) => sum + code.split("\n").length, 0);
      return contents;
    }
    const original = await sources();
    await click(page, "Náhled");
    const frame = page.frameLocator('iframe[title="Živý náhled"]');
    const shots = process.env.ENGINE_SCREENSHOTS;
    if (shots) await mkdir(shots, { recursive: true });
    async function verify(label, contents) {
      await page.setViewportSize({ width: 1440, height: 950 });
      const chooser = page.getByLabel("Stránka náhledu");
      if (await chooser.count()) await chooser.selectOption("index.html");
      const maximize = page.getByRole("button", { name: "Maximalizovat náhled", exact: true });
      if (await maximize.count()) await maximize.click();
      const pages = Object.entries(contents).filter(([path]) => path.endsWith(".html"));
      await check(label + " · počet, titulky a jazyk stránek", () => {
        assert(pages.length >= 12);
        assert(pages.every(([, html]) => /<title>[^<]+<\/title>/i.test(html)));
        assert(pages.some(([, html]) => /<html\b[^>]*lang=["']?en/i.test(html)));
        assert(pages.some(([, html]) => /<html\b[^>]*lang=["']?cs/i.test(html)));
      });
      const entry = frame.getByRole("heading", { level: 1 }).first();
      await expect(entry).toBeVisible();
      if (shots) await page.locator('iframe[title="Živý náhled"]').screenshot({ path: join(shots, label + "-desktop.png") });
      for (const [test, names] of [["služby", /Služb|Services/i], ["ceník", /Ceník|Pricing/i], ["kontakt", /Kontakt|Contact/i]]) {
        await check(label + " · navigace „" + test + "“", async () => {
          const link = frame.getByRole("link", { name: names }).first();
          const before = await entry.textContent();
          await link.click({ timeout: 5000 });
          await expect(entry).not.toHaveText(before ?? "", { timeout: 5000 });
        });
      }
      await check(label + " · neplatný formulář", async () => {
        const form = frame.locator("form").first();
        await expect(form).toBeVisible({ timeout: 5000 });
        assert.equal(await form.evaluate((node) => node.checkValidity()), false);
        assert(await form.locator('input[type="email"]').count());
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(entry).toBeVisible();
      await check(label + " · mobil bez přetečení", async () => {
        assert(await frame.locator("html").evaluate((root) => root.scrollWidth <= root.clientWidth + 2));
      });
      if (shots) await page.locator('iframe[title="Živý náhled"]').screenshot({ path: join(shots, label + "-mobil.png") });
      await page.setViewportSize({ width: 1440, height: 950 });
      const dismiss = page.getByRole("button", { name: "Zavřít maximalizaci", exact: true });
      if (await dismiss.count()) await dismiss.click();
    }
    await verify("zacatek", original);
    await page.getByLabel("Pracovní režim").selectOption("EDIT");
    await page.getByLabel("Režim inteligence").selectOption("Thinking");
    const edits = [
      "Udělej hlavní stránku elegantnější.",
      "Změň barevnou identitu na přírodní tóny a zachovej kontrast.",
      "Přidej novou službu preventivní konzultace jako samostatnou stránku.",
      "Uprav tbody v cenik.html. Přidej do ceníku už vytvořenou preventivní konzultaci s fiktivní cenou 800 Kč. Zachovej ostatní řádky, styly i všechny další stránky.",
      "Aktualizuj anglickou verzi nové služby a ceníku.",
      "Přidej fiktivní členku týmu Moniku Rákosovou do obou jazykových verzí.",
      "Vylepši mobilní navigaci, aby šla celá obsloužit klávesnicí.",
      "Oprav formulář, aby jasně reagoval na chybějící jméno a neplatný e-mail.",
      "Přepracuj galerii a zachovej původní licence.",
    ];
    let before = original;
    let beforeUndo;
    for (const [index, edit] of edits.entries()) {
      if (index + 1 < (Number(process.env.ENGINE_EDIT_START) || 1)) continue;
      if (index + 1 > (Number(process.env.ENGINE_EDIT_END) || edits.length)) break;
      try {
        await send(edit);
        await proposal();
      } catch (error) {
        failed++;
        const reason = String(error.message).split("\n")[0].slice(0, 250);
        console.log(JSON.stringify({ id, edit: index + 1, prompt: edit, ok: false, error: reason }));
        if (/429|kvót|omezil počet|Časový limit/i.test(reason)) break;
        continue;
      }
      beforeUndo = before;
      const after = await sources();
      const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])]
        .filter((path) => before[path] !== after[path]);
      console.log(JSON.stringify({ id, edit: index + 1, prompt: edit, changed }));
      await check("úprava " + (index + 1) + " · zachované stránky", () => {
        assert(changed.length > 0);
        assert(Object.keys(before).every((path) => Object.hasOwn(after, path)));
      });
      before = after;
      if ([2, 5, 8].includes(index)) await verify("uprava-" + (index + 1), after);
    }
    if (beforeUndo && process.env.ENGINE_SKIP_UNDO !== "1") {
      await send("Vrať poslední změnu.");
      await expect(page.getByText(/Obnovena předchozí verze položky/).last()).toBeVisible();
      const restored = await sources();
      await check("úprava 10 · návrat poslední změny", () => assert.deepEqual(restored, beforeUndo));
      await verify("po-navratu", restored);
    }
  } else if (id !== "C") {
    const zip = page.waitForEvent("download");
    await click(page, "ZIP");
    const bytes = await readFile(await (await zip).path());
    if (process.env.ENGINE_ZIP)
      await writeFile(process.env.ENGINE_ZIP, bytes, { mode: 0o600 });
    const exported = unzipSync(new Uint8Array(bytes));
    const sources = Object.entries(exported).filter(([path]) =>
      /\.(?:html|css|js|md|txt)$/.test(path),
    );
    files = sources.length;
    lines = sources.reduce(
      (sum, [, data]) => sum + strFromU8(data).split("\n").length,
      0,
    );
    await click(page, "Náhled");
    const frame = page.frameLocator('iframe[title="Živý náhled"]');
    await check("souborový projekt", () =>
      assert(files >= (id === "A" ? 10 : 4)),
    );
    async function openTasks() {
      if (id === "A" && !(await frame.locator("#title").isVisible())) {
        const nav = frame.locator('[data-section="tasks"]').first();
        if (await nav.count()) await nav.click();
      }
    }
    await check("vytvoření testovací položky", async () => {
      await page
        .getByRole("checkbox", { name: "Ukládat data náhledu" })
        .check();
      await frame.locator("#title").fill("Fiktivní ověřovací položka");
      if (id === "B") {
        await frame.locator("#qty").fill("2");
        await frame.locator("#price").fill("50");
        const customer = frame.locator("select[required]").first();
        if ((await customer.count()) && !(await customer.inputValue())) {
          const options = await customer
            .locator("option")
            .evaluateAll((choices) =>
              choices.map((choice) => choice.value).filter(Boolean),
            );
          if (options[0]) await customer.selectOption(options[0]);
        }
      }
      await frame.locator("#add").click();
      await expect(
        frame.locator(
          id === "A" ? (unified ? "#task-list" : "#tasks") : "#orders",
        ),
      ).toContainText("Fiktivní ověřovací položka");
    });
    await check("obnovení dat", async () => {
      await click(page, "Restart");
      await openTasks();
      await expect(
        frame.locator(
          id === "A" ? (unified ? "#task-list" : "#tasks") : "#orders",
        ),
      ).toContainText("Fiktivní ověřovací položka");
    });
    if (unified && id === "A") {
      const open = (key) =>
        frame.locator('[data-section="' + key + '"]').click();
      await check("Kanban přesune úkol", async () => {
        await open("tasks");
        await frame.locator("#advance").first().click();
        await expect(frame.locator("#done")).toContainText(
          "Fiktivní ověřovací položka",
        );
      });
      await check("evidence zákazníků", async () => {
        await open("customers");
        await frame.locator("#customer-name").fill("Fiktivní zákazník");
        await frame.locator("#customer-add").click();
        await expect(frame.locator("#customer-list")).toContainText(
          "Fiktivní zákazník",
        );
      });
      await check("zakázky, vyhledávání a filtr", async () => {
        await open("orders");
        await frame.locator("#order-title").fill("Fiktivní zakázka");
        await frame.locator("#order-amount").fill("200");
        await frame.locator("#order-add").click();
        await expect(frame.locator("#order-list")).toContainText(
          "Fiktivní zakázka",
        );
        await frame.locator("#search").fill("neexistující");
        await expect(frame.locator("#order-list")).not.toContainText(
          "Fiktivní zakázka",
        );
        await frame.locator("#search").fill("");
        await frame.locator("#minimum").fill("300");
        await expect(frame.locator("#order-list")).not.toContainText(
          "Fiktivní zakázka",
        );
        await frame.locator("#minimum").fill("0");
        await expect(frame.locator("#order-list")).toContainText(
          "Fiktivní zakázka",
        );
      });
      await check("obsah exportovaného CSV", async () => {
        await open("orders");
        await frame.locator("#export").click();
        const [file] = await Promise.all([
          page.waitForEvent("download", { timeout: 5000 }),
          click(page, "Stáhnout CSV z náhledu"),
        ]);
        assert.match(
          await readFile(await file.path(), "utf8"),
          /Fiktivní zakázka/,
        );
      });
      await check(
        "dashboard skutečně počítá příjmy, výdaje a zůstatek",
        async () => {
          await open("dashboard");
          for (const [selector, value] of [
            ["#income", "200"],
            ["#expenses", "75"],
            ["#net", "125"],
          ])
            await expect(frame.locator(selector)).toContainText(value);
        },
      );
      await check(
        "tmavý motiv přežije restart a mobil umožňuje navigaci",
        async () => {
          await frame.locator("#theme").click();
          await expect(frame.locator("html")).toHaveAttribute(
            "data-theme",
            "dark",
          );
          await click(page, "Restart");
          await expect(frame.locator("html")).toHaveAttribute(
            "data-theme",
            "dark",
          );
          await page.setViewportSize({ width: 390, height: 844 });
          await open("customers");
          await expect(frame.locator("#customer-list")).toContainText(
            "Fiktivní zákazník",
          );
        },
      );
    }
    if (id === "B") {
      await check("součet", () =>
        expect(frame.locator("#total")).toContainText("100"),
      );
      await check("obsah exportovaného CSV", async () => {
        await frame.locator("#export").click();
        const [download] = await Promise.all([
          page.waitForEvent("download"),
          click(page, "Stáhnout CSV z náhledu"),
        ]);
        const csv = await readFile(await download.path(), "utf8");
        assert(csv.includes("Fiktivní ověřovací položka"));
      });
    }
  } else {
    const original = await page.locator(".paper").first().inputValue();
    files = 1;
    lines = original.split("\n").length;
    await check("struktura a tabulky", () => {
      assert(original.split("\n").filter((line) => line.trim()).length >= 75);
      assert((original.match(/^#+ /gm) || []).length >= 6);
      assert((original.match(/^\|.*---/gm) || []).length >= 2);
    });
    await check("cílená úprava", async () => {
      await click(page, "Do kontextu");
      await click(page, "Zpět do chatu");
      await send(
        "Změň text „Limit záloh je 7 dní.“ na „Limit záloh je 14 dní.“.",
      );
      await proposal();
      assert.equal(
        await page.locator(".paper").first().inputValue(),
        original.replace("Limit záloh je 7 dní.", "Limit záloh je 14 dní."),
      );
    });
    await check("obsah DOCX", async () => {
      const file = page.waitForEvent("download");
      await click(page, "DOCX");
      const content = unzipSync(
        new Uint8Array(await readFile(await (await file).path())),
      );
      assert(
        strFromU8(content["word/document.xml"]).includes(
          "Limit záloh je 14 dní.",
        ),
      );
    });
    await check("záloha a obnova v novém prohlížečovém kontextu", async () => {
      await click(page, "Nastavení");
      const file = page.waitForEvent("download");
      await click(page, "Stáhnout zálohu");
      const bytes = await readFile(await (await file).path());
      const clean = await browser.newContext();
      await clean.addCookies([
        {
          name: "desk",
          value: session,
          url: site,
          httpOnly: true,
          sameSite: "Strict",
        },
      ]);
      const restore = await clean.newPage();
      await restore.goto(site);
      await click(restore, "Nastavení");
      await restore.locator('input[type="file"]').setInputFiles({
        name: "VibeDesk.json",
        mimeType: "application/json",
        buffer: bytes,
      });
      const dialog = restore.getByRole("dialog", { name: "Obnovit zálohu" });
      await dialog
        .getByRole("button", { name: "Obnovit", exact: true })
        .click();
      await expect(restore.locator(".paper").first()).toHaveValue(
        /Limit záloh je 14 dní/,
      );
      await clean.close();
    });
  }
} catch (error) {
  console.log(
    JSON.stringify({ id, error: String(error.message).slice(0, 450) }),
  );
  process.exitCode = 1;
} finally {
  clearInterval(checkpointTimer);
  await page
    .locator("footer")
    .filter({ hasText: "Uloženo lokálně" })
    .waitFor({ timeout: 5000 })
    .catch(() => {});
  await backupPending;
  await saveBackup();
  const summary = await page
    .evaluate(
      () =>
        new Promise((resolve, reject) => {
          const req = indexedDB.open("VibeDesk");
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const db = req.result;
            const read = db
              .transaction("desk", "readonly")
              .objectStore("desk")
              .get(1);
            read.onsuccess = () => {
              const root = read.result?.data;
              const project = root?.projects.find(
                ({ id }) => id === root.current,
              );
              const plan = project?.studio.tasks.at(-1)?.plan;
              resolve({
                usage: project?.studio.usage ?? [],
                staged: plan ? Object.keys(plan.filesReady) : [],
                planned: plan?.files.length ?? 0,
              });
              db.close();
            };
            read.onerror = () => reject(read.error);
          };
        }),
    )
    .catch(() => ({ usage: [], staged: [], planned: 0 }));
  const usage = summary.usage;
  const totals = (entries) =>
    Object.fromEntries(["input", "output", "reasoning", "cost"].map((key) => [
      key,
      entries.length && entries.every((entry) => entry[key] != null)
        ? entries.reduce((sum, entry) => sum + entry[key], 0)
        : null,
    ]));
  console.log(
    JSON.stringify({
      id,
      totalMs: Date.now() - started,
      files,
      lines,
      requests: attempts.length,
      currentRun: totals(attempts),
      savedHistory: totals(usage),
      passed,
      failed,
      staged: summary.staged,
      planned: summary.planned,
      usage: usage.map(
        ({
          model,
          actualModel,
          stage,
          outcome,
          ms,
          input,
          output,
          reasoning,
          finish,
          cost,
          http,
        }) => ({
          model,
          actualModel,
          stage,
          outcome,
          ms,
          input,
          output,
          reasoning,
          finish,
          cost,
          http,
        }),
      ),
    }),
  );
  if (failed) process.exitCode = 1;
  await browser.close();
}
