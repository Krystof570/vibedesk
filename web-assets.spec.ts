import { readFile } from "node:fs/promises";
import { strToU8, unzipSync, zipSync } from "fflate";
import { test, expect } from "./workspace-test";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9E8AAAAASUVORK5CYII=",
  "base64",
);

test("web images render from nested paths and survive upload, reload and ZIP export", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles({
    name: "Galerie.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(
      zipSync({
        "index.html": strToU8(
          '<link rel="stylesheet" href="styles/site.css"><main id="hero">' +
            '<img src="photos/logo.png" alt="Logo studia">' +
            '<img src="/media/photo.png" alt="Fotografie studia">' +
            '<a href="projekty/detail.html">Detail</a></main>',
        ),
        "projekty/detail.html": strToU8(
          '<img src="../photos/logo.png" alt="Logo na detailu">',
        ),
        "styles/site.css": strToU8(
          '#hero { background-image: url("../photos/logo.png"); }',
        ),
        "photos/logo.png": png,
      }),
    ),
  });
  const context = page.getByRole("dialog", { name: "Kontext" });
  await expect(context).toBeVisible();
  await page.keyboard.press("Escape");

  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Přidat obrázky" }).click();
  await (
    await chooser
  ).setFiles({
    name: "photo.png",
    mimeType: "image/png",
    buffer: png,
  });
  const confirm = page.getByRole("dialog", {
    name: "Přidat obrázky do projektu",
  });
  await confirm.getByRole("button", { name: "Přidat", exact: true }).click();
  await expect(
    page.getByText("Obrázky projektu", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Uloženo lokálně", { exact: false }),
  ).toBeVisible();
  await page.reload();

  await page.getByText("Náhled", { exact: true }).click();
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  for (const name of ["Logo studia", "Fotografie studia"]) {
    const image = frame.getByRole("img", { name });
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(1);
  }
  await expect(frame.locator("#hero")).toHaveCSS(
    "background-image",
    /data:image\/png;base64/,
  );
  await frame.getByRole("link", { name: "Detail" }).click();
  await expect
    .poll(() =>
      frame
        .getByRole("img", { name: "Logo na detailu" })
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBe(1);
  await expect(page.locator('iframe[title="Živý náhled"]')).toHaveAttribute(
    "sandbox",
    "allow-scripts",
  );

  await page.getByText("Kód", { exact: true }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "ZIP", exact: true }).click();
  const exported = unzipSync(await readFile(await (await downloading).path()));
  for (const path of ["photos/logo.png", "media/photo.png"])
    expect(Buffer.from(exported[path])).toEqual(png);
});

test("the browser compiler can import a local raster from React and CSS", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator('input[type="file"]').setInputFiles({
    name: "Galerie React.zip",
    mimeType: "application/zip",
    buffer: Buffer.from(
      zipSync({
        "index.html": strToU8(
          '<div id="root"></div><script type="module" src="./app.tsx"></script>',
        ),
        "app.tsx": strToU8(
          'import { createRoot } from "react-dom/client";\n' +
            'import logo from "./photos/logo.png";\n' +
            'import "./theme.css";\n' +
            'createRoot(document.querySelector("#root")!).render(<main><img src={logo} alt="Logo v Reactu" /></main>);',
        ),
        "theme.css": strToU8(
          'main { background-image: url("photos/logo.png"); }',
        ),
        "photos/logo.png": png,
      }),
    ),
  });
  await expect(page.getByRole("dialog", { name: "Kontext" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByText("Náhled", { exact: true }).click();
  const frame = page.frameLocator('iframe[title="Živý náhled"]');
  await expect
    .poll(() =>
      frame
        .getByRole("img", { name: "Logo v Reactu" })
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBe(1);
  await expect(frame.locator("main")).toHaveCSS(
    "background-image",
    /data:image\/png/,
  );
});
