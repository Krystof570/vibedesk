import { test, expect } from "./workspace-test";
import type { Page } from "@playwright/test";
const click = (p: Page, s: string) =>
  p.getByText(s, { exact: true }).filter({ visible: true }).first().click();
async function shot(p: Page, k: string) {
  if (process.env.SHOTS) {
    await p.waitForTimeout(300);
    await p.screenshot({ path: process.env.SHOTS + "/" + k + ".png" });
  }
}
async function setup(p: Page) {
  p.setDefaultTimeout(4500);
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) =>
    d.accept(d.type() === "prompt" ? d.defaultValue() : undefined),
  );
  await p.route("**/api", (route) => {
    const b = route.request().postDataJSON();
    if (b.action === "status")
      return route.fulfill({
        json: {
          auth: true,
          git: true,
          ai: true,
          providers: [{ name: "OpenRouter", enabled: true, env: "OPENROUTER" }],
        },
      });
    if (b.action === "providerTest")
      return route.fulfill({ json: { models: 1, free: 1 } });
    if (b.action === "models")
      return route.fulfill({
        json: [
          {
            id: "coder",
            vision: true,
            free: true,
            name: "Coder",
            context_length: 32000,
            pricing: { prompt: "0", completion: "0" },
          },
        ],
      });
    if (b.action === "destination")
      return route.fulfill({
        json: { branch: "main", sha: "a".repeat(40), private: true },
      });
    if (b.action === "tree") return route.fulfill({ json: { tree: [] } });
    if (b.action !== "chat") return route.abort();
    const prompt = b.messages.at(-1).content;
    const ref = prompt.startsWith("{")
      ? JSON.parse(prompt.split("\n")[0])
      : null;
    const content =
      b.mode === "DEBUG"
        ? JSON.stringify({
            type: "replace",
            id: ref.id,
            rev: ref.rev,
            path: ref.path,
            before: "throw Error('test-debug')",
            value: "// opraveno",
          })
        : b.mode === "PLAN"
          ? "1. Analyzuj rozpočet\n2. Vysvětli výsledek"
          : b.mode === "AGENT"
            ? "Krok zkontrolován."
            : ref
              ? JSON.stringify({
                  type: "replace",
                  id: ref.id,
                  rev: ref.rev,
                  path: ref.path,
                  before: ref.path ? "Přidat" : "Přímé oslovení.",
                  value: ref.path ? "Zapsat" : "Osobní doporučení.",
                })
              : "Odpověď.";
    return route.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({
          choices: [{ delta: { content }, finish_reason: "stop" }],
          usage: { prompt_tokens: 4, completion_tokens: 10, cost: 0 },
        }) +
        "\n\ndata: [DONE]\n\n",
    });
  });
  await p.goto("/");
  await p.locator("h1").waitFor();
  return errors;
}
test("Agent Studio plans, resumes, completes and shows usage", async ({
  page: p,
}) => {
  const errors = await setup(p);
  const go = (s: string) => click(p, s);
  await shot(p, "home");
  await go("Nástroje Pro");
  await p
    .locator(".menu button")
    .filter({ hasText: "Poskytovatelé AI" })
    .click();
  await go("Test připojení");
  await expect(p.getByText(/1 modelů/)).toBeVisible();
  await p.keyboard.press("Escape");
  await p.locator(".model").click();
  await p.getByLabel("Směrování").selectOption("Coding");
  await p.keyboard.press("Escape");
  await p.getByLabel("Pracovní režim").selectOption("AGENT");
  await p.locator(".box textarea").fill("Zhodnoť rozpočet");
  await p.getByTitle("Odeslat", { exact: true }).click();
  await expect(p.locator(".assistant")).toContainText("Analyzuj");
  await expect(p.locator("footer")).toContainText("Uloženo lokálně");
  await p.reload();
  for (let n = 0; n < 2; n++) {
    await go("Otevřít frontu");
    if (!n) await shot(p, "agent");
    await go("Pokračovat v úkolu");
    await expect(p.locator(".assistant")).toHaveCount(n + 2);
    await expect(p.locator(".assistant").last()).toContainText("zkontrolován");
  }
  await go("Otevřít frontu");
  await expect(p.getByRole("dialog")).toContainText("Dokončeno");
  await p.keyboard.press("Escape");
  await go("Nástroje Pro");
  await p.locator(".menu button").filter({ hasText: "Spotřeba AI" }).click();
  await expect(p.getByRole("dialog")).toContainText("3 požadavků");
  await shot(p, "usage");
  expect(errors).toEqual([]);
});
test("Business Workspace: chapters, expenses, visual edit, diagnostics, recovery and exports", async ({
  page: p,
}) => {
  test.setTimeout(80000);
  const errors = await setup(p),
    go = (s: string) => click(p, s);
  async function item(kind: string, name: string) {
    await p.locator("aside").getByText(kind, { exact: true }).click();
    await p.getByRole("dialog").getByText(name, { exact: true }).click();
  }
  async function download(s: string) {
    const dl = p.waitForEvent("download");
    await go(s);
    expect((await dl).suggestedFilename().toLowerCase()).toContain(
      s.toLowerCase(),
    );
  }
  async function send() {
    await p.getByTitle("Odeslat", { exact: true }).click();
    await go("Zkontrolovat změnu");
    await go("Přijmout");
  }
  await go("Nástroje Pro");
  await go("Vyzkoušet ukázkový projekt");
  await item("Dokumenty", "Podnikatelský plán");
  const paper = p.locator(".paper"),
    before = await paper.inputValue();
  await paper.evaluate((e: HTMLTextAreaElement) => {
    const pos = e.value.indexOf("Přímé");
    e.setSelectionRange(pos, pos + 15);
  });
  await go("Do kontextu");
  await go("Zpět do chatu");
  await p.locator(".box textarea").fill("Změň jen odstavec");
  await send();
  await expect(paper).toHaveValue(
    before.replace("Přímé oslovení.", "Osobní doporučení."),
  );
  await download("DOCX");
  await go("Snímky");
  await go("+ Snímek");
  await p.getByLabel("Titulek snímku").fill("Výhled");
  await download("PPTX");
  await shot(p, "slides");
  await item("Tabulky", "Rozpočet");
  await expect(p.getByLabel("B4", { exact: true })).toHaveValue("25000");
  await download("XLSX");
  await item("Grafy", "Přehled");
  await expect(p.locator("canvas")).toBeVisible();
  await item("Aplikace", "Výdaje");
  await go("Nástroje Pro");
  await go("Body obnovy");
  await go("Vytvořit bod obnovy");
  await p
    .getByRole("dialog", { name: "Název bodu" })
    .getByRole("button", { name: "Vytvořit", exact: true })
    .click();
  await expect(
    p
      .getByRole("dialog", { name: "Body obnovy" })
      .locator("summary")
      .filter({ hasText: "Ruční záloha" }),
  ).toBeVisible();
  await p.keyboard.press("Escape");
  await go("Náhled");
  const f = p.frameLocator("iframe");
  await f.locator("#amount").fill("45");
  await f.locator("#add").click();
  await expect(f.locator("#total")).toHaveText("45");
  await go("Vybrat prvek");
  await f.locator("#add").click();
  await shot(p, "visual");
  await go("Předat výběr AI");
  await p.locator(".box textarea").press("End");
  await p.locator(".box textarea").pressSequentially("Změň na Zapsat");
  await send();
  await expect(f.locator("#add")).toHaveText("Zapsat");
  await go("Kód");
  await go("script.js");
  await p.locator(".cm-content").click();
  await p.keyboard.press("Control+End");
  await p.keyboard.insertText("\nthrow Error('test-debug')");
  await go("Náhled");
  await p.getByText(/Problémy \([1-9]/).click();
  await expect(p.locator(".issues")).toContainText("test-debug");
  await shot(p, "debug");
  await go("Auto Debug · 1 pokus");
  await go("Zkontrolovat změnu");
  await go("Přijmout");
  await expect(f.locator("#add")).toHaveText("Zapsat");
  await expect(p.getByText("Problémy (0)", { exact: true })).toBeVisible();
  await f.locator("#amount").fill("88");
  await f.locator("#add").click();
  await expect(f.locator("#total")).toHaveText("88");
  expect(errors.splice(0)).toEqual(["test-debug"]);
  await go("Nástroje Pro");
  await go("Body obnovy");
  await p
    .getByRole("dialog")
    .locator("summary")
    .filter({ hasText: "Ruční záloha" })
    .first()
    .click();
  await p
    .getByRole("dialog")
    .getByText("Obnovit projekt", { exact: true })
    .filter({ visible: true })
    .click();
  await item("Aplikace", "Výdaje");
  await go("Náhled");
  await expect(f.locator("#add")).toHaveText("Přidat");
  await go("Problémy (0)");
  await download("ZIP");
  await expect(p.getByLabel("Pracovní režim")).toHaveValue("EDIT");
  await p.locator(".box textarea").fill("Ulož na GitHub demo/business");
  await p.getByTitle("Odeslat", { exact: true }).click();
  await expect(p.locator(".gitSave details")).toHaveCount(3);
  await shot(p, "github");
  await expect(p.locator("footer")).toContainText("Uloženo lokálně");
  await p.reload();
  await expect(p.getByText(/Business Workspace/).first()).toBeVisible();
  await item("Dokumenty", "Podnikatelský plán");
  await expect(paper).toHaveValue(/Osobní doporučení/);
  expect(errors).toEqual([]);
});
test("ASK cannot modify files and limits stop the next request", async ({
  page: p,
}) => {
  await setup(p);
  await p.getByLabel("Pracovní režim").selectOption("ASK");
  await p.route("**/api", (route) =>
    route.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({
          choices: [
            {
              delta: {
                content: JSON.stringify({
                  type: "create",
                  id: "new",
                  rev: 0,
                  value: "A",
                }),
              },
              finish_reason: "stop",
            },
          ],
        }) +
        "\n\ndata: [DONE]\n\n",
    }),
  );
  await p.locator(".box textarea").fill("Pouze odpověz");
  await p.getByTitle("Odeslat", { exact: true }).click();
  await expect(p.locator(".assistant")).toContainText("Dokončeno");
  await expect(p.getByText("Zkontrolovat změnu")).toHaveCount(0);
  await click(p, "Nástroje Pro");
  await p.locator(".menu button").filter({ hasText: "Spotřeba AI" }).click();
  await p.getByLabel("Počet požadavků").fill("1");
  await p.keyboard.press("Escape");
  await p.locator(".box textarea").fill("Pokus");
  await p.getByTitle("Odeslat", { exact: true }).click();
  await expect(p.locator("p[role=alert]")).toContainText("Denní limit");
});
test("router offers another free model after a failed automatic selection and keeps the prompt", async ({
  page: p,
}) => {
  await setup(p);
  const sent: string[] = [];
  await p.route("**/api", (route) => {
    const b = route.request().postDataJSON();
    if (b.action === "models")
      return route.fulfill({
        json: ["coder", "backup", "ready", "paid"].map((id) => ({
          id,
          name: id,
          free: id !== "paid",
          context_length: 32000,
          pricing: {},
        })),
      });
    if (b.action !== "chat") return route.fallback();
    sent.push(b.model);
    if (sent.length === 1)
      return route.fulfill({
        status: 503,
        json: { error: "Model mimo provoz" },
      });
    expect(b.messages.at(-1).content).toContain("Můj původní text");
    expect(b.paid).toBe(false);
    if (b.model === "backup")
      return route.fulfill({
        status: 429,
        json: { error: "Model má vyčerpanou kvótu" },
      });
    return route.fulfill({
      contentType: "text/event-stream",
      body: 'data: {"choices":[{"delta":{"content":"OK"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',
    });
  });
  await p.locator(".model").click();
  await p.getByLabel("Směrování").selectOption("Coding");
  await p.keyboard.press("Escape");
  await p.locator(".box textarea").fill("Můj původní text");
  await p.getByTitle("Odeslat", { exact: true }).click();
  await click(p, "Najít alternativu zdarma");
  await click(p, "Použít model");
  await expect(p.locator(".model")).toContainText("backup");
  await click(p, "Pokračovat v generování");
  await expect(p.getByText(/vyčerpanou kvótu/)).toBeVisible();
  expect(sent).toEqual(["coder", "backup"]);
  await click(p, "Najít alternativu zdarma");
  await click(p, "Použít model");
  await expect(p.locator(".model")).toContainText("ready");
  await click(p, "Pokračovat v generování");
  await expect(p.locator(".assistant").last()).toContainText("Dokončeno");
  expect(sent).toEqual(["coder", "backup", "ready"]);
});
test("Vision re-encodes a local image, then removes it from subsequent requests", async ({
  page: p,
}) => {
  await setup(p);
  const images: (string | undefined)[] = [];
  await p.route("**/api", (route) => {
    const b = route.request().postDataJSON();
    if (b.action === "chat") images.push(b.image);
    return route.fallback();
  });
  await p.locator(".model").click();
  await p.getByLabel("Směrování").selectOption("Vision");
  await p.keyboard.press("Escape");
  await p
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "obrazek.png",
      mimeType: "image/png",
      buffer: await p.locator("h1").screenshot(),
    });
  await expect(p.getByTitle("Odebrat obrázek")).toBeVisible();
  for (let n = 1; n < 3; n++) {
    await p.locator(".box textarea").fill("Test " + n);
    await p.getByTitle("Odeslat", { exact: true }).click();
    await expect(p.locator(".assistant")).toHaveCount(n);
    await expect(p.locator(".assistant").last()).toContainText("Dokončeno");
  }
  expect(images[0]).toMatch(/^data:image\/jpeg;base64,\/9j\//);
  expect(images[1]).toBeUndefined();
});
test("rich draft survives reload without overwriting the Markdown source", async ({
  page: p,
}) => {
  const errors = await setup(p);
  await click(p, "Dokument");
  await p.locator(".paper").fill("# Původní");
  await click(p, "Vizuální úpravy");
  await p.getByLabel("Vizuální koncept").fill("Rozpracovaný obsah");
  await expect(p.locator("footer")).toContainText("Uloženo lokálně");
  await p.reload();
  await expect(p.locator(".paper")).toHaveValue("# Původní");
  await click(p, "Pokračovat v konceptu");
  await expect(p.getByLabel("Vizuální koncept")).toContainText(
    "Rozpracovaný obsah",
  );
  await click(p, "Převést do Markdownu");
  await expect(p.locator(".paper")).toHaveValue("# Rozpracovaný obsah");
  expect(errors).toEqual([]);
});

