import { expect, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";

const model = {
  id: "test:free", name: "Zkušební Vision", free: true, vision: true,
  context_length: 32000, max: 4096, params: ["max_tokens"], pricing: { prompt: 0, completion: 0 },
};
const status = {
  auth: true, ai: true, paidEnabled: false,
  providers: [{ name: "OpenRouter", enabled: true, env: "OPENROUTER" }],
};
const stream = (content: string) => ({
  contentType: "text/event-stream",
  body: "data: " + JSON.stringify({
    choices: [{ delta: { content }, finish_reason: "stop" }],
  }) + "\n\ndata: [DONE]\n\n",
});

test("restricted preview capture requires consent and proposes a revision-guarded edit that passes a real browser check", async ({ page }) => {
  let requests = 0;
  await page.addInitScript(() => {
    const surface = document.createElement("canvas");
    surface.width = 480;
    surface.height = 316;
    const ctx = surface.getContext("2d")!;
    Object.defineProperty(window, "RestrictionTarget", { value: {
      fromElement: async (target: HTMLIFrameElement) => {
        if (target.title !== "Živý náhled") throw Error("Capture must target the preview");
        return { allowed: true };
      },
    } });
    Object.defineProperty(navigator.mediaDevices, "getDisplayMedia", { value: async () => {
      const capture = surface.captureStream(10);
      const track = capture.getVideoTracks()[0];
      let counter = 0;
      const timer = setInterval(() => {
        ctx.fillStyle = "#eee";
        ctx.fillRect(0, 0, 480, 316);
        ctx.fillStyle = "#222";
        ctx.fillText("Fiktivní snímek " + counter++, 20, 20);
      }, 60);
      const stop = track.stop.bind(track);
      Object.defineProperties(track, {
        getSettings: { value: () => ({ displaySurface: "browser" }) },
        restrictTo: { value: async (target: { allowed: boolean }) => {
          if (!target.allowed) throw Error("Unrestricted capture");
          window.sessionStorage.setItem("test:restricted", "true");
        } },
        stop: { value: () => {
          clearInterval(timer);
          window.sessionStorage.setItem("test:capture-stopped", "true");
          stop();
        } },
      });
      return capture;
    } });
  });
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "models") return route.fulfill({ json: [model] });
    if (body.action !== "chat") return route.fulfill({ json: status });
    requests++;
    expect(body.paid).toBe(false);
    if (requests === 1) {
      expect(body.image).toMatch(/^data:image\/jpeg;base64,/);
      expect(body.messages.at(-1).content).toContain("pouze JSON");
      return route.fulfill(stream(JSON.stringify({ findings: [{
        area: "Tlačítko", evidence: "Nápis Pozdrav je v horní části.",
        change: "Zpřesni nápis na tlačítku v index.html.",
      }] })));
    }
    expect(body.image).toBeUndefined();
    const source = body.messages.at(-1).content.split("\n")
      .filter((line: string) => line.startsWith('{"id":')).map((line: string) => JSON.parse(line))
      .find((entry: { path?: string }) => entry.path === "index.html");
    expect(source).toBeDefined();
    return route.fulfill(stream(JSON.stringify({
      type: "replace", id: source.id, rev: source.rev, path: source.path,
      before: ">Pozdrav</button>", value: ">Ověřit pozdrav</button>",
    })));
  });
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles({
    name: "Ověření snímku.zip", mimeType: "application/zip",
    buffer: Buffer.from(zipSync({ "index.html": strToU8(
      '<h1>Test náhledu</h1><button id="start">Pozdrav</button><output id="out"></output><script>start.onclick=()=>out.textContent="Ahoj"</script>',
    ) })),
  });
  await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByText("Náhled", { exact: true }).click();
  const frame = page.locator('iframe[title="Živý náhled"]');
  await expect(frame).toHaveAttribute("aria-busy", "false");
  await page.getByRole("button", { name: "Zachytit náhled pro AI" }).click();
  await expect(page.getByAltText("Vybraný obrázek")).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("test:restricted"))).toBe("true");
  expect(await page.evaluate(() => sessionStorage.getItem("test:capture-stopped"))).toBe("true");
  expect(requests).toBe(0);
  const consent = page.getByRole("dialog", { name: "Odeslat zadání k AI" });
  await page.getByTitle("Odeslat", { exact: true }).click();
  await expect(consent).toContainText("včetně přiloženého obrázku");
  expect(requests).toBe(0);
  await consent.getByRole("button", { name: "Odeslat k AI", exact: true }).click();
  await expect(page.getByText("Vizuální posouzení skutečného snímku")).toBeVisible();
  await page.getByRole("button", { name: "Připravit vizuální úpravu" }).click();
  await page.getByTitle("Odeslat", { exact: true }).click();
  await consent.getByRole("button", { name: "Odeslat k AI", exact: true }).click();
  await page.getByText("Zkontrolovat změnu", { exact: true }).click();
  const review = page.getByRole("dialog", { name: "Návrh změny" });
  await expect(review).toContainText("Prošlo · Spuštění bez výjimky");
  await review.getByRole("button", { name: "Přijmout", exact: true }).click();
  await expect(frame).toHaveAttribute("sandbox", "allow-scripts");
  await frame.contentFrame().getByRole("button", { name: "Ověřit pozdrav" }).click();
  await expect(frame.contentFrame().locator("#out")).toHaveText("Ahoj");
  expect(requests).toBe(2);
});

