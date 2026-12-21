import { test, expect } from "./workspace-test";
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
});
test("documents and restore", async ({ page: p }) => {
  await p.screenshot({ path: "test-results/desk.png" });
  await p.getByText("Dokument", { exact: true }).click();
  await p.locator(".paper").fill("Původní");
  await expect(
    p.locator("footer").filter({ hasText: "Uloženo lokálně" }),
  ).toBeAttached();
  await p.reload();
  await expect(p.locator(".paper")).toHaveValue("Původní");
  await p.locator(".paper").fill("Nový");
  await p.getByTitle("Zpět").click();
  await expect(p.locator(".paper")).toHaveValue("Původní");
  const dl = p.waitForEvent("download");
  await p.getByText("DOCX", { exact: true }).click();
  const file = await dl;
  p.on("dialog", (d) => d.accept());
  await p.locator("input[type=file]").setInputFiles({
    name: "test.docx",
    mimeType: "application/octet-stream",
    buffer: await (
      await import("node:fs/promises")
    ).readFile(await file.path()),
  });
  await expect(p.getByRole("dialog")).toBeVisible();
  await expect(p.locator(".paper")).toHaveValue(/Původní/);
});
test("spreadsheet and chart", async ({ page: p }) => {
  await p.getByText("Tabulka", { exact: true }).click();
  for (const [k, v] of Object.entries({
    A1: "Den",
    B1: "Cena",
    A2: "Pá",
    B2: "3",
    A3: "So",
    B3: "=B2*4",
  }))
    await p.getByLabel(k, { exact: true }).fill(v);
  await p.getByLabel("A1", { exact: true }).click();
  await p.getByLabel("B3", { exact: true }).click({ modifiers: ["Shift"] });
  await expect(p.getByLabel("B3", { exact: true })).toHaveValue("12");
  await p.getByText("Vytvořit graf").click();
  await expect(p.locator("canvas")).toBeVisible();
});
test("sandbox", async ({ page: p }) => {
  await p.locator(".quick").getByText("Aplikace", { exact: true }).click();
  await p.getByText("Náhled", { exact: true }).click();
  const f = p.frameLocator("iframe");
  await f.getByText("Vyzkoušet").click();
  await expect(f.getByText("Funguje!")).toBeVisible();
  await expect(p.locator("iframe")).toHaveAttribute("sandbox", "allow-scripts");
});
test("preview can be maximized and closed with Escape", async ({ page: p }) => {
  await p.locator(".quick").getByText("Aplikace", { exact: true }).click();
  await p.getByText("Náhled", { exact: true }).click();
  const f = p.frameLocator("iframe");
  await expect(f.getByText("Vyzkoušet")).toBeVisible();
  const before = await p.locator("iframe").boundingBox();
  await p.getByRole("button", { name: "Maximalizovat náhled" }).click();
  const big = await p.locator("iframe").boundingBox();
  expect(big!.height).toBeGreaterThan(before!.height);
  await expect(
    p.getByRole("button", { name: "Zavřít maximalizaci" }),
  ).toBeVisible();
  await f.getByText("Vyzkoušet").click();
  await expect(f.getByText("Funguje!")).toBeVisible();
  // Keys typed inside the sandboxed frame never reach the page, so focus the page first.
  await p.getByText("Živý náhled", { exact: true }).click();
  await p.keyboard.press("Escape");
  await expect(
    p.getByRole("button", { name: "Zavřít maximalizaci" }),
  ).toHaveCount(0);
  await expect(f.getByText("Funguje!")).toBeVisible();
  await expect(p.locator("iframe")).toHaveAttribute("sandbox", "allow-scripts");
});
test("projects, isolation, local backup", async ({ page: p }) => {
  await p.locator(".box textarea").fill("Soukromý koncept");
  await p.getByText("Nastavení", { exact: true }).click();
  const download = p.waitForEvent("download");
  await p.getByText("Stáhnout zálohu").click();
  const file = await download;
  await p.keyboard.press("Escape");
  await p.getByText("Projekty", { exact: true }).click();
  await p.getByText("+ Nový projekt").click();
  const create = p.getByRole("dialog", { name: "Název projektu" });
  await create.getByRole("textbox").fill("Projekt B");
  await create.getByRole("button", { name: "Vytvořit", exact: true }).click();
  await expect(p.locator(".box textarea")).toHaveValue("");
  await expect(
    p.locator("footer").filter({ hasText: "Uloženo lokálně" }),
  ).toBeAttached();
  await p.reload();
  await expect(p.getByText("Projekt B")).toBeVisible();
  await p.getByText("Nastavení", { exact: true }).click();
  p.once("dialog", (d) => d.accept());
  await p.locator("input[type=file]").setInputFiles(await file.path());
  await expect(p.locator(".box textarea")).toHaveValue("Soukromý koncept");
});
test("XLSX round trip", async ({ page: p }) => {
  await p.getByText("Tabulka", { exact: true }).click();
  await p.getByLabel("A1", { exact: true }).fill("8");
  await p.getByLabel("B1", { exact: true }).fill("=A1+1");
  const dl = p.waitForEvent("download");
  await p.getByText("XLSX", { exact: true }).click();
  const f = await dl;
  p.on("dialog", (d) => d.accept());
  await p.locator("input[type=file]").setInputFiles({
    name: "data.xlsx",
    mimeType: "application/octet-stream",
    buffer: await (await import("node:fs/promises")).readFile(await f.path()),
  });
  await expect(p.getByRole("dialog")).toBeVisible();
  await expect(p.getByLabel("B1", { exact: true })).toHaveValue("9");
});
test("PDF text through browser print", async ({ page: p }) => {
  await p.getByText("Dokument", { exact: true }).click();
  await p.locator(".paper").fill("# Zpráva pro tátu");
  await p.getByText("Náhled", { exact: true }).click();
  await expect(p.locator("article")).toContainText("Zpráva");
  const pdf = await p.pdf();
  p.on("dialog", (d) => d.accept());
  await p.locator("input[type=file]").setInputFiles({
    name: "text.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
  await expect(p.getByRole("dialog")).toBeVisible({ timeout: 10000 });
  await expect(p.locator(".paper")).toHaveValue(/Zpráva/);
});
test("streamed mock, model, diff, approval, preview, ZIP", async ({
  page: p,
}) => {
  await p.route("**/api", (route) => {
    const b = route.request().postDataJSON();
    if (b.action === "status")
      return route.fulfill({ json: { auth: true, ai: true } });
    if (b.action === "models")
      return route.fulfill({
        json: [
          { id: "sample", name: "Sample", free: true, context_length: 1000 },
        ],
      });
    expect(b.model).toBe("sample");
    const op = {
      id: "new",
      rev: 0,
      type: "file",
      path: "index.html",
      value: "<button>Test AI</button>",
    };
    return route.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({
          choices: [{ delta: { content: JSON.stringify(op) } }],
        }) +
        "\n\ndata: [DONE]\n\n",
    });
  });
  await expect(
    p.locator("footer").filter({ hasText: "Uloženo lokálně" }),
  ).toBeAttached();
  await p.reload();
  await p.locator(".model").click();
  await p.getByText(/Sample/).click();
  await p.locator(".box textarea").fill("Vytvoř aplikaci");
  await p.getByTitle("Odeslat").click();
  await p.getByText("Zkontrolovat změnu").click();
  await p.getByText("Přijmout", { exact: true }).click();
  await p.getByText("Náhled", { exact: true }).click();
  await expect(p.frameLocator("iframe").getByText("Test AI")).toBeVisible();
  const dl = p.waitForEvent("download");
  await p.getByText("ZIP", { exact: true }).click();
  expect((await dl).suggestedFilename()).toMatch(/zip$/);
});
test("mobile layout", async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await expect(
    p.locator("footer").filter({ hasText: "Uloženo lokálně" }),
  ).toBeAttached();
  await p.reload();
  await expect(p.getByRole("heading", { level: 1 })).toBeVisible();
  await p.screenshot({ path: "test-results/mobile.png" });
  await p.getByText("Dokument", { exact: true }).click();
  await p.getByText("Chat", { exact: true }).click();
  await expect(p.getByText("Editor", { exact: true })).toBeVisible();
});
test("chart follows source changes", async ({ page: p }) => {
  await p.getByText("Tabulka", { exact: true }).click();
  for (const [k, v] of Object.entries({
    A1: "Den",
    B1: "Cena",
    A2: "Pá",
    B2: "3",
    A3: "So",
    B3: "5",
  }))
    await p.getByLabel(k, { exact: true }).fill(v);
  await p.getByLabel("A1", { exact: true }).click();
  await p.getByLabel("B3", { exact: true }).click({ modifiers: ["Shift"] });
  await p.getByText("Vytvořit graf").click();
  const image = () =>
    p.locator("canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const first = await image();
  await p.getByText("Tabulky", { exact: true }).click();
  await p
    .getByRole("dialog")
    .getByText("Nová tabulka", { exact: true })
    .click();
  await p.getByLabel("B2", { exact: true }).fill("50");
  await p.getByText("Grafy", { exact: true }).click();
  await p.getByRole("dialog").getByText("Nový graf", { exact: true }).click();
  await expect.poll(image).not.toBe(first);
});
test("mock stream edits selected text, can undo", async ({ page: p }) => {
  await p.route("**/api", (route) => {
    const b = route.request().postDataJSON();
    if (b.action === "status")
      return route.fulfill({ json: { auth: true, ai: true } });
    const data = JSON.parse(b.messages.at(-1).content.split("\n")[0]);
    expect(data.text).toBe("modrá");
    const op = {
      type: "replace",
      id: data.id,
      rev: data.rev,
      before: data.text,
      value: "zelená",
    };
    return route.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({
          choices: [{ delta: { content: JSON.stringify(op) } }],
        }) +
        "\n\ndata: [DONE]\n\n",
    });
  });
  await expect(
    p.locator("footer").filter({ hasText: "Uloženo lokálně" }),
  ).toBeAttached();
  await p.reload();
  await p.getByText("Dokument", { exact: true }).click();
  await p.locator(".paper").fill("Je modrá.");
  await p
    .locator(".paper")
    .evaluate((e: HTMLTextAreaElement) => e.setSelectionRange(3, 8));
  await p.getByText("Do kontextu").click();
  await p.getByText("Zpět do chatu").click();
  p.on("dialog", (d) => d.accept());
  await p.locator(".box textarea").fill("Změň barvu");
  await p.getByTitle("Odeslat").click();
  await p.getByText("Zkontrolovat změnu").click();
  await p.getByText("Přijmout", { exact: true }).click();
  await expect(p.locator(".paper")).toHaveValue("Je zelená.");
  await p.getByTitle("Zpět", { exact: true }).click();
  await expect(p.locator(".paper")).toHaveValue("Je modrá.");
});
test("Markdown blocks raw scripts and unsafe links", async ({ page: p }) => {
  await p.getByText("Dokument", { exact: true }).click();
  await p
    .locator(".paper")
    .fill(
      '<script>document.body.innerText="BAD"</script>\n\n[odkaz](javascript:alert(1))',
    );
  await p.getByText("Náhled", { exact: true }).click();
  await expect(p.locator("article script")).toHaveCount(0);
  await expect(p.locator("article a")).not.toHaveAttribute(
    "href",
    /javascript:/,
  );
});
test("CSV import and export", async ({ page: p }) => {
  await p.getByText("Tabulky", { exact: true }).click();
  await p.locator("input[type=file]").setInputFiles({
    name: "test.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("A,B\n7,8"),
  });
  await expect(p.getByLabel("B2", { exact: true })).toHaveValue("8");
  const dl = p.waitForEvent("download");
  await p.getByText("CSV", { exact: true }).click();
  expect((await dl).suggestedFilename()).toBe("test.csv");
});
test("interrupted HTML remains raw after reload and cannot be accepted", async ({
  page,
}) => {
  const text =
    "<!doctype html><script>window.bad=true</script>" +
    "x".repeat(24000) +
    "END";
  await page.route("**/api", (route) => {
    const b = route.request().postDataJSON();
    if (b.action === "status")
      return route.fulfill({ json: { auth: true, ai: true } });
    return route.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({ choices: [{ delta: { content: text } }] }) +
        "\n\ndata: <html>\n\n",
    });
  });
  await page.reload();
  await page.locator(".box textarea").fill("HTML");
  await page.getByTitle("Odeslat").click();
  await expect(page.locator("p[role=alert]")).toContainText("HTML");
  await page.reload();
  await expect(page.locator(".assistant pre")).toHaveText(text);
  await expect(page.locator(".assistant script")).toHaveCount(0);
  await expect(page.getByText("Zkontrolovat změnu")).toHaveCount(0);
});