test("autonomous job checkpoints safe local writes, stops on quota and resumes the remaining step", async ({
  page: p,
}) => {
  const start = new Date();
  await p.clock.setFixedTime(start);
  await setup(p);
  let planning = 0;
  let edits = 0;
  await p.route("**/api", (route) => {
    const b = route.request().postDataJSON();
    if (b.action !== "chat") return route.fallback();
    expect(b.paid).toBe(false);
    expect(b.outputLimit).toBeGreaterThanOrEqual(256);
    let text: string;
    if (b.mode === "PLAN") {
      planning++;
      text = "1. Vytvoř návrh\n2. Zvaž další požadavky";
    } else if (!edits++) {
      text = JSON.stringify({
        type: "create",
        id: "new",
        rev: 0,
        name: "Výsledný návrh",
        value: "# Zahájení\nRozpočet v Kč.",
      });
    } else if (edits === 2) {
      return route.fulfill({ status: 429, json: { error: "Kvóta vyčerpána" } });
    } else {
      expect(b.messages.at(-1).content).toContain("Zvaž další požadavky");
      expect(b.messages.at(-1).content).toContain("Rozpočet v Kč.");
      text = "Zkontroluj rozpočet s klientem.";
    }
    return route.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({
          choices: [{ delta: { content: text }, finish_reason: "stop" }],
          usage: { prompt_tokens: 120, completion_tokens: 10, cost: 0 },
        }) +
        "\n\ndata: [DONE]\n\n",
    });
  });
  await p
    .getByRole("button", { name: /Agent Studio/ })
    .first()
    .click();
  await click(p, "Pravidla běhu");
  await p.getByLabel("Automaticky pokračovat").check();
  await p.getByLabel(/Povolit ověřené lokální úpravy/).check();
  await p.keyboard.press("Escape");
  await p.getByLabel("Pracovní režim").selectOption("AGENT");
  await p
    .locator(".box textarea")
    .fill("Připrav návrh rozpočtu a posuď další požadavky.");
  await p.getByTitle("Odeslat", { exact: true }).click();
  await expect(p.locator("p[role=alert]")).toContainText("429");
  await expect(p.locator("footer")).toContainText("Uloženo lokálně");
  await p.reload();
  await p
    .getByRole("button", { name: /Agent Studio/ })
    .first()
    .click();
  await expect(p.getByRole("dialog")).toContainText(
    "Čeká na dostupnost poskytovatele",
  );
  await click(p, "Pokračovat v úkolu");
  await expect(p.getByText(/Zkus pokračovat za 60 s/)).toBeVisible();
  expect(edits).toBe(2);
  await p.clock.setFixedTime(new Date(start.getTime() + 61000));
  await p
    .getByRole("button", { name: /Agent Studio/ })
    .first()
    .click();
  await click(p, "Pokračovat v úkolu");
  await expect(p.locator(".assistant").last()).toContainText(
    "Zkontroluj rozpočet",
  );
  await p
    .getByRole("button", { name: /Agent Studio/ })
    .first()
    .click();
  await expect(p.getByRole("dialog")).toContainText("Dokončeno");
  expect(planning).toBe(1);
  expect(edits).toBe(3);
  await p.keyboard.press("Escape");
  await click(p, "Nástroje Pro");
  await click(p, "Body obnovy");
  await expect(p.getByRole("dialog")).toContainText("Před AI · Výsledný návrh");
});