test("model benchmark fails a static imitation and passes only a functional click result", async ({ page }) => {
  let requests = 0;
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "models") return route.fulfill({ json: [model] });
    if (body.action !== "chat") return route.fulfill({ json: status });
    requests++;
    const handler = requests === 1 ? "" : '<script>start.onclick=()=>output.textContent="Ahoj"</script>';
    return route.fulfill(stream(JSON.stringify({ type: "file", id: "new", rev: 0, path: "index.html",
      value: '<button id="start">Pozdrav</button><output id="output">Čeká</output>' + handler,
    })));
  });
  await page.goto("/");
  await page.getByText("Nástroje Pro", { exact: true }).click();
  await page.getByText("Testy modelů", { exact: true }).click();
  await page.getByRole("button", { name: "Načíst modely zdarma" }).click();
  const run = page.getByRole("button", { name: "Spustit jeden test" });
  for (const result of ["Funkční kontrola v prohlížeči selhala.", "Funkční kontrola v prohlížeči prošla."]) {
    await run.click();
    await page.getByRole("dialog", { name: "Odeslat testovací data" })
      .getByRole("button", { name: "Spustit test", exact: true }).click();
    await expect(page.getByText(result, { exact: true })).toBeVisible();
  }
  expect(requests).toBe(2);
});

test("a Czech edit beginning with a file location sends a revision-scoped request", async ({ page }) => {
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "models") return route.fulfill({ json: [model] });
    if (body.action !== "chat") return route.fulfill({ json: status });
    expect(body.targetedEdit).toBe(true);
    expect(body.paid).toBe(false);
    const source = body.messages.at(-1).content.split("\n")
      .filter((line: string) => line.startsWith('{"id":')).map((line: string) => JSON.parse(line))
      .find((entry: { path?: string }) => entry.path === "cenik.html");
    expect(source.text).toContain("<p>900 Kč</p>");
    return route.fulfill(stream(JSON.stringify({
      type: "replace", id: source.id, rev: source.rev, path: source.path,
      before: "<p>900 Kč</p>", value: "<p>800 Kč</p>",
    })));
  });
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles({
    name: "Fiktivní ceník.zip", mimeType: "application/zip",
    buffer: Buffer.from(zipSync({
      "index.html": strToU8('<a href="cenik.html">Ceník</a>'),
      "cenik.html": strToU8("<!doctype html><h1>Ceník</h1><p>900 Kč</p>"),
    })),
  });
  await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel("Pracovní režim").selectOption("EDIT");
  await page.locator(".box textarea").fill("V souboru cenik.html změň cenu na 800 Kč.");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await page.getByRole("dialog", { name: "Odeslat zadání k AI" })
    .getByRole("button", { name: "Odeslat k AI", exact: true }).click();
  await page.getByText("Zkontrolovat změnu", { exact: true }).click();
  await page.getByRole("dialog", { name: "Návrh změny" })
    .getByRole("button", { name: "Přijmout", exact: true }).click();
  await page.getByText("Náhled", { exact: true }).click();
  await page.getByLabel("Stránka náhledu").selectOption("cenik.html");
  await expect(page.frameLocator('iframe[title="Živý náhled"]').getByText("800 Kč")).toBeVisible();
});

