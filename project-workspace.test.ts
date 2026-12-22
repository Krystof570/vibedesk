import { expect, test } from "vitest";
import { backup, create, fresh, project as projectSchema, propose } from "./core";
import { enqueue } from "./studio";
import {
  buildIndex,
  indexedItem,
  occurrences,
  searchIndex,
} from "./project-index";
import {
  assignRequirements,
  memoryContext,
  requirements,
} from "./project-context";
import {
  editPlanRequest,
  readEditInspection,
  editProposal,
  editStep,
  editTarget,
  readEditPlan,
  stageEdit,
} from "./project-edit";
import {
  contractProblems,
  readProjectPlan,
  stageRequest,
} from "./project-plan";
import { contextualChange, focusedContext } from "./agent";

test("short Czech follow-ups focus an English-named pricing page with bounded context", () => {
  const project = create("Aplikace", "Studio Pramen");
  project.data.files = {
    "index.html":
      "<h1>Studio Pramen</h1><a href='pricing.html'>Ceník</a>" +
      "<!-- dlouhý úvod -->".repeat(500),
    "pricing.html":
      "<h1>Price list</h1><article id='price'>2200 Kč</article>" +
      "<!-- dlouhý ceník -->".repeat(500),
    "gallery.html": "<h1>Galerie</h1>" + "<!-- fotky -->".repeat(500),
  };
  const prompt = "Promítni novou službu do ceníku.";
  expect(contextualChange(prompt)).toBe(true);
  const context = focusedContext(project, prompt).map((value) =>
    JSON.parse(value),
  );
  expect(context[0].path).toBe("pricing.html");
  expect(context[0].text).toContain("2200 Kč");
  expect(context.every(({ text }) => text.length <= 2400)).toBe(true);
  expect(context.some(({ path }) => path === "gallery.html")).toBe(false);
});

test("Czech edit requests may identify the file before the instruction", () => {
  expect(contextualChange("Do tbody v cenik.html promítni již přidanou službu.")).toBe(true);
  expect(contextualChange("V souboru `src/menu.tsx` prosím uprav tlačítko.")).toBe(true);
  expect(contextualChange("V cenik.html najdi cenu a vysvětli ji.")).toBe(false);
  expect(contextualChange("V cenik.html. Tady je příklad: doplň cenu.")).toBe(false);
});

test("HTML navigation loops do not become build cycles and real modules keep explicit exports", () => {
  const plan = readProjectPlan(
    JSON.stringify({
      name: "Web",
      summary: "Dvě stránky",
      files: [
        {
          path: "index.html",
          purpose: "Úvod",
          needs: ["kontakt.html", "form.js"],
        },
        {
          path: "kontakt.html",
          purpose: "Kontakt",
          needs: ["index.html", "form.js"],
        },
        {
          path: "form.js",
          purpose: "Ověření vstupu",
          needs: [],
          contract: {
            exports: [
              { name: "validate", args: ["value"], returns: "boolean" },
            ],
          },
        },
      ],
    }),
    4,
  );
  expect(
    plan.files.find((file) => file.path === "kontakt.html")?.needs,
  ).toEqual(["form.js"]);
  expect(stageRequest(plan, 0, [])).toContain(
    "deklaruj exportované funkce pomocí export",
  );
  expect(stageRequest(plan, 0, [])).toContain("script type=module");
});

test("a DOM consumer in JavaScript is checked against the completed pages", () => {
  const plan = readProjectPlan(
    JSON.stringify({
      name: "Web",
      summary: "Formulář",
      files: [
        {
          path: "scripts.js",
          purpose: "Validace formuláře",
          needs: [],
          contract: { dom: [{ id: "contact", tag: "form" }] },
        },
        { path: "index.html", purpose: "Kontakt", needs: ["scripts.js"] },
      ],
    }),
    4,
  );
  const files = { "scripts.js": 'document.getElementById("contact");' };
  expect(contractProblems(plan, files, false)).toEqual([]);
  expect(
    contractProblems(
      plan,
      { ...files, "index.html": '<form id="contact"></form>' },
      true,
    ),
  ).toEqual([]);
  expect(
    contractProblems(
      plan,
      { ...files, "index.html": "<main>Bez formuláře</main>" },
      true,
    ),
  ).toContainEqual({
    path: "scripts.js",
    detail: "Chybí smluvený prvek #contact (form)",
  });
});