test("document action replaces the selected occurrence with revision safety", async ({
  page: p,
}) => {
  await setup(p);
  await click(p, "Dokument");
  await p
    .locator(".paper")
    .fill("# První\nStejný text.\n\n# Druhá\nStejný text.");
  await p.route("**/api", (route) => {
    const b = route.request().postDataJSON();
    if (b.action !== "chat") return route.fallback();
    expect(b.strictEdit).toBe(true);
    const ref = JSON.parse(b.messages.at(-1).content.split("\n")[0]);
    const content = JSON.stringify({
      type: "replace",
      id: ref.id,
      rev: ref.rev,
      path: "",
      before: "Stejný text.",
      value: "Druhý text.",
    });
    return route.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({
          choices: [{ delta: { content }, finish_reason: "stop" }],
        }) +
        "\n\ndata: [DONE]\n\n",
    });
  });
  await p.locator(".paper").press("Control+End");
  await p.locator(".paper").press("Shift+Home");
  await click(p, "Zkrátit");
  await click(p, "Zpět do chatu");
  await p.getByTitle("Odeslat", { exact: true }).click();
  await click(p, "Zkontrolovat změnu");
  await click(p, "Přijmout");
  await expect(p.locator(".paper")).toHaveValue(
    "# První\nStejný text.\n\n# Druhá\nDruhý text.",
  );
  await p.getByTitle("Zpět", { exact: true }).click();
  await expect(p.locator(".paper")).toHaveValue(
    "# První\nStejný text.\n\n# Druhá\nStejný text.",
  );
});

