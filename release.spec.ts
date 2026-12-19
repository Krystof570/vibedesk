import { test, expect } from "@playwright/test";
import { unzipSync, strFromU8 } from "fflate";
import { readFile } from "node:fs/promises";

test("long Czech document stays targeted and can be restored in a fresh profile", async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", (dialog) => dialog.accept(dialog.defaultValue()));
  await page.route("**/api", (route) => {
    const body = route.request().postDataJSON();
    if (body.action === "status")
      return route.fulfill({ json: { auth: true, git: false, ai: true } });
    if (body.action !== "chat") return route.abort();
    const [context] = body.messages.at(-1).content.split("\n");
    const reference = JSON.parse(context);
    expect(reference.text).toBe("Kapitola k úpravě.");
    const partial = {
      type: "replace",
      id: reference.id,
      rev: reference.rev,
      before: reference.text,
      value: "Aktualizovaná kapitola.",
    };
    return route.fulfill({
      contentType: "text/event-stream",
      body:
        "data: " +
        JSON.stringify({
          choices: [
            {
              delta: { content: JSON.stringify(partial) },
              finish_reason: "stop",
            },
          ],
        }) +
        "\n\ndata: [DONE]\n\n",
    });
  });
  const click = (label: string) =>
    page
      .getByText(label, { exact: true })
      .filter({ visible: true })
      .first()
      .click();
  await page.goto("/");
  await click("Dokument");
  const paper = page.locator(".paper");
  const original =
    Array.from(
      { length: 35 },
      (_, i) =>
        "# " +
        (i + 1) +
        ". Kapitola\n\n" +
        "Příliš žluťoučký kůň úpěl ďábelské ódy. ".repeat(110),
    ).join("\n\n") + "\n\nKapitola k úpravě.";
  await paper.fill(original);
  await paper.press("Control+End");
  await paper.press("Shift+Home");
  await click("Vylepšit");
  await click("Zpět do chatu");
  await page.getByTitle("Odeslat", { exact: true }).click();
  await click("Zkontrolovat změnu");
  await click("Přijmout");
  await expect(paper).toHaveValue(
    original.replace("Kapitola k úpravě.", "Aktualizovaná kapitola."),
  );
  await page.getByTitle("Zpět", { exact: true }).click();
  await expect(paper).toHaveValue(original);
  await paper.press("Control+End");
  await click("Tabulka");
  await expect(paper).toHaveValue(/\| A \| B \|/);
  const docx = page.waitForEvent("download");
  await click("DOCX");
  const content = strFromU8(
    unzipSync(await readFile((await (await docx).path())!))[
      "word/document.xml"
    ],
  );
  expect(content).toContain("Příliš žluťoučký");
  expect(content).toContain("<w:tbl>");
  await click("Nastavení");
  const exported = page.waitForEvent("download");
  await click("Stáhnout zálohu");
  const backup = await readFile((await (await exported).path())!);
  const other = await browser.newContext();
  try {
    const tab = await other.newPage();
    tab.on("dialog", (dialog) => dialog.accept(dialog.defaultValue()));
    await tab.goto(page.url());
    await tab.getByText("Nastavení", { exact: true }).click();
    await tab
      .locator('input[type="file"]')
      .first()
      .setInputFiles({
        name: "vibedesk.json",
        mimeType: "application/json",
        buffer: backup,
      });
    await expect(tab.locator(".paper")).toHaveValue(await paper.inputValue());
    await expect(tab.locator("footer")).toContainText("Uloženo lokálně");
    await tab.reload();
    await expect(tab.locator(".paper")).toHaveValue(await paper.inputValue());
  } finally {
    await other.close();
  }
  expect(errors).toEqual([]);
});