test("indexes symbols, imports, references and 10,000+ lines, reparsing a single modified file", () => {
  const files = Object.fromEntries(
    Array.from({ length: 50 }, (_, index) => [
      "src/view-" + index + ".js",
      Array.from(
        { length: 202 },
        (_, line) => "export const entry" + line + " = " + (index + line) + ";",
      ).join("\n"),
    ]),
  );
  files["src/invoices.js"] =
    "export function vypoctiSplatku(net, tax) { return net + tax; }";
  files["src/dashboard.tsx"] =
    'import { vypoctiSplatku } from "./invoices"; export function Dashboard() { return <span>{vypoctiSplatku(12, 3)}</span>; }';
  files["tests/invoices.spec.js"] =
    'import { vypoctiSplatku } from "../src/invoices.js"; console.log(vypoctiSplatku(4, 5));';
  files["README.md"] = "# Fiktivní účetnictví";
  files["package.json"] = '{"name":"test-studio"}';
  const lines = Object.values(files).reduce(
    (count, source) => count + source.split("\n").length,
    0,
  );
  expect(lines).toBeGreaterThan(10000);
  const started = performance.now();
  const index = buildIndex(files);
  const initialMs = performance.now() - started;
  expect(index.dependencies.get("src/dashboard.tsx")).toEqual([
    "src/invoices.js",
  ]);
  expect(index.dependents.get("src/invoices.js")).toEqual([
    "src/dashboard.tsx",
    "tests/invoices.spec.js",
  ]);
  expect(index.entries.get("src/dashboard.tsx")?.symbols).toContainEqual(
    expect.objectContaining({
      name: "Dashboard",
      kind: "komponenta",
      exported: true,
    }),
  );
  expect(index.entries.get("tests/invoices.spec.js")?.type).toBe("Testy");
  expect(index.entries.get("README.md")?.type).toBe("Dokumentace");
  expect(index.entries.get("package.json")?.type).toBe("Konfigurace");
  expect(occurrences(index, "vypoctiSplatku")).toHaveLength(5);
  const correct = new Set([
    "src/invoices.js",
    "src/dashboard.tsx",
    "tests/invoices.spec.js",
  ]);
  const searchStart = performance.now();
  const selected = searchIndex(index, "vypoctiSplatku")
    .slice(0, 3)
    .map(({ path }) => path);
  const searchMs = performance.now() - searchStart;
  expect(new Set(selected)).toEqual(correct);
  const incrementalStart = performance.now();
  const next = buildIndex(
    {
      ...files,
      "src/invoices.js": files["src/invoices.js"].replace(
        "net + tax",
        "tax + net",
      ),
    },
    index,
  );
  const updateMs = performance.now() - incrementalStart;
  expect(next.parsed).toBe(1);
  expect(next.entries.get("src/dashboard.tsx")).toBe(
    index.entries.get("src/dashboard.tsx"),
  );
  const app = create("Aplikace", "Fiktivní účetnictví");
  app.data.files = files;
  const prompt = editPlanRequest(
    app,
    "Změň vypoctiSplatku",
    requirements("Změň vypoctiSplatku"),
    8,
  );
  expect(prompt).not.toContain("export const entry150");
  console.log(
    JSON.stringify({
      files: index.entries.size,
      lines,
      indexMs: initialMs,
      searchMs,
      updateMs,
      reparsed: next.parsed,
      precisionAt3: selected.filter((path) => correct.has(path)).length / 3,
      contextChars: prompt.length,
      projectChars: Object.values(files).join("").length,
      aiRequests: 0,
    }),
  );
});