test("React TSX local imports compile inside an opaque interactive preview", async ({
  page: p,
}) => {
  await setup(p);
  const { zipSync, strToU8 } = await import("fflate");
  await p
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "lokalni-react.zip",
      mimeType: "application/zip",
      buffer: Buffer.from(
        zipSync({
          "index.html": strToU8(
            '<meta charset="utf-8"><div id="root"></div><script type="module" src="/src/main.tsx"></script>',
          ),
          "src/main.tsx": strToU8(
            'import React from "react"; import { createRoot } from "react-dom/client"; import App from "./App"; createRoot(document.querySelector("#root")!).render(<App />);',
          ),
          "src/App.tsx": strToU8(
            'import {useState} from "react"; import "./theme.css"; export default function App(){ const [value,setValue]=useState<number>(0); return <button onClick={()=>setValue(value+1)}>Počet {value}</button>; }',
          ),
          "src/theme.css": strToU8("button {color: rebeccapurple}"),
        }),
      ),
    });
  await expect(p.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await p.keyboard.press("Escape");
  await click(p, "Náhled");
  const frame = p.frameLocator("iframe");
  await frame
    .getByRole("button", { name: "Počet 0" })
    .click({ timeout: 15000 });
  const button = frame.getByRole("button", { name: "Počet 1" });
  await expect(button).toHaveCSS("color", "rgb(102, 51, 153)");
  await expect(p.locator("iframe")).toHaveAttribute("sandbox", "allow-scripts");
  expect(
    await button.evaluate(() => {
      try {
        void parent.document.body;
        return false;
      } catch {
        return true;
      }
    }),
  ).toBe(true);
});

