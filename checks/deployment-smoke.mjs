import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const site = new URL(process.argv[2] ?? "http://127.0.0.1:3045");
const local = site.protocol === "http:" && ["localhost", "127.0.0.1"].includes(site.hostname);
assert.ok(
  (site.protocol === "https:" || local) && site.href === site.origin + "/",
  "Zadej HTTPS origin VibeDesku nebo místní adresu na loopbacku.",
);

const password = process.env.DESK_PASSWORD;
assert.ok(password?.length >= 16, "Načti DESK_PASSWORD z bezpečného zdroje.");
const revision = process.env.VIBEDESK_RELEASE;
assert.ok(!revision || /^[a-f0-9]{7,40}$/.test(revision), "Neplatná očekávaná revize.");

function request(path, options) {
  return fetch(new URL(path, site), {
    ...options,
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
}

async function api(action, expected, { origin = site.origin, cookie, ...fields } = {}) {
  const response = await request("/api", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: origin,
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify({ action, ...fields }),
  });
  assert.equal(response.status, expected, `HTTP stav akce ${action}`);
  assert.match(response.headers.get("cache-control") ?? "", /\bno-store\b/i);
  return response;
}

const home = await request("/");
assert.equal(home.status, 200);
assert.match(await home.text(), /<title>VibeDesk/);
assert.match(home.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);

const compiler = await request("/preview-compiler.wasm");
assert.equal(compiler.status, 200);
const wasm = new Uint8Array(await compiler.arrayBuffer());
assert.ok(WebAssembly.validate(wasm), "Prohlížečový kompilátor je neplatný.");

const anonymous = await (await api("status", 200)).json();
assert.equal(anonymous.enabled, true, "Na serveru chybí silné heslo.");
assert.equal(anonymous.auth, false);
assert.equal(anonymous.ai, false);
assert.deepEqual(anonymous.providers, []);
if (revision) assert.equal(anonymous.revision, revision, "Nasazená revize se liší od očekávané.");
await api("status", 403, { origin: "https://example.invalid" });
await api("chat", 401);
await api("login", 401, { password: randomUUID() });

const login = await api("login", 200, { password });
const setCookie = login.headers.get("set-cookie") ?? "";
assert.ok(setCookie.startsWith("desk="), "Přihlášení nevydalo cookie.");
assert.ok(/;\s*HttpOnly\b/i.test(setCookie), "Chybí HttpOnly.");
assert.ok(/;\s*SameSite=Strict\b/i.test(setCookie), "Chybí SameSite=Strict.");
if (!local) assert.ok(/;\s*Secure\b/i.test(setCookie), "Na HTTPS chybí Secure.");

const cookie = setCookie.split(";", 1)[0];
const authenticated = await (await api("status", 200, { cookie })).json();
assert.equal(authenticated.auth, true, "Relace po přihlášení nefunguje.");
assert.equal(authenticated.paidEnabled, false, "Na serveru jsou povolené placené požadavky.");
if (process.env.VIBEDESK_REQUIRE_AI === "1") {
  assert.equal(authenticated.ai, true, "Na serveru chybí zapnutý poskytovatel AI.");
}
if (process.env.VIBEDESK_REQUIRE_PERSONAL_KEYS === "1") {
  const action = { provider: "OpenRouter" };
  assert.equal(authenticated.personalKeys, true, "Na serveru chybí nastavení vlastních klíčů.");
  await api("providerConnect", 401, action);
  await api("providerDisconnect", 403, { ...action, cookie, origin: "https://example.invalid" });
  const removed = await api("providerDisconnect", 200, { ...action, cookie });
  const deleted = removed.headers.getSetCookie().find((entry) => entry.startsWith("desk-ai-openrouter=;"));
  assert.ok(deleted, "Odpojení neodstranilo cookie OpenRouteru.");
  assert.match(deleted, /;\s*Path=\/api\b/i);
  assert.match(deleted, /;\s*Max-Age=0\b/i);
  assert.match(deleted, /;\s*HttpOnly\b/i);
  if (!local) assert.match(deleted, /;\s*Secure\b/i);
}

const logout = await api("logout", 200, { cookie });
assert.ok(
  /^desk=;.*;\s*Max-Age=0\b/i.test(logout.headers.get("set-cookie") ?? ""),
  "Odhlášení nezrušilo cookie.",
);
await api("chat", 401);

console.log(`VibeDesk ${anonymous.version}: stránka, kompilátor, přihlášení a FREE ONLY ověřeny.`);