test("keeps all requirement characters and selects a late obligation for the correct batch", () => {
  const original = [
    "Vytvoř komplexní aplikaci s dashboardem.",
    "Zachovej formát běžných položek. ".repeat(120),
    "CSV povinně zachovává měnu Kč a středník. Výstup označ jako Přehled.",
  ].join("\n");
  const parts = requirements(original);
  expect(parts.map(({ text }) => text).join("")).toBe(original);
  expect(parts.at(-1)?.text).toContain("Přehled");
  const created = readProjectPlan(
    JSON.stringify({
      name: "Export",
      summary: "Přehled",
      files: [
        {
          path: "csv.js",
          purpose: "CSV",
          needs: [],
          requirements: [parts.at(-1)?.id],
        },
        { path: "index.html", purpose: "Vstup", needs: ["csv.js"] },
      ],
    }),
    3,
  );
  const assigned = assignRequirements(parts, created.files);
  expect(assigned.every((part) => part.paths.length > 0)).toBe(true);
  expect(stageRequest(created, 0, assigned)).toContain(
    "CSV povinně zachovává měnu Kč a středník.",
  );
});

test("projects retain distinct memories while sensitive lines never enter selected context", () => {
  const one = fresh("Projekt jedna");
  const two = fresh("Projekt dva");
  one.studio.memory = [
    "Ukládat faktury\npassword: fiktivni-tajne-heslo",
    "Údaj bez přístupu",
  ];
  two.studio.memory = ["Podklady investic"];
  const state = {
    version: 1,
    projects: [one, two],
    current: one.id,
    dark: false,
    size: 14,
    model: "",
    favorites: [],
    window: 12,
    requests: 0,
    guide: true,
  };
  const restored = backup.parse(JSON.parse(JSON.stringify(state)));
  const context = memoryContext(restored.projects[0].studio.memory, "faktury");
  expect(JSON.stringify(context)).toContain("Ukládat faktury");
  expect(JSON.stringify(context)).not.toContain("fiktivni-tajne");
  expect(restored.projects[1].studio.memory).toEqual(["Podklady investic"]);
  expect(restored.projects[0].studio.remember).toBe(false);
});

test("applies a multi-step draft atomically and refuses stale revision or other files", () => {
  const app = create("Aplikace", "Správce");
  app.data.files = {
    "index.html": '<script src="logic.js"></script><h1>Starý titul</h1>',
    "logic.js": "const rate = 2;",
    "extra.js": "const outside = 0;",
  };
  const project = fresh();
  project.items.push(app);
  const job = enqueue(project, "Přidej výpočet a nový titul");
  job.edit = { id: app.id, rev: app.rev, edits: [], checks: [] };
  const plan = readEditPlan(
    JSON.stringify({
      files: [
        { path: "logic.js", purpose: "Výpočet" },
        { path: "index.html", purpose: "Titulek" },
      ],
    }),
    app,
    5,
  );
  Object.assign(job.edit, plan);
  job.steps = plan.files.map(({ path }) => path);
  job.requirements = assignRequirements(
    requirements(job.description),
    plan.files,
  );
  const operation = (path: string, before: string, value: string) =>
    JSON.stringify({
      type: "replace",
      id: app.id,
      rev: app.rev,
      path,
      before,
      value,
    });
  const first = editStep(app, job.edit, 0, job.requirements);
  expect(() =>
    stageEdit(
      operation("extra.js", "outside", "outsideNew"),
      app,
      job.edit!,
      0,
      [first.attachment],
    ),
  ).toThrow();
  job.edit.edits = stageEdit(
    operation("logic.js", "rate = 2", "rate = 3"),
    app,
    job.edit,
    0,
    [first.attachment],
  );
  job.step = 1;
  expect(app.data.files["logic.js"]).toBe("const rate = 2;");
  const state = {
    version: 1,
    projects: [project],
    current: project.id,
    dark: false,
    size: 14,
    model: "",
    favorites: [],
    window: 12,
    requests: 0,
    guide: true,
  };
  const [restored] = backup.parse(JSON.parse(JSON.stringify(state))).projects;
  const [item] = restored.items;
  const task = restored.studio.tasks[0];
  const session = task.edit!;
  const second = editStep(item, session, 1, task.requirements!);
  session.edits = stageEdit(
    operation("index.html", "Starý titul", "Nový titul"),
    item,
    session,
    1,
    [second.attachment],
  );
  const finalOp = editProposal(session);
  expect(propose(finalOp, [item]).data.files).toEqual({
    "index.html": '<script src="logic.js"></script><h1>Nový titul</h1>',
    "logic.js": "const rate = 3;",
    "extra.js": "const outside = 0;",
  });
  item.rev++;
  expect(() => editTarget([item], session)).toThrow(/Konflikt revizí/);
  expect(() => propose(finalOp, [item])).toThrow(/Konflikt revizí/);
  expect(indexedItem(item).entries.get("logic.js")?.source).toBe(
    "const rate = 2;",
  );
});