test("Office exports contain editable Czech text, slide order and formulas", async ({
  page: p,
}) => {
  const { unzipSync, strFromU8 } = await import("fflate");
  const { readFile } = await import("node:fs/promises");
  await setup(p);
  const files = async (button: string) => {
    const requested = p.waitForEvent("download");
    await click(p, button);
    const d = await requested;
    const bytes = await readFile((await d.path())!);
    return { bytes, members: unzipSync(bytes) };
  };
  await click(p, "Nástroje Pro");
  await click(p, "Vyzkoušet ukázkový projekt");
  await p.locator("aside").getByText("Dokumenty", { exact: true }).click();
  await click(p, "Prezentace · Měsíční rozpočet");
  const doc = await files("DOCX");
  const xml = strFromU8(doc.members["word/document.xml"]);
  expect(xml).toContain("Měsíční rozpočet");
  expect(xml).toContain("w:pStyle");
  expect(xml).toContain("<w:tbl>");
  await click(p, "Snímky");
  const slides = await files("PPTX");
  expect(strFromU8(slides.members["ppt/slides/slide1.xml"])).toContain(
    "Měsíční rozpočet",
  );
  expect(strFromU8(slides.members["ppt/slides/slide2.xml"])).toContain(
    "Výhled",
  );
  expect(strFromU8(slides.members["ppt/slides/slide2.xml"])).toContain(
    "<a:tbl>",
  );
  await p.locator('input[type="file"]').first().setInputFiles({
    name: "prezentace.pptx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    buffer: slides.bytes,
  });
  await expect(p.locator(".paper")).toHaveValue(
    /^# Měsíční rozpočet[\s\S]+---\n# Výhled[\s\S]+Náklady/,
  );
  await p.keyboard.press("Escape");
  await p.locator("aside").getByText("Tabulky", { exact: true }).click();
  await click(p, "Rozpočet");
  const book = await files("XLSX");
  expect(strFromU8(book.members["xl/worksheets/sheet1.xml"])).toContain(
    "<f>B2-B3</f>",
  );
  expect(strFromU8(book.members["xl/sharedStrings.xml"])).toContain("Náklady");
});

