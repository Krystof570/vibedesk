import { test, expect } from "@playwright/test";
for (const generate of [false, true])
  test(
    "GitHub chat command " +
      (generate ? "with generated app" : "for open document"),
    async ({ page: p }) => {
      let writes = 0,
        ai = 0,
        connected = generate;
      const sha = "a".repeat(40);
      await p.route("**/api", (route) => {
        const b = route.request().postDataJSON();
        switch (b.action) {
          case "status":
            return route.fulfill({
              json: { auth: true, git: connected, ai: generate },
            });
          case "connectGithub":
            connected = true;
            return route.fulfill({ json: { ok: true } });
          case "chat": {
            ai++;
            const content = JSON.stringify({
              type: "file",
              id: "new",
              path: "index.html",
              rev: 0,
              value: "<h1>Test</h1>",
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
          }
          case "destination":
            expect(b.repo).toBe("demo/web");
            return route.fulfill({
              json: { sha, branch: "main", private: true },
            });
          case "tree":
            return route.fulfill({ json: { tree: [] } });
          case "publish":
            writes++;
            expect(b.approved).toBe(true);
            expect(b.sha).toBe(sha);
            expect(b.pr).toBe(false);
            expect(Object.values(b.changes)).toEqual([
              generate ? "<h1>Test</h1>" : "Moje poznámky",
            ]);
            return route.fulfill({
              json: { url: "https://github.com/demo/web/tree/vibedesk/demo" },
            });
          default:
            return route.abort();
        }
      });
      await p.goto("/");
      const click = (s: string) =>
        p.getByText(s, { exact: true }).first().click();
      if (!generate) {
        await click("Dokument");
        await p.locator(".paper").fill("Moje poznámky");
      }
      await p
        .locator(".box textarea")
        .fill(
          generate
            ? "Vytvoř aplikaci a ulož ji na GitHub demo/web"
            : "Ulož tento dokument na GitHub demo/web",
        );
      await p.getByTitle("Odeslat", { exact: true }).click();
      if (generate) {
        await click("Zkontrolovat změnu");
        await click("Přijmout");
      } else {
        await p
          .getByPlaceholder("github_pat_…")
          .fill("github_pat_" + "x".repeat(30));
        await p
          .getByRole("button", { name: "Připojit GitHub", exact: true })
          .click();
      }
      await expect(p.locator(".gitSave details")).toContainText(
        generate ? "index.html" : "Moje poznámky",
      );
      expect(ai).toBe(generate ? 1 : 0);
      const include = p.getByRole("checkbox", { name: /Zahrnout/ });
      await include.uncheck();
      await expect(
        p.getByText("Schválit a uložit na GitHub", { exact: true }),
      ).toBeDisabled();
      await include.check();
      p.once("dialog", (d) => d.dismiss());
      await click("Schválit a uložit na GitHub");
      expect(writes).toBe(0);
      p.once("dialog", (d) => d.accept());
      await click("Schválit a uložit na GitHub");
      await expect(
        p.getByText("Otevřít novou větev", { exact: true }),
      ).toHaveAttribute(
        "href",
        "https://github.com/demo/web/tree/vibedesk/demo",
      );
      expect(writes).toBe(1);
    },
  );