test("reports mismatched named and default imports, but waits for unfinished modules", async () => {
  const { missingExports } = await import("./project-index");
  const files = {
    "main.js":
      'import customer, { initCustomers as start, rotate } from "./customers.js"; import { other } from "./pending.js";',
    "customers.js": "export function initCustomers() {}",
    "pending.js": "",
  };
  expect(missingExports(buildIndex(files))).toEqual([
    { path: "main.js", detail: "Import default chybí v customers.js" },
    { path: "main.js", detail: "Import rotate chybí v customers.js" },
  ]);
  const ready = {
    ...files,
    "customers.js":
      "export default { name: 'Fiktivní' }; export function initCustomers() {} const apply = () => {}; export { apply as rotate };",
    "pending.js": "export const other = 1;",
  };
  expect(missingExports(buildIndex(ready))).toEqual([]);
});

test("detects duplicated HTML ids but ignores strings inside script and comments", async () => {
  const { problems } = await import("./app/diagnostics");
  const files = {
    "index.html":
      '<section id="tasks"><script>const text = \'<div id="tasks">\';</script><!-- <span id="tasks"> --><ul id="tasks"></ul></section>',
  };
  expect(problems(files)).toEqual([
    { path: "index.html", detail: "Duplicitní HTML id tasks" },
  ]);
  expect(
    problems({
      "index.html": files["index.html"].replace(
        '<ul id="tasks"',
        '<ul id="task-list"',
      ),
    }),
  ).toEqual([]);
});

test("rev-guarded file actions add, move with static references, and remove atomically", async () => {
  const { localFileChange, validateEdit, stageFileChange, editReady } =
    await import("./project-edit");
  const app = create("Aplikace", "Úkoly");
  app.data.files = {
    "index.html": '<script type="module" src="./main.js"></script>',
    "main.js": 'import { read } from "./store.js"; read();',
    "store.js":
      'import { price } from "./price.js"; export const read = () => price;',
    "price.js": "export const price = 3;",
    "unused.js": "export const unused = 0;",
  };
  const id = app.id,
    rev = app.rev;
  const planned = readEditPlan(
    JSON.stringify({
      files: [
        { path: "advanced.js", action: "add", purpose: "Přehled" },
        {
          path: "store.js",
          action: "move",
          to: "src/state.js",
          purpose: "Přesun dat",
        },
        {
          path: "unused.js",
          action: "delete",
          purpose: "Smazat nepoužívaný soubor",
        },
      ],
    }),
    app,
    4,
  );
  const draft: Parameters<typeof validateEdit>[1] = {
    id,
    rev,
    edits: [],
    ...planned,
  };
  const first = editStep(app, draft, 0, []);
  const added = stageFileChange(
    JSON.stringify({
      type: "file",
      id,
      rev,
      path: "advanced.js",
      value:
        'import { read } from "./store.js"; export const get = () => read();',
    }),
    app,
    draft,
    0,
    [first.attachment],
  );
  draft.changes = added;
  for (const step of [1, 2]) {
    const change = localFileChange(draft, step)!;
    draft.changes.push(change);
    validateEdit(app, draft, step);
  }
  expect(editReady(draft, "unused.js")).toBe(true);
  const next = propose(editProposal(draft), [app]);
  expect(next.data.files["main.js"]).toContain("./src/state.js");
  expect(next.data.files["advanced.js"]).toContain("./src/state.js");
  expect(next.data.files["src/state.js"]).toContain("../price.js");
  expect(next.data.files["unused.js"]).toBeUndefined();
  expect(app.data.files["unused.js"]).toBeDefined();
  expect(() =>
    propose(editProposal(draft), [{ ...app, rev: rev + 1 }]),
  ).toThrow(/Konflikt revizí/);
  expect(() =>
    readEditPlan(
      JSON.stringify({
        files: [
          {
            path: "store.js",
            action: "move",
            to: "price.js",
            purpose: "Kolize",
          },
        ],
      }),
      app,
      4,
    ),
  ).toThrow(/už existuje/);
});