test("AI creates and edits files, removal requires review, and undo restores the saved source", async ({
  page: p,
}) => {
  await setup(p);
  let request = 0;
  let operation: Record<string, unknown>;
  await p.route("**/api", (route) => {
    const b = route.request().postDataJSON();
    if (b.action !== "chat") return route.fallback();
    request++;
    const prompt = b.messages.at(-1).content;
    const ref = prompt.startsWith("{")
      ? JSON.parse(prompt.split("\n")[0])
      : null;
    const content =
      request === 1
        ? '@@APP {"id":"new","rev":0,"name":"Dílna"}\n@@FILE index.html\n<h1>Dílna</h1>\n@@END\n@@FILE extra.css\nbody{color:black}\n@@END\n@@DONE'
        : JSON.stringify(
            (operation = {
              ...operation,
              id: ref.id,
              rev: ref.rev,
              path: ref.path,
            }),
          );
    return route.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({
          choices: [{ delta: { content }, finish_reason: "stop" }],
        }) +
        "\n\ndata: [DONE]\n\n",
    });
  });
  const clickText = (label: string) => click(p, label);
  const send = async (text: string) => {
    await p.locator(".box textarea").fill(text);
    await p.getByTitle("Odeslat", { exact: true }).click();
    await clickText("Zkontrolovat změnu");
  };
  await send("Vytvoř vícesouborovou aplikaci.");
  await clickText("Přijmout");
  await clickText("index.html");
  await clickText("Do kontextu");
  await clickText("Zpět do chatu");
  operation = { type: "replace", before: "Dílna", value: "Moje dílna" };
  await send("Uprav nadpis.");
  await clickText("Přijmout");
  await expect(p.locator(".cm-content")).toContainText("Moje dílna");
  await clickText("extra.css");
  await clickText("Do kontextu");
  await clickText("Zpět do chatu");
  operation = { type: "deleteFile" };
  await send("Odeber tenhle soubor.");
  await expect(p.getByRole("dialog")).toContainText(
    "bude odebrán z místní aplikace",
  );
  await p.keyboard.press("Escape");
  await expect(p.locator(".cm-content")).toContainText("color:black");
  await clickText("Zkontrolovat změnu");
  await clickText("Přijmout");
  await expect(
    p.getByRole("button", { name: "extra.css", exact: true }),
  ).toHaveCount(0);
  await expect(p.locator("footer")).toContainText("Uloženo lokálně");
  await p.reload();
  await expect(
    p.getByRole("button", { name: "extra.css", exact: true }),
  ).toHaveCount(0);
  await p.getByTitle("Zpět", { exact: true }).click();
  await expect(
    p.getByRole("button", { name: "extra.css", exact: true }),
  ).toBeVisible();
  expect(request).toBe(3);
});