test("an ineffective result is reported and one explicit repair fixes it", async ({ page }) => {
  let calls = 0;
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "models") return route.fulfill({ json: [model] });
    if (body.action !== "chat") return route.fulfill({ json: status });
    expect(body.targetedEdit).toBe(true);
    expect(body.paid).toBe(false);
    const source = body.messages.at(-1).content.split("\n")
      .filter((line: string) => line.startsWith('{"id":')).map((line: string) => JSON.parse(line))
      .find((entry: { path?: string }) => entry.path === "cenik.html");
    expect(source.text).toContain("<p>900 Kč</p>");
    return route.fulfill(stream(JSON.stringify({
      type: "replace", id: source.id, rev: source.rev, path: source.path,
      before: "<p>900 Kč</p>", value: ++calls === 1 ? "<p>850 Kč</p>" : "<p>800 Kč</p>",
    })));
  });
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles({
    name: "Fiktivní ceník.zip", mimeType: "application/zip",
    buffer: Buffer.from(zipSync({
      "index.html": strToU8('<a href="cenik.html">Ceník</a>'),
      "cenik.html": strToU8("<!doctype html><h1>Ceník</h1><p>900 Kč</p>"),
    })),
  });
  await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel("Pracovní režim").selectOption("EDIT");
  await page.locator(".box textarea").fill("V souboru cenik.html změň cenu na 800 Kč.");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await page.getByRole("dialog", { name: "Odeslat zadání k AI" })
    .getByRole("button", { name: "Odeslat k AI", exact: true }).click();
  await page.getByText("Zkontrolovat změnu", { exact: true }).click();
  const review = page.getByRole("dialog", { name: "Návrh změny" });
  await expect(review.getByLabel("Kontrola zadání")).toContainText("800 Kč");
  await review.getByRole("button", { name: "Nechat AI opravit" }).click();
  await page.getByRole("dialog", { name: "Odeslat zadání k AI" })
    .getByRole("button", { name: "Odeslat k AI", exact: true }).click();
  const proposals = page.getByText("Zkontrolovat změnu", { exact: true });
  await expect(proposals).toHaveCount(2);
  await proposals.last().click();
  await expect(review.getByLabel("Kontrola zadání")).toHaveCount(0);
  await expect(review.getByText(/Prošlo · Spuštění bez výjimky/)).toBeVisible();
  await review.getByRole("button", { name: "Přijmout", exact: true }).click();
  expect(calls).toBe(2);
  await page.getByText("Náhled", { exact: true }).click();
  await page.getByLabel("Stránka náhledu").selectOption("cenik.html");
  await expect(page.frameLocator('iframe[title="Živý náhled"]').getByText("800 Kč")).toBeVisible();
});

test("one approved change edits six named pages and leaves the other page intact", async ({ page }) => {
  const paths = ["index.html", "tym.html", "cenik.html", "kontakt.html", "sluzby.html", "aktuality.html"];
  const before = "<h1>Starý nadpis</h1>";
  const value = "<h1>Nový nadpis</h1>";
  let requests = 0;
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "models") return route.fulfill({ json: [model] });
    if (body.action !== "chat") return route.fulfill({ json: status });
    requests++;
    expect(body.targetedEdit).toBe(true);
    expect(body.paid).toBe(false);
    const entries = body.messages.at(-1).content.split("\n")
      .filter((line: string) => line.startsWith('{"id":'))
      .map((line: string) => JSON.parse(line));
    expect(new Set(entries.map(({ path }: { path: string }) => path))).toEqual(new Set(paths));
    expect(entries.every((entry: { text: string }) => entry.text.includes(before))).toBe(true);
    return route.fulfill(stream(JSON.stringify({
      type: "replaceBatch", id: entries[0].id, rev: entries[0].rev,
      edits: paths.map((path) => ({ path, before, value })),
    })));
  });
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles({
    name: "Vícestránkový web.zip", mimeType: "application/zip",
    buffer: Buffer.from(zipSync({
      ...Object.fromEntries(paths.map((path) => [path, strToU8(before)])),
      "archiv.html": strToU8("<h1>Archiv zpráv</h1>"),
    })),
  });
  await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel("Pracovní režim").selectOption("EDIT");
  await page.locator(".box textarea").fill(
    "Změň nadpis na „Nový nadpis“ v souborech " + paths.join(", ") + ".",
  );
  await page.getByTitle("Odeslat", { exact: true }).click();
  await page.getByRole("dialog", { name: "Odeslat zadání k AI" })
    .getByRole("button", { name: "Odeslat k AI", exact: true }).click();
  await page.getByText("Zkontrolovat změnu", { exact: true }).click();
  const review = page.getByRole("dialog", { name: "Návrh změny" });
  await expect(review.getByText(/Prošlo · Spuštění bez výjimky/)).toBeVisible();
  await review.getByRole("button", { name: "Přijmout", exact: true }).click();
  await page.getByText("Náhled", { exact: true }).click();
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  for (const path of paths) {
    await page.getByLabel("Stránka náhledu").selectOption(path);
    await expect(frame.getByRole("heading", { name: "Nový nadpis" })).toBeVisible();
  }
  await page.getByLabel("Stránka náhledu").selectOption("archiv.html");
  await expect(frame.getByRole("heading", { name: "Archiv zpráv" })).toBeVisible();
  expect(requests).toBe(1);
});