test("an edit can temporarily remove a promised export but the final draft checks the complete graph", () => {
  const app = create("Aplikace", "Závislé moduly");
  app.data.files = {
    "index.html": '<script type="module" src="./main.js"></script>',
    "main.js": 'import { oldName } from "./state.js"; oldName();',
    "state.js": "export function oldName() {}",
  };
  const draft = {
    id: app.id,
    rev: app.rev,
    edits: [] as { path: string; before: string; value: string }[],
    checks: [],
    files: [
      { path: "state.js", purpose: "Přejmenování exportu" },
      { path: "main.js", purpose: "Aktualizace importu" },
    ],
  };
  const operation = (path: string, before: string, value: string) =>
    JSON.stringify({
      type: "replace",
      id: app.id,
      rev: app.rev,
      path,
      before,
      value,
    });
  const first = editStep(app, draft, 0, []);
  draft.edits = stageEdit(
    operation("state.js", "oldName", "newName"),
    app,
    draft,
    0,
    [first.attachment],
  );
  const second = editStep(app, draft, 1, []);
  expect(() =>
    stageEdit(
      operation("main.js", "oldName();", "console.log(1);"),
      app,
      draft,
      1,
      [second.attachment],
    ),
  ).toThrow(/Finální projekt.*oldName/);
  draft.edits = stageEdit(
    operation(
      "main.js",
      'import { oldName } from "./state.js"; oldName();',
      'import { newName } from "./state.js"; newName();',
    ),
    app,
    draft,
    1,
    [second.attachment],
  );
  expect(propose(editProposal(draft), [app]).data.files["main.js"]).toContain(
    "newName();",
  );
});