test("rapid double send and a provider cooldown do not issue extra requests", async ({
  page: p,
}) => {
  await setup(p);
  let catalog = 0;
  let chats = 0;
  await p.route("**/api", async (route) => {
    const b = route.request().postDataJSON();
    if (b.action === "models") {
      catalog++;
      await new Promise((resolve) => setTimeout(resolve, 200));
      return route.fulfill({
        json: [
          {
            id: "sample",
            name: "Sample",
            free: true,
            context_length: 32000,
            pricing: {},
          },
        ],
      });
    }
    if (b.action === "chat") {
      chats++;
      return route.fulfill({
        status: 429,
        headers: { "retry-after": "30" },
        json: { error: "Kvóta" },
      });
    }
    return route.fallback();
  });
  await p.locator(".model").click();
  await p.getByLabel("Směrování").selectOption("Coding");
  await p.keyboard.press("Escape");
  const baseline = catalog;
  await p.locator(".box textarea").fill("Zkus jeden požadavek.");
  await p.getByTitle("Odeslat", { exact: true }).evaluate((button) => {
    (button as HTMLButtonElement).click();
    (button as HTMLButtonElement).click();
  });
  await expect(p.locator("p[role=alert]")).toContainText("429");
  expect(catalog - baseline).toBe(1);
  expect(chats).toBe(1);
  await click(p, "Pokračovat v generování");
  await expect(p.getByText(/Zkus pokračovat za/)).toBeVisible();
  expect(chats).toBe(1);
});