test("generated batches validate declared public signatures and HTML controls", async () => {
  const { contractProblems } = await import("./project-plan");
  const plan = readProjectPlan(
    JSON.stringify({
      name: "Firma",
      summary: "Fiktivní zadání",
      storage: { key: "firm", shape: "{tasks: Task[]}" },
      navigation: [{ trigger: "nav-tasks", section: "tasks" }],
      files: [
        {
          path: "app.js",
          purpose: "Úkoly",
          needs: [],
          contract: {
            exports: [{ name: "add", args: ["title", "due"], returns: "úkol" }],
          },
        },
        {
          path: "index.html",
          purpose: "Rozhraní",
          needs: ["app.js"],
          contract: { dom: [{ id: "save", tag: "button" }] },
        },
      ],
    }),
    4,
  );
  const bad = {
    "app.js": "export function add(title) { return title; }",
    "index.html": '<input id="save">',
  };
  expect(contractProblems(plan, bad, true)).toEqual([
    expect.objectContaining({
      detail: expect.stringMatching(/parametrů.*add/),
    }),
    expect.objectContaining({ detail: expect.stringMatching(/#save/) }),
    expect.objectContaining({ detail: expect.stringMatching(/#nav-tasks/) }),
  ]);
  const good = {
    "app.js": "export function add(title, due = null) { return {title, due}; }",
    "index.html":
      '<button id="nav-tasks"></button><section id="tasks"><button id="save"></button></section>',
  };
  expect(contractProblems(plan, good, true)).toEqual([]);
});

test("intelligence profiles migrate the project and apply measured routing without new jobs", async () => {
  const { fresh, project } = await import("./core");
  const { outputOptions } = await import("./generation");
  const { rank } = await import("./studio");
  const workspace = fresh();
  const old = {
    ...workspace,
    studio: { ...workspace.studio, intelligence: undefined },
  };
  expect(project.parse(old).studio.intelligence).toBe("Instant");
  const model = {
    context_length: 64000,
    params: ["max_tokens", "reasoning", "reasoning_effort"],
  };
  expect(outputOptions(model, 100, false, "Instant", true).max_tokens).toBe(
    2048,
  );
  expect(outputOptions(model, 100, false, "Thinking").reasoning).toMatchObject({
    effort: "medium",
  });
  expect(outputOptions(model, 100, true, "Deep Work").reasoning).toMatchObject({
    effort: "low",
  });
  const base = { ...model, free: true, pricing: { prompt: 0, completion: 0 } };
  workspace.studio.usage.push(
    ...Array.from({ length: 5 }, () => ({
      time: Date.now(),
      mode: "AGENT",
      stage: "files" as const,
      model: "stable",
      provider: "OpenRouter",
      intent: "programování" as const,
      ms: 500,
      ok: true,
      outcome: "validated" as const,
    })),
  );
  const ordered = rank(
    [
      { ...base, id: "marketed-fast-code", name: "Fast Coder" },
      { ...base, id: "stable", name: "Other" },
    ],
    workspace,
    "Vytvoř aplikaci",
    100,
    "",
    { mode: "AGENT", stage: "files" },
  );
  expect(ordered.map((entry) => entry.id)).toEqual([
    "stable",
    "marketed-fast-code",
  ]);
  expect(workspace.studio.tasks).toHaveLength(0);
});

test("the planner reads revision-bound excerpts once and never returns a secret file", () => {
  const item = create("Aplikace", "Projekt");
  item.data.files = {
    "src/view.js": "export const total = 10;",
    "src/example.js": "const password = 'fiktivni-tajne-heslo';",
  };
  const request = JSON.stringify({ inspect: [{ path: "src/view.js", query: "total" }] });
  const instructions = readEditInspection(request, item)!;
  expect(editPlanRequest(item, "Uprav součet.", [], 4, instructions)).toContain("export const total = 10;");
  expect(() => readEditInspection(request, item, instructions)).toThrow();
  for (const path of ["src/example.js", "src/missing.js", "../outside.js"])
    expect(() => readEditInspection(JSON.stringify({ inspect: [{ path, query: "total" }] }), item)).toThrow();

  const project = fresh();
  project.items.push(item);
  const task = enqueue(project, "Uprav součet.");
  task.edit = { id: item.id, rev: item.rev, edits: [], inspection: instructions, checks: [] };
  const restored = projectSchema.parse(JSON.parse(JSON.stringify(project)));
  expect(restored.studio.tasks[0].edit?.inspection).toEqual(instructions);
});

test("local website navigation is resolved and renamed but external links stay outside the preview", async () => {
  const { previewLink } = await import("./app/preview-frame");
  const { relocateReferences } = await import("./project-index");
  const { problems } = await import("./app/diagnostics");
  const files = {
    "index.html": '<a href="pages/contact.html#form">Kontakt</a>',
    "pages/contact.html":
      '<a href="../index.html">Úvod</a><form id="form"></form>',
  };
  expect(previewLink(files, "index.html", "pages/contact.html#form")).toEqual({
    path: "pages/contact.html",
    fragment: "form",
  });
  expect(
    previewLink(files, "index.html", "https://example.test/pages/contact.html"),
  ).toBeUndefined();
  expect(
    previewLink(files, "index.html", "javascript:void(0)"),
  ).toBeUndefined();
  expect(
    relocateReferences(
      files,
      new Map([["pages/contact.html", "about/contact.html"]]),
    )["index.html"],
  ).toContain("./about/contact.html#form");
  expect(problems({ "index.html": files["index.html"] })).toContainEqual({
    path: "index.html",
    detail: "Chybí stránka odkazu pages/contact.html#form",
  });
  expect(problems(files)).toEqual([]);
});

test("diagnostics flag missing data attributes and a hidden attribute no script removes", async () => {
  const { problems } = await import("./app/diagnostics");
  const broken = problems({
    "index.html":
      '<h1>Ahoj</h1><p id="ok" hidden>Odesláno</p><a data-lang="cs">CS</a>',
    "styles.css": "[hidden] { display: none !important; }",
    "scripts.js":
      'document.querySelectorAll("[data-i18n]").forEach(n => n.dataset.cs);' +
      'document.getElementById("ok").classList.add("visible");',
  });
  const text = JSON.stringify(broken);
  expect(text).toContain("data-i18n");
  expect(text).toContain("data-cs");
  expect(text).toContain("hidden");
  const fixed = problems({
    "index.html": '<p id="ok" hidden>Odesláno</p><a data-i18n="x">CS</a>',
    "styles.css": "[hidden] { display: none !important; }",
    "scripts.js":
      'document.querySelectorAll("[data-i18n]");' +
      'document.getElementById("ok").hidden = false;',
  });
  expect(fixed).toEqual([]);
});
